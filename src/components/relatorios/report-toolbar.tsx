"use client";

import { useId, useState, type ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RastreabilidadeIndicador } from "@/lib/analytics-contract";
import { MetricsStrip } from "@/components/analytics/metrics-strip";

export function ReportToolbar({
  children,
  acoes,
  compactarAcoes = false,
}: {
  children: ReactNode;
  /** Controles do lado esquerdo da mesma linha (ex.: seletor de visão). */
  acoes?: ReactNode;
  compactarAcoes?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const painelId = useId();
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2">
      {acoes ? <div className="flex min-w-0 flex-wrap items-center gap-2">{acoes}</div> : null}
      {compactarAcoes ? <>
        <Button type="button" variant="outline" size="sm" className="min-h-11 min-w-11 sm:hidden" aria-expanded={aberto} aria-controls={painelId} onClick={()=>setAberto(v=>!v)}><Ellipsis className="size-4" aria-hidden/> Ações</Button>
        <div id={painelId} className={`min-w-0 basis-full flex-wrap items-center gap-2 sm:ml-auto sm:flex sm:basis-auto ${aberto?"flex":"hidden"}`}>{children}</div>
      </> : <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto">{children}</div>}
    </div>
  );
}

export function ReportFilters({
  children,
  count = 0,
  onClear,
}: {
  children: ReactNode;
  count?: number;
  onClear?: () => void;
}) {
  return (
    <details className="rounded-lg bg-muted/25 p-2 text-xs">
      <summary className="min-h-11 cursor-pointer font-medium sm:min-h-8">
        Filtros{count ? ` (${count})` : ""}
      </summary>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {children}
        {count > 0 && onClear ? (
          <Button size="sm" variant="ghost" className="min-h-11 sm:min-h-8" onClick={onClear}>
            Limpar filtros
          </Button>
        ) : null}
      </div>
    </details>
  );
}

export function ReportMetricStrip({
  items,
}: {
  items: { label: string; value: ReactNode; attention?: boolean; rastreabilidade?: RastreabilidadeIndicador }[];
}) {
  return (
    <MetricsStrip
      itens={items.map((item) => ({
        rotulo: item.label,
        valor: typeof item.value === "string" ? item.value : String(item.value ?? ""),
        attention: item.attention,
        rastreabilidade: item.rastreabilidade,
      }))}
    />
  );
}
