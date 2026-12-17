import { criarCacheSyspro, chaveConsultaSyspro } from "@/lib/syspro-cache-policy";
import { consultarVendas, type VendaComEmpresa, type VendaProduto } from "@/lib/syspro-api";
import { dataInputParaSyspro } from "@/lib/vendas";
import { checkRateLimit } from "@/lib/rate-limit";
import { consultarSysproAdaptativamente } from "@/lib/syspro-consulta-adaptativa";
import { medirOperacao, registrarEvento } from "@/lib/observability";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";
import { resolverConfiguracaoSyspro } from "@/lib/config-syspro";
import { aguardarConsulta } from "@/lib/consulta-compartilhada";
import { aplicarMarcas, carregarMarcasPorProduto } from "@/lib/marcas-produtos";
import { normalizarDataIso } from "@/lib/periodo";

export interface EmpresaInfo {
  id: string;
  cnpj: string;
  razaoSocial: string;
  empresaCodigo: string;
  sysproBaseUrl?: string | null;
  sysproUseIis?: boolean | null;
  sysproToken?: string | null;
  /** Conexão herdada do grupo corporativo (origem e modo). */
  grupo?: { id?: string; nome?: string; baseUrl: string; useIis: boolean } | null;
  baseUrlOverride?: string | null;
  useIisOverride?: boolean | null;
  /** Tokens ficam cifrados por CNPJ; `sysproToken` permanece só como legado. */
  tokenCifrado?: string | null;
  grupoEstoquePadrao?: string | null;
  /** Cobertura alvo (dias) usada pela visão 360 e pela sugestão de compra. */
  coberturaCompraDias?: number | null;
}

const vendasCache = criarCacheSyspro<VendaComEmpresa[]>("vendas", () => new SalesIntegrationError("A configuração mudou durante a consulta. Consulte novamente."));

/**
 * Utilitário para executar promessas em paralelo com limite de concorrência
 */
async function executarComPool<T, R>(
  itens: T[],
  limiteConcorrencia: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const resultados: R[] = new Array(itens.length);
  let indiceAtual = 0;

  async function trabalhador() {
    while (indiceAtual < itens.length) {
      const idx = indiceAtual++;
      resultados[idx] = await fn(itens[idx]);
    }
  }

  const trabalhadores = Array.from(
    { length: Math.min(limiteConcorrencia, itens.length) },
    () => trabalhador(),
  );

  await Promise.all(trabalhadores);
  return resultados;
}

export interface ObterVendasParametros {
  actorId: string;
  empresasLiberadas: EmpresaInfo[];
  empresaSelecionadaId: string;
  dtInicial: string; // formato DD/MM/AAAA ou YYYY-MM-DD
  dtFinal: string;   // formato DD/MM/AAAA ou YYYY-MM-DD
  forcarAtualizacao?: boolean;
  signal?: AbortSignal;
  enforceRateLimit?: boolean;
}

export class SalesQueryError extends Error {
  constructor(message: string, public status: 400 | 429) {
    super(message);
    this.name = "SalesQueryError";
  }
}

export class SalesIntegrationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "SalesIntegrationError";
  }
}

/**
 * Descarta o cache de vendas (45s). Chamado quando o cadastro da empresa muda:
 * correção de empresa_codigo/URL/token precisa refletir na próxima consulta,
 * sem o admin precisar esperar o TTL ou marcar "forçar atualização".
 */
export function limparCacheVendas(): void {
  vendasCache.invalidar();
}

