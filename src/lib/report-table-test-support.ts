import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { useTable, type RowData, type TableOptions } from "@tanstack/react-table";
import type { reportFeatures } from "./report-table-model";

/**
 * Exercita o adaptador público React v9 em ambiente Node, sem DOM.
 * useTable registra a reatividade exigida por constructTable.
 * Não importar este suporte no bundle dos componentes de produção.
 */
export function renderReportTableModel<T extends RowData, R>(
  options: TableOptions<typeof reportFeatures, T>,
  read: (table: ReturnType<typeof useTable<typeof reportFeatures, T>>) => R,
): R {
  let result: { value: R } | undefined;
  function Harness() {
    const table = useTable<typeof reportFeatures, T>(options);
    result = { value: read(table) };
    return null;
  }
  renderToString(createElement(Harness));
  if (!result) throw new Error("O adaptador React não produziu o modelo.");
  return result.value;
}
