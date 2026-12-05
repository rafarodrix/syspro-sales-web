import { createHash } from "node:crypto";
import { aguardarConsulta } from "@/lib/consulta-compartilhada";
import { consultarVendas, type VendaComEmpresa, type VendaProduto } from "@/lib/syspro-api";
import { dataInputParaSyspro } from "@/lib/vendas";
import { checkRateLimit } from "@/lib/rate-limit";
import { consultarSysproAdaptativamente } from "@/lib/syspro-consulta-adaptativa";
import { medirOperacao, registrarEvento } from "@/lib/observability";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";

export interface EmpresaInfo {
  id: string;
  cnpj: string;
  razaoSocial: string;
  empresaCodigo: string;
  sysproBaseUrl?: string | null;
  sysproUseIis?: boolean | null;
  sysproToken?: string | null;
  grupoEstoquePadrao?: string | null;
  /** Cobertura alvo (dias) usada pela visão 360 e pela sugestão de compra. */
  coberturaCompraDias?: number | null;
}

interface CacheEntry {
  timestamp: number;
  data: VendaComEmpresa[];
}

const MAX_CACHE_ENTRIES = 24;
const MAX_CACHE_ROWS = 200_000;
const vendasCache = new Map<string, CacheEntry>();
const vendasEmAndamento = new Map<string, Promise<VendaComEmpresa[]>>();
let cacheGeneration = 0;
const CACHE_TTL_MS = 45 * 1000; // 45 segundos

function limparCacheExpirado() {
  const agora = Date.now();
  for (const [chave, entrada] of vendasCache.entries()) {
    if (agora - entrada.timestamp > CACHE_TTL_MS) {
      vendasCache.delete(chave);
    }
  }

  let linhas = 0;
  for (const entrada of vendasCache.values()) linhas += entrada.data.length;
  for (const [chave, entrada] of vendasCache) {
    if (vendasCache.size <= MAX_CACHE_ENTRIES && linhas <= MAX_CACHE_ROWS) break;
    vendasCache.delete(chave);
    linhas -= entrada.data.length;
  }
}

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
  cacheGeneration++;
  vendasCache.clear();
  vendasEmAndamento.clear();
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
  limparCacheExpirado();

  const dtIniNormalizada = dtInicial.includes("-") ? dataInputParaSyspro(dtInicial) : dtInicial;
  const dtFimNormalizada = dtFinal.includes("-") ? dataInputParaSyspro(dtFinal) : dtFinal;
  const geracaoRequisicao = cacheGeneration;

  // Compartilhamento restrito a esta consulta autorizada: não persistir linhas
  // brutas de outras filiais nem compartilhar credenciais entre requisições.
  const consultasPorServidor = new Map<string, Promise<VendaProduto[]>>();
  function consultarServidor(config: { baseUrl: string; useIis: boolean; token: string | null }) {
    const chave = JSON.stringify([config.baseUrl.replace(/\/+$/, ""), config.useIis, config.token]);
    const existente = consultasPorServidor.get(chave);
    if (existente) return existente;
    const consulta = consultarSysproAdaptativamente(
      { inicial: dtIniNormalizada, final: dtFimNormalizada },
      janela => consultarVendas(config, {
        dtInicial: janela.inicial,
        dtFinal: janela.final,
      }),
    );
    consultasPorServidor.set(chave, consulta);
    return consulta;
  }

  const consultarEmpresa = async (emp: EmpresaInfo): Promise<VendaComEmpresa[]> => {
    signal?.throwIfAborted();
    if (geracaoRequisicao !== cacheGeneration) throw new SalesIntegrationError("A configuração mudou durante a consulta. Consulte novamente.");
    const baseUrl = emp.sysproBaseUrl?.trim();
    if (!baseUrl) throw new SalesIntegrationError(`A filial ${emp.razaoSocial} não possui servidor Syspro configurado. A consulta não foi consolidada para evitar totais incompletos.`);

    // Include configuration and metadata in the identity, never the raw secret.
    const identidade = createHash("sha256").update(JSON.stringify([
      emp.id, emp.empresaCodigo, emp.cnpj, emp.razaoSocial,
      baseUrl, emp.sysproUseIis === true, emp.sysproToken?.trim() ?? "",
    ])).digest("hex");
    const cacheKey = JSON.stringify([identidade, dtIniNormalizada, dtFimNormalizada]);
    const emCache = vendasCache.get(cacheKey);

    if (!forcarAtualizacao && emCache && Date.now() - emCache.timestamp < CACHE_TTL_MS) {
      vendasCache.delete(cacheKey);
      vendasCache.set(cacheKey, emCache);
      registrarEvento("sales_cache_hit", { empresaId: emp.id });
      return emCache.data;
    }

    const consultaEmAndamento = vendasEmAndamento.get(cacheKey);
    if (!forcarAtualizacao && consultaEmAndamento) {
      registrarEvento("sales_inflight_join", { empresaId: emp.id });
      return aguardarConsulta(consultaEmAndamento, signal);
    }

    const geracao = cacheGeneration;
    if (forcarAtualizacao) vendasCache.delete(cacheKey);
    const consulta: Promise<VendaComEmpresa[]> = medirOperacao("sales_query", {
      empresaId: emp.id,
      periodoInicial: dtIniNormalizada,
      periodoFinal: dtFimNormalizada,
    }, async () => {
      try {
        const config = {
          baseUrl,
          useIis: emp.sysproUseIis === true,
          token: emp.sysproToken ?? null,
        };

        const dados = await consultarServidor(config);

        const filtradas: VendaComEmpresa[] = dados
          .filter((v) => mesmaEmpresaCodigo(v.empresa_codigo, emp.empresaCodigo))
          .map((v) => ({
            ...v,
            empresa_id: emp.id,
            empresa_nome: emp.razaoSocial,
            empresa_cnpj: emp.cnpj,
          }));

        return filtradas;
      } catch (err) {
        registrarEvento("sales_integration_failure", { empresaId: emp.id, status: (err as { status?: number } | null)?.status });
        // 401 é configuração, não indisponibilidade: a mensagem precisa dizer isso.
        const status = (err as { status?: number } | null)?.status;
        const mensagem = status === 401
          ? `A API do Syspro da filial ${emp.razaoSocial} exigiu autenticação (HTTP 401). Configure o Token da API desta empresa em Configurações.`
          : `Não foi possível consultar a filial ${emp.razaoSocial}. A consolidação não foi gerada para evitar totais incompletos.`;
        throw new SalesIntegrationError(mensagem, { cause: err });
      }
    }).then(dados => {
      if (geracao !== cacheGeneration) throw new SalesIntegrationError("A configuração mudou durante a consulta. Consulte novamente.");
      if (vendasEmAndamento.get(cacheKey) === consulta) {
        if (dados.length <= MAX_CACHE_ROWS) vendasCache.set(cacheKey, { timestamp: Date.now(), data: dados });
        limparCacheExpirado();
      }
      return dados;
    }).finally(() => {
      if (vendasEmAndamento.get(cacheKey) === consulta) vendasEmAndamento.delete(cacheKey);
    });

    vendasEmAndamento.set(cacheKey, consulta);
    return aguardarConsulta(consulta, signal);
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
