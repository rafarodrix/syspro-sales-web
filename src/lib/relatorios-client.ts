import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { aguardarConsulta, invalidarConsulta } from "./consulta-compartilhada";
import { reportQueryKeys, reportQueryPolicy } from "./query-key";
import { normalizarDataIso, type Periodo } from "./periodo";
import type { RelatorioCompras } from "./relatorio-compras";
import type { MovimentoKardexPublico } from "./kardex";
import type { PedidoSyspro } from "./pedidos";
import type { CategoriaTitulo, ResumoTitulos, TituloNormalizado } from "./titulos";
import type { ProducaoNormalizada, ResumoProducao } from "./producao";

type Opcoes = { queryClient: QueryClient; signal?: AbortSignal; forcarAtualizacao?: boolean };
export type ModoTitulos = "aberto" | "pagos" | "todos";
export interface RespostaTitulos {
  categoria: CategoriaTitulo; modo: ModoTitulos; empresaId: string; empresaNome: string; periodo: Periodo;
  consultadoEm: string; ignoradosPorEmpresa: number; avisoEmpresa?: boolean;
  itens: TituloNormalizado[]; resumo: ResumoTitulos;
}
export interface RespostaProducao {
  empresaId: string; empresaNome: string; periodo: Periodo; consultadoEm: string;
  ignoradosPorEmpresa: number; avisoEmpresa?: boolean; itens: ProducaoNormalizada[]; resumo: ResumoProducao;
}
export class ErroRelatorioApi extends Error {
  constructor(message: string, readonly status: number, readonly rotaNaoLiberada = false, readonly rotaNaoAutorizada = false) {
    super(message); this.name = "ErroRelatorioApi";
  }
}
/** TTL curto para projeções operacionais; não ampliar a tolerância das bases voláteis. */
const validade = { compras: 20_000, estoque: 20_000, pedidos: 10_000, titulos: 30_000, producao: 30_000 } as const;
function recorte(empresaId: string, periodo: Periodo) {
  if (!empresaId || !periodo.inicial || !periodo.final) throw new Error("Empresa e período são obrigatórios.");
  return { empresaId, dtInicial: periodo.inicial, dtFinal: periodo.final };
}
export function mesmoPeriodo(a: Periodo | null | undefined, b: Periodo) {
  return Boolean(a && normalizarDataIso(a.inicial) === normalizarDataIso(b.inicial) && normalizarDataIso(a.final) === normalizarDataIso(b.final));
}
async function buscar<T>(chave: QueryKey, rota: string, corpo: object, ttl: number, opcoes: Opcoes, validar: (d: T) => boolean): Promise<T> {
  const { queryClient: client, signal, forcarAtualizacao = false } = opcoes;
  signal?.throwIfAborted();
  if (forcarAtualizacao) await invalidarConsulta(client, chave, signal);
  signal?.throwIfAborted();
  const voo = client.fetchQuery({
    queryKey: chave,
    ...reportQueryPolicy(ttl),
    queryFn: async ({signal: sinal}) => {
      const res = await fetch(rota, {method:"POST", cache:"no-store", signal:sinal, headers:{"Content-Type":"application/json"}, body:JSON.stringify({...corpo, forcarAtualizacao})});
      const dados = await res.json().catch(()=>null) as (T & {error?:string; rotaNaoLiberada?:boolean; rotaNaoAutorizada?:boolean}) | null;
      if (!res.ok) throw new ErroRelatorioApi(dados?.error || "Consulta indisponível.", res.status, Boolean(dados?.rotaNaoLiberada), Boolean(dados?.rotaNaoAutorizada));
      if (!dados || !validar(dados)) throw new Error("Resposta inválida da consulta.");
      return dados as T;
    },
  });
  const autorizado = voo.catch(async (erro: unknown) => {
    if (erro instanceof ErroRelatorioApi && (erro.status === 401 || erro.status === 403)) {
      await client.cancelQueries();
      client.clear();
      if (typeof window !== "undefined") window.location.replace(erro.status === 401 ? "/login" : "/");
    }
    throw erro;
  });
  return aguardarConsulta(autorizado, signal);
}
export function buscarComprasApi(empresaId: string, periodo: Periodo, opcoes: Opcoes & {reaproveitarVendas?: boolean}) {
  return buscar<RelatorioCompras>(reportQueryKeys.compras(empresaId,periodo), "/api/relatorios/compras",{...recorte(empresaId,periodo),...(opcoes.forcarAtualizacao && opcoes.reaproveitarVendas ? {reaproveitarVendas:true} : {})},validade.compras,opcoes,d=>Array.isArray(d.itens)&&Boolean(d.resumo)&&Number.isFinite(d.resumo.totalProdutos));
}
export async function buscarEstoqueApi(empresaId: string, periodo: Periodo, codigoAuxiliar: string, opcoes: Opcoes) {
  const d = await buscar<{movimentos:MovimentoKardexPublico[]}>(reportQueryKeys.estoque(empresaId,periodo,codigoAuxiliar),"/api/estoque",{...recorte(empresaId,periodo),codigoAuxiliar:codigoAuxiliar.trim()},validade.estoque,opcoes,d=>Array.isArray(d.movimentos));
  return d.movimentos;
}
export async function buscarPedidosApi(empresaId: string, periodo: Periodo, visao: "entregas" | "separacao", opcoes: Opcoes) {
  // Ambas as projeções vêm da mesma consulta ERP, mas são autorizadas separadamente.
  if (opcoes.forcarAtualizacao) await invalidarConsulta(opcoes.queryClient,reportQueryKeys.pedidos(empresaId,visao==="entregas"?"separacao":"entregas",periodo),opcoes.signal);
  const d = await buscar<{pedidos:PedidoSyspro[]}>(reportQueryKeys.pedidos(empresaId,visao,periodo),"/api/pedidos?visao="+visao,recorte(empresaId,periodo),validade.pedidos,opcoes,d=>Array.isArray(d.pedidos));
  return d.pedidos;
}
export async function buscarTitulosApi(empresaId: string, periodo: Periodo, categoria: CategoriaTitulo, modo: ModoTitulos, opcoes: Opcoes) {
  // Atualizar a fonte invalida outras projeções do mesmo recorte, não outras categorias.
  if (opcoes.forcarAtualizacao) for (const outro of ["aberto","pagos","todos"] as const) {
    if (outro!==modo) await invalidarConsulta(opcoes.queryClient,reportQueryKeys.titulos(empresaId,periodo,categoria,outro),opcoes.signal);
  }
  return buscar<RespostaTitulos>(reportQueryKeys.titulos(empresaId,periodo,categoria,modo),"/api/financeiro/titulos",{...recorte(empresaId,periodo),categoria,modo},validade.titulos,opcoes,d=>d.empresaId===empresaId&&d.categoria===categoria&&d.modo===modo&&mesmoPeriodo(d.periodo,periodo)&&Boolean(d.resumo)&&Array.isArray(d.itens));
}
export function buscarProducaoApi(empresaId: string, periodo: Periodo, opcoes: Opcoes) {
  return buscar<RespostaProducao>(reportQueryKeys.producao(empresaId,periodo),"/api/producao",recorte(empresaId,periodo),validade.producao,opcoes,d=>d.empresaId===empresaId&&mesmoPeriodo(d.periodo,periodo)&&Boolean(d.resumo)&&Array.isArray(d.itens));
}
