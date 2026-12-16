import { tableFeatures, rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature, createSortedRowModel, createPaginatedRowModel, type ColumnDef, type RowData } from "@tanstack/react-table";

export const reportFeatures = tableFeatures({
  rowSortingFeature, rowPaginationFeature, columnOrderingFeature, columnVisibilityFeature,
  sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel(),
});

const collator = new Intl.Collator("pt-BR", { numeric: true });

export function reportColumnDefs<T extends RowData>(
  columns: readonly { id: string; value?: (row: T) => string | number | null | undefined }[],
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
