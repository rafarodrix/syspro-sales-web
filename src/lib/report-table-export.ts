import { formatarMoeda, formatarPercentual } from "./formatters";
import { formatarDataInputParaBR } from "./vendas";

type Coluna<T> = {
  value?: (row: T) => string | number | null | undefined;
  exportValue?: (row: T) => string | number;
  kind?: string;
};

/** Recebe a coleção integral ordenada, nunca apenas a página visível. */
export function linhasExportacaoRelatorio<T>(rows: readonly T[], columns: readonly Coluna<T>[], excel = false) {
  return rows.map(row => columns.map(column => {
    const value = column.value?.(row);
    if (excel) return typeof value === "number" ? value : column.exportValue?.(row) ?? value ?? "—";
    if (column.exportValue) return column.exportValue(row);
    if (value == null) return "—";
    if (column.kind === "currency" && typeof value === "number") return formatarMoeda(value);
    if (column.kind === "percent" && typeof value === "number") return formatarPercentual(value, 2);
    if (column.kind === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatarDataInputParaBR(value);
    return value;
  }));
}
