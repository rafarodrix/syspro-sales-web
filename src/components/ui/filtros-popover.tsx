"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Filtros secundários em popover (docs/design-system.md › UX06).
 *
 * A barra de filtros mostra só a busca e o que está ativo; o resto abre aqui.
 * Evita a faixa de 2–3 linhas de selects que empurra a tabela para baixo.
 */
export function FiltrosPopover({
  children,
  ativos = 0,
  rotulo = "Filtros",
}: {
  children: ReactNode;
  /** Quantidade de filtros aplicados — aparece como selo. */
  ativos?: number;
  rotulo?: string;
}) {
  return (
    <details className="group relative w-full sm:w-auto">
      <summary className="flex min-h-11 w-full sm:min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-md border bg-background px-3 text-xs font-semibold text-foreground marker:hidden hover:bg-muted/60 [&::-webkit-details-marker]:hidden">
        <SlidersHorizontal className="size-3.5 text-muted-foreground" />
        {rotulo}
        {ativos > 0 ? (
          <span className="rounded bg-primary/10 px-1.5 text-xs font-medium text-primary">{ativos}</span>
        ) : null}
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="relative mt-2 w-full min-w-0 space-y-3 rounded-lg bg-popover p-3 sm:absolute sm:left-0 sm:top-[calc(100%+6px)] sm:z-40 sm:mt-0 sm:w-72 sm:max-w-[calc(100vw-2rem)] sm:border sm:shadow-md">
        {children}
      </div>
    </details>
  );
}
