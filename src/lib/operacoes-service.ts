import { criarCacheSyspro, chaveConsultaSyspro } from "@/lib/syspro-cache-policy";
import { consultarSysproAdaptativamente } from "@/lib/syspro-consulta-adaptativa";
import { erroPeriodo, erroPeriodoSemLimite, normalizarDataIso } from "@/lib/periodo";
import { mesmaEmpresaCodigo } from "@/lib/empresa-codigo";
import { consultarProducao, consultarTitulosPagar, consultarTitulosReceber, SysproApiError } from "@/lib/syspro-api";
import { diaCivilFinanceiro, normalizarTitulo, type CategoriaTitulo, type TituloNormalizado } from "@/lib/titulos";
import { normalizarProducao, type ProducaoNormalizada } from "@/lib/producao";
import type { EmpresaInfo } from "@/lib/sales-service";
import { resolverConfiguracaoSyspro } from "@/lib/config-syspro";

type Snapshot<T> = { itens: T[]; consultadoEm: string; ignoradosPorEmpresa: number };
const invalidado = () => new SysproApiError("A configuração mudou durante a consulta. Consulte novamente.", 409);
const financeiro = criarCacheSyspro<Snapshot<TituloNormalizado>>("financeiro", invalidado, dados => dados.itens.length);
const producao = criarCacheSyspro<Snapshot<ProducaoNormalizada>>("producao", invalidado, dados => dados.itens.length);
type Consulta = { empresa: EmpresaInfo; dtInicial: string; dtFinal: string; signal?: AbortSignal; forcarAtualizacao?: boolean };

async function consultarAutorizado<T>(
  cache: import("@/lib/cache-consulta-servidor").CacheConsultaServidor<Snapshot<T>>,
  opcoes: Consulta,
  filtros: string[],
  consultar: typeof consultarProducao | typeof consultarTitulosPagar | typeof consultarTitulosReceber,
  normalizar: (bruto: unknown) => T,
  validarPeriodo: (periodo: { inicial: string; final: string }) => string | null = erroPeriodo,
): Promise<Snapshot<T>> {
  const { empresa, signal, forcarAtualizacao } = opcoes;
  const janela = { inicial: normalizarDataIso(opcoes.dtInicial), final: normalizarDataIso(opcoes.dtFinal) };
  const erro = validarPeriodo(janela);
  if (erro) throw new SysproApiError(erro, 400);
  const configuracao = resolverConfiguracaoSyspro(empresa);
  if (!configuracao.baseUrl) throw new SysproApiError("Origem Syspro não configurada.", 400);
  const config = { baseUrl: configuracao.baseUrl, useIis: configuracao.useIis, token: configuracao.token };
  const chave = chaveConsultaSyspro(empresa, janela.inicial, janela.final, filtros);
  // A consulta compartilhada não pertence ao sinal de um consumidor individual.
  return cache.consultar(chave, async (consultaSignal) => {
    const brutos = await consultarSysproAdaptativamente<unknown>(janela, parte => consultar(config, { dtInicial: parte.inicial, dtFinal: parte.final }, consultaSignal), consultaSignal);
    const considerados = brutos.filter(item => item !== null && typeof item === "object" && mesmaEmpresaCodigo((item as Record<string, unknown>).empresa_codigo, empresa.empresaCodigo));
    if (brutos.length && !considerados.length) throw new SysproApiError("Nenhum registro pertence à empresa autorizada. Verifique o código da empresa no Syspro.", 502);
    // Arrow explícita: `map(normalizarTitulo)` passava o índice como 2º argumento (referencia),
    // e `diferencaEmDias` quebrava com "referencia.getUTCFullYear is not a function".
    return { itens: considerados.map(item => normalizar(item)), consultadoEm: new Date().toISOString(), ignoradosPorEmpresa: brutos.length - considerados.length };
  }, { generation: cache.generation, signal, forcar: forcarAtualizacao });
}

export function obterTitulos(opcoes: Consulta & { categoria: CategoriaTitulo }) {
  return consultarAutorizado(financeiro, opcoes, [opcoes.categoria, diaCivilFinanceiro()], opcoes.categoria === "pagar" ? consultarTitulosPagar : consultarTitulosReceber, normalizarTitulo, erroPeriodoSemLimite);
}
export function obterProducao(opcoes: Consulta) {
  return consultarAutorizado(producao, opcoes, [], consultarProducao, normalizarProducao);
}
