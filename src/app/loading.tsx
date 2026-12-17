import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Carregando conteúdo" className="flex min-w-0 flex-col gap-3 p-3 sm:gap-4 sm:p-6">
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-11 w-full" />
      <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {Array.from({length:6},(_,index) => <div key={index} className="min-w-0 space-y-2 border-t border-linha py-2">
          <Skeleton className="h-3 w-20 max-w-full" />
          <Skeleton className="h-6 w-28 max-w-full" />
        </div>)}
      </div>
      <Skeleton className="h-48 w-full rounded-lg sm:h-72" />
    </div>
  );
}
