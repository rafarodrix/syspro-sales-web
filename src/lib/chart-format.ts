import { formatarMoeda, formatarNumero } from "@/lib/formatters";
export type FormatoGrafico = "moeda" | "numero";
export function formatarValorGrafico(valor: unknown, formato: FormatoGrafico): string {
  if (typeof valor !== "number" || !Number.isFinite(valor)) return "Indisponível";
  return formato === "moeda" ? formatarMoeda(valor) : formatarNumero(valor, 0);
}
export const tooltipStyle = { background: "var(--popover)", color: "var(--popover-foreground)", border: "1px solid var(--linha)", borderRadius: "var(--radius-md)", fontSize: 12, boxShadow: "none" } as const;

export type TomGrafico = "neutro" | "positivo" | "negativo";
export function classeTomGrafico(tom: TomGrafico): string {
  return tom === "positivo" ? "text-positivo" : tom === "negativo" ? "text-negativo" : "text-muted-foreground";
}
