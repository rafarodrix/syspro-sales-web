import { diaCivilFinanceiro } from "./titulos";

export function chaveConsulta(partes: Record<string, string | number | boolean | null | undefined>): string {
  return Object.entries(partes)
    .filter(([, valor]) => valor !== undefined && valor !== null && valor !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([campo, valor]) => `${encodeURIComponent(campo)}=${encodeURIComponent(String(valor))}`)
    .join("&");
}

/** A ordem de seleção das filiais não altera o universo da consulta. */
export function normalizarEmpresaConsulta(empresaId:string):string {
  return empresaId === "todas" ? empresaId : [...new Set(empresaId.split(",").map(id=>id.trim()).filter(Boolean))].sort().join(",");
}

/** QueryClient é isolado por sessão e revisão de autorização. */
export const reportQueryKeys = {
  consulta: (usuarioId: string | null, chave: string) => ["consulta", usuarioId, chave] as const,
  pedidos: (empresaId: string, visao: "separacao" | "entregas", periodo: { inicial: string; final: string }) =>
    ["pedidos", empresaId, visao, periodo.inicial, periodo.final] as const,
  compras: (empresaId: string, periodo: { inicial: string; final: string }) => ["compras", empresaId, periodo.inicial, periodo.final] as const,
  estoque: (empresaId: string, periodo: { inicial: string; final: string }, codigoAuxiliar: string) => ["estoque", empresaId, periodo.inicial, periodo.final, codigoAuxiliar.trim()] as const,
  titulos: (empresaId: string, periodo: { inicial: string; final: string }, categoria: "pagar" | "receber", modo: "aberto" | "pagos" | "todos", diaLocal = diaCivilFinanceiro()) => ["titulos", empresaId, periodo.inicial, periodo.final, categoria, modo, diaLocal] as const,
  producao: (empresaId: string, periodo: { inicial: string; final: string }) => ["producao", empresaId, periodo.inicial, periodo.final] as const,
  vendas: (empresaId: string, periodo: { inicial: string; final: string }) =>
    ["vendas", JSON.stringify([normalizarEmpresaConsulta(empresaId), periodo.inicial, periodo.final])] as const,
};

export const REPORT_QUERY_TTL_MS = 5 * 60_000;

export function reportQueryPolicy(staleTime = REPORT_QUERY_TTL_MS) {
  return { staleTime, gcTime: REPORT_QUERY_TTL_MS, retry: false as const };
}
