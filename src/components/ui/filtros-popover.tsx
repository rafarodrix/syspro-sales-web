"use client";

import { useRef, useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useClientReady } from "@/hooks/use-client-ready";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";

/** Filtros de visão com aplicação imediata, sem duplicar formulários. */
export function FiltrosPopover({ children, ativos = 0, rotulo = "Filtros" }: {
  children: ReactNode;
  ativos?: number;
  rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const pronto = useClientReady();
  const trigger = useRef<HTMLButtonElement>(null);
  const nome = ativos > 0 ? rotulo + " (" + ativos + ")" : rotulo;
  return (
    <>
      <Button ref={trigger} disabled={!pronto} type="button" variant="outline" size="sm"
        className="min-h-11 min-w-11 shrink-0 gap-1.5 px-2.5 sm:min-h-9 sm:min-w-9"
        aria-label={nome} title={nome} aria-haspopup="dialog"
        aria-expanded={aberto} onClick={() => setAberto(true)}>
        <SlidersHorizontal className="size-4" aria-hidden />
        <span className="hidden sm:inline">{rotulo}</span>
        {ativos > 0 && <span className="rounded bg-primary/10 px-1.5 text-xs text-primary">{ativos}</span>}
      </Button>
      <Drawer aberto={aberto} onOpenChange={setAberto} titulo={rotulo} retornoFoco={trigger}>
        <div className="min-w-0 space-y-4 p-4">{children}</div>
      </Drawer>
    </>
  );
}
