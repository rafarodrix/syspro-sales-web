import { tableFeatures, rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature, createSortedRowModel, createPaginatedRowModel, type ColumnDef, type RowData } from "@tanstack/react-table";

export const reportFeatures = tableFeatures({
  rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel(),
});

/** Shared value contract for sorting, preferences and exports. */
export type ReportValue = string | number | null | undefined;
export type ReportValueColumn<T> = { id: string; value?: (row: T) => ReportValue; required?: boolean; fixed?: boolean };
export type ReportExportColumn<T> = Pick<ReportValueColumn<T>, "value"> & {
  exportValue?: (row: T) => string | number;
  kind?: string;
};

const collator = new Intl.Collator("pt-BR", { numeric: true });

/** Non-finite numeric values have no sortable business meaning. */
export function compareReportValues(a: unknown, b: unknown, descending = false): number {
  const missing = (v: unknown) => v == null || (typeof v === "number" && !Number.isFinite(v));
  if (missing(a)) return missing(b) ? 0 : 1;
  if (missing(b)) return -1;
  const result = typeof a === "number" && typeof b === "number"
    ? a - b : collator.compare(String(a), String(b));
  return descending ? -result : result;
}

export function reportColumnDefs<T extends RowData>(
  columns: readonly ReportValueColumn<T>[],
  descending = false,
): ColumnDef<typeof reportFeatures, T>[] {
  return columns.map(column => ({
    id: column.id,
    accessorFn: column.value,
    enableSorting: Boolean(column.value),
    sortUndefined: false,
    sortFn: (a, b, id) => {
      const av = a.getValue(id), bv = b.getValue(id);
      // TanStack reverses the comparator for descending order.
      return compareReportValues(av, bv, descending) * (descending ? -1 : 1);
    },
  }));
}
