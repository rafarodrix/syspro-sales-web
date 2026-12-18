"use client";

import { useId, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useClientReady } from "@/hooks/use-client-ready";
import { Button } from "@/components/ui/button";

export function SearchToolbar({ filtros, acoes, aviso, className, rotulo = "Consulta e filtros", recolherMobile = false }: {
  filtros: ReactNode;
  acoes?: ReactNode;
  aviso?: ReactNode;
  className?: string;
  rotulo?: string;
  /** Mantém uma única instância dos controles e sua semântica de consulta. */
  recolherMobile?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const pronto = useClientReady();
  return (
    <section aria-label={rotulo} className={className ?? "no-print flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-b border-linha pb-2 sm:gap-2 sm:pb-3"}>
      {recolherMobile ? (
        <>
          <Button type="button" variant="outline" className="min-h-11 gap-2 px-3 text-xs font-medium sm:hidden" disabled={!pronto} aria-expanded={aberto} aria-controls={id} onClick={()=>setAberto(v=>!v)}><SlidersHorizontal className="size-4" aria-hidden/> Filtros e período</Button>
          <div id={id} className={`min-w-0 basis-full flex-wrap items-center gap-2 sm:flex sm:basis-auto sm:flex-1 ${aberto ? "flex" : "hidden"}`}>{filtros}</div>
        </>
      ) : <div className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-1">{filtros}</div>}
      {aviso || acoes ? <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 empty:hidden sm:gap-2">
        {aviso ? <span className="text-[length:var(--texto-xs)] text-muted-foreground">{aviso}</span> : null}
        {acoes}
      </div> : null}
    </section>
  );
}
