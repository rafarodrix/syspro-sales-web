"use client";

import type { ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

export function SearchToolbar({ filtros, acoes, aviso, className, rotulo = "Consulta e filtros", recolherMobile = false }: {
  filtros: ReactNode;
  acoes?: ReactNode;
  aviso?: ReactNode;
  className?: string;
  rotulo?: string;
  /** Mantém uma única instância dos controles e sua semântica de consulta. */
  recolherMobile?: boolean;
}) {
  return (
    <section aria-label={rotulo} className={className ?? "no-print flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-b border-linha pb-2 sm:gap-2 sm:pb-3"}>
      {recolherMobile ? (
        <details className="group min-w-0 flex-1 sm:contents sm:[&::details-content]:block">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md border px-3 text-xs font-medium sm:hidden [&::-webkit-details-marker]:hidden"><SlidersHorizontal className="size-4" aria-hidden/> Filtros e período</summary>
          <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2 sm:mt-0 sm:flex-1">{filtros}</div>
        </details>
      ) : <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1">{filtros}</div>}
      {aviso || acoes ? <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 empty:hidden sm:gap-2">
        {aviso ? <span className="text-[length:var(--texto-xs)] text-muted-foreground">{aviso}</span> : null}
        {acoes}
      </div> : null}
    </section>
  );
}
