/** Metadata only: existing vendas.ts and metricas-negocio.ts own formulas. */
export type PeriodoAnalitico = { inicial: string; final: string };
export type Cobertura = "complete" | "partial" | "unknown";
export type Observacao = { status: "observed"; value: number } | { status: "missing" | "unavailable"; value: null };
export type SerieAnalitica = {
  metricId: string;
  formulaVersion: string;
  scope: { empresaId: string };
  periodo: PeriodoAnalitico;
  timezone: string;
  coverage: Cobertura;
  points: Array<{ at: string } & Observacao>;
};
export const METRICAS = {
  faturamento: { id: "faturamento", unit: "BRL", grain: "dia", formulaVersion: "1", definition: "Soma do valorItem no recorte de vendas autorizado.", source: "vendas.ts:resumoVendas/dadosPorMetrica" },
  notas: { id: "notas", unit: "documentos", grain: "dia", formulaVersion: "1", definition: "Contagem de chaves distintas de nota.", source: "vendas.ts:chaveDaNota" },
  ticket: { id: "ticket", unit: "BRL/documento", grain: "dia", formulaVersion: "1", definition: "Faturamento dividido pela contagem de notas; sem denominador não há ticket definido.", source: "vendas.ts:resumoVendas/dadosPorMetrica" },
  itens: { id: "itens", unit: "quantidade em unidades de venda", grain: "dia", formulaVersion: "1", definition: "Soma das quantidades dos itens; unidades heterogêneas não equivalem a uma medida física homogênea.", source: "vendas.ts:dadosPorMetrica" },
} as const;
export function observacao(valor: number | null | undefined): Observacao {
  return typeof valor === "number" && Number.isFinite(valor) ? { status: "observed", value: valor } : { status: "unavailable", value: null };
}
const FILTROS = ["busca", "departamento", "vendedor", "formaPagamento"] as const;
export function linkDetalheVendas(empresaId: string, periodo: PeriodoAnalitico | undefined, filtro: string, valor: string): string | undefined {
  if (!empresaId || !periodo || !FILTROS.some(f => f === filtro)) return undefined;
  return "/vendas?" + new URLSearchParams({ empresa: empresaId, periodoInicial: periodo.inicial, periodoFinal: periodo.final, [filtro]: valor }).toString();
}