export async function obterVendas({
  actorId,
  empresasLiberadas,
  empresaSelecionadaId,
  dtInicial,
  dtFinal,
  forcarAtualizacao = false,
  signal,
  enforceRateLimit = true,
}: ObterVendasParametros): Promise<VendaComEmpresa[]> {
  if (!periodoConsultaValido(dtInicial, dtFinal)) {
    throw new SalesQueryError("Informe um periodo valido de ate 366 dias.", 400);
  }

  if (enforceRateLimit) {
    const rateCheck = checkRateLimit(`vendas:${actorId}`, 45, 60_000);
    if (!rateCheck.success) {
      throw new SalesQueryError("Limite de consultas excedido. Aguarde alguns instantes.", 429);
    }
  }

  signal?.throwIfAborted();

  const dtIniNormalizada = dtInicial.includes("-") ? dataInputParaSyspro(dtInicial) : dtInicial;
  const dtFimNormalizada = dtFinal.includes("-") ? dataInputParaSyspro(dtFinal) : dtFinal;
  const geracaoRequisicao = vendasCache.generation;

  // Compartilhamento restrito a esta consulta autorizada: não persistir linhas
  // brutas de outras filiais nem compartilhar credenciais entre requisições.
  type ConsultaServidor = {
    controller: AbortController;
    promessa: Promise<VendaProduto[]>;
    consumidores: number;
    concluida: boolean;
  };
  const consultasPorServidor = new Map<string, ConsultaServidor>();
  function consultarServidor(config: { baseUrl: string; useIis: boolean; token: string | null }, consultaSignal: AbortSignal) {
    consultaSignal.throwIfAborted();
    const chave = JSON.stringify([config.baseUrl.replace(/\/+$/, ""), config.useIis, config.token]);
    let voo = consultasPorServidor.get(chave);
    if (!voo) {
      const controller = new AbortController();
      const nova: ConsultaServidor = {
        controller, consumidores: 0, concluida: false,
        promessa: Promise.resolve().then(() => consultarSysproAdaptativamente(
          { inicial: dtIniNormalizada, final: dtFimNormalizada },
          janela => consultarVendas(config, {
            dtInicial: janela.inicial,
            dtFinal: janela.final,
          }, controller.signal),
          controller.signal,
        )).finally(() => { nova.concluida = true; }),
      };
      consultasPorServidor.set(chave, nova);
      voo = nova;
    }
    const atual = voo;
    atual.consumidores++;
    return aguardarConsulta(atual.promessa, consultaSignal).finally(() => {
      atual.consumidores--;
      if (!atual.concluida && atual.consumidores === 0) {
        if (consultasPorServidor.get(chave) === atual) consultasPorServidor.delete(chave);
        atual.controller.abort(new DOMException("Consulta sem filiais consumidoras.", "AbortError"));
      }
    });
  }

  const consultarEmpresa = async (emp: EmpresaInfo): Promise<VendaComEmpresa[]> => {
    signal?.throwIfAborted();
    if (geracaoRequisicao !== vendasCache.generation) throw new SalesIntegrationError("A configuração mudou durante a consulta. Consulte novamente.");
    const configuracao = resolverConfiguracaoSyspro(emp);
    const baseUrl = configuracao.baseUrl;
    if (!baseUrl) throw new SalesIntegrationError(`A filial ${emp.razaoSocial} não possui servidor Syspro configurado. A consulta não foi consolidada para evitar totais incompletos.`);

    const cacheKey = chaveConsultaSyspro(emp, dtIniNormalizada, dtFimNormalizada);
    return vendasCache.consultar(cacheKey, (consultaSignal) => medirOperacao("sales_query", {
      empresaId: emp.id,
      periodoInicial: dtIniNormalizada,
      periodoFinal: dtFimNormalizada,
    }, async () => {
      try {
        const config = {
          baseUrl,
          useIis: configuracao.useIis,
          token: configuracao.token,
        };

        const dados = await consultarServidor(config, consultaSignal);
        consultaSignal.throwIfAborted();

        const filtradas: VendaComEmpresa[] = dados
          .filter((v) => mesmaEmpresaCodigo(v.empresa_codigo, emp.empresaCodigo))
          .map((v) => ({
            ...v,
            empresa_id: emp.id,
            empresa_nome: emp.razaoSocial,
            empresa_cnpj: emp.cnpj,
          }));

        // A rota de exportação não traz a marca: complementa pela rota dinâmica
        // (PRODUTO.ID_MARCA → MARCA.DESCRICAO) quando o campo estiver ausente.
        // Falha aqui não derruba a consulta — segue sem marca, como antes.
        if (filtradas.length === 0 || filtradas.every((v) => v.produto_marca?.trim())) {
          return filtradas;
        }
        try {
          const marcas = await carregarMarcasPorProduto(
            config,
            emp.empresaCodigo,
            normalizarDataIso(dtIniNormalizada),
            normalizarDataIso(dtFimNormalizada),
            consultaSignal,
          );
          return aplicarMarcas(filtradas, marcas);
        } catch {
          consultaSignal.throwIfAborted();
          return filtradas;
        }
      } catch (err) {
        consultaSignal.throwIfAborted();
        registrarEvento("sales_integration_failure", { empresaId: emp.id, status: (err as { status?: number } | null)?.status });
        // 401 é configuração, não indisponibilidade: a mensagem precisa dizer isso.
        const status = (err as { status?: number } | null)?.status;
        const mensagem = status === 401
          ? `A API do Syspro da filial ${emp.razaoSocial} exigiu autenticação (HTTP 401). Configure o Token da API desta empresa em Configurações.`
          : `Não foi possível consultar a filial ${emp.razaoSocial}. A consolidação não foi gerada para evitar totais incompletos.`;
        throw new SalesIntegrationError(mensagem, { cause: err });
      }
    }), { signal, forcar: forcarAtualizacao, generation: geracaoRequisicao });
  };

  if (empresaSelecionadaId === "todas") {
    // Modo consolidado com todas as filiais
    const resultadosPorEmpresa = await executarComPool(empresasLiberadas, 4, consultarEmpresa);
    return resultadosPorEmpresa.flat();
  }

  // Modo consolidado customizado (seleção de múltiplas filiais por vírgula: "id1,id2,id3")
  if (empresaSelecionadaId.includes(",")) {
    const idsAlvo = empresaSelecionadaId.split(",").map((id) => id.trim()).filter(Boolean);
    if (idsAlvo.some((id) => !empresasLiberadas.some((empresa) => empresa.id === id))) {
      throw new SalesQueryError("Uma ou mais empresas selecionadas não estão liberadas para este usuário.", 400);
    }
    const empresasFiltradas = empresasLiberadas.filter((e) => idsAlvo.includes(e.id));
    if (empresasFiltradas.length === 0) {
      throw new SalesQueryError("Nenhuma das empresas selecionadas está liberada para este usuário.", 400);
    }
    const resultadosPorEmpresa = await executarComPool(empresasFiltradas, 4, consultarEmpresa);
    return resultadosPorEmpresa.flat();
  }

  const empresaAlvo = empresasLiberadas.find((e) => e.id === empresaSelecionadaId);
  if (!empresaAlvo) {
    throw new SalesQueryError("A empresa selecionada não está liberada para este usuário.", 400);
  }

  return consultarEmpresa(empresaAlvo);
}

export function periodoConsultaValido(inicial: string, final: string): boolean {
  const paraData = (valor: string) => {
    const match = /^(?:(\d{2})\/(\d{2})\/(\d{4})|(\d{4})-(\d{2})-(\d{2}))$/.exec(valor);
    if (!match) return null;
    const [, diaBr, mesBr, anoBr, anoIso, mesIso, diaIso] = match;
    const ano = Number(anoBr ?? anoIso);
    const mes = Number(mesBr ?? mesIso);
    const dia = Number(diaBr ?? diaIso);
    const data = new Date(Date.UTC(ano, mes - 1, dia));
    return data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
      ? data
      : null;
  };

  const inicio = paraData(inicial);
  const fim = paraData(final);
  return Boolean(inicio && fim && inicio <= fim && fim.getTime() - inicio.getTime() <= 366 * 86_400_000);
}
