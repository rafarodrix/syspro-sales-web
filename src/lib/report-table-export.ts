import { formatarMoeda, formatarPercentual } from "./formatters";
import { formatarDataInputParaBR } from "./vendas";

import type { ReportExportColumn } from "./report-table-model";

/** Recebe a coleção integral ordenada, nunca apenas a página visível. */
export function linhasExportacaoRelatorio<T>(rows: readonly T[], columns: readonly ReportExportColumn<T>[], excel = false) {
  return rows.map(row => columns.map(column => {
    const value = column.value?.(row);
    if (typeof value === "number" && !Number.isFinite(value)) return "—";
    if (excel) return typeof value === "number" ? value : column.exportValue?.(row) ?? value ?? "—";
    if (column.exportValue) return column.exportValue(row);
    if (value == null) return "—";
    if (column.kind === "currency" && typeof value === "number") return formatarMoeda(value);
    if (column.kind === "percent" && typeof value === "number") return formatarPercentual(value, 2);
    if (column.kind === "date" && typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatarDataInputParaBR(value);
    return value;
  }));
}
