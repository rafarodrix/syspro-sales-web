import { tableFeatures, rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature, createSortedRowModel, createPaginatedRowModel, type ColumnDef, type RowData } from "@tanstack/react-table";

export const reportFeatures = tableFeatures({
  rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel(),
});

/** Shared value contract for sorting, preferences and exports. */
export type ReportValue = string | number | null | undefined;
export type ReportValueColumn<T> = { id: string; value?: (row: T) => ReportValue };
export type ReportExportColumn<T> = Pick<ReportValueColumn<T>, "value"> & {
  exportValue?: (row: T) => string | number;
  kind?: string;
};

const collator = new Intl.Collator("pt-BR", { numeric: true });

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
      if (av == null || bv == null) {
        const sinal = av == null ? (bv == null ? 0 : 1) : -1;
        return descending ? -sinal : sinal;
      }
      return typeof av === "number" && typeof bv === "number" ? av - bv : collator.compare(String(av), String(bv));
    },
  }));
}
