"use client";

import { ArrowDownRight, ArrowUpRight, ChevronDown } from "lucide-react";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { formatarMoeda } from "@/lib/formatters";
import type { ItemContribuicaoVariacao } from "@/lib/vendas";

export interface DiagnosticoMetrica {
  label: string;
  value: string;
  detail?: string;
  attention?: boolean;
}

export function ReportDiagnostics({
  titulo = "Outros indicadores",
  tema,
  metricas = [],
  crescimento = [],
  queda = [],
}: {
  titulo?: string;
  /** Tema do conjunto, exibido discretamente ao lado do título. */
  tema?: string;
  metricas?: DiagnosticoMetrica[];
  crescimento?: ItemContribuicaoVariacao[];
  queda?: ItemContribuicaoVariacao[];
}) {
  if (!metricas.length && !crescimento.length && !queda.length) return null;

  const grupos =
    metricas.length + (crescimento.length ? 1 : 0) + (queda.length ? 1 : 0);

  return (
    <details className="group min-w-0 rounded-lg border border-linha bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-primary marker:hidden">
        <span>{titulo}</span>
        <span className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
          Ver detalhes · {grupos} grupo{grupos === 1 ? "" : "s"}
          <ChevronDown className="size-3.5 motion-safe:transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <section className="space-y-4 border-t border-linha p-4" aria-label={titulo}>
        {tema ? (
          <p className="text-[11px] text-muted-foreground">{tema}</p>
        ) : null}

      {metricas.length ? (
        <MetricsStrip itens={metricas.map(item => ({ rotulo: item.label, valor: item.value, detalhe: item.detail, attention: item.attention }))} />
      ) : null}

      {crescimento.length || queda.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          <DriverList
            titulo="Quem mais adicionou receita"
            itens={crescimento}
            positivo
          />
          <DriverList titulo="Quem mais retirou receita" itens={queda} />
        </div>
      ) : null}
      </section>
    </details>
  );
}

function DriverList({
  titulo,
  itens,
  positivo = false,
}: {
  titulo: string;
  itens: ItemContribuicaoVariacao[];
  positivo?: boolean;
}) {
  const Icon = positivo ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-foreground">
        <Icon
          className={
            positivo
              ? "size-3.5 text-positivo"
              : "size-3.5 text-negativo"
          }
        />
        {titulo}
      </div>
      {itens.length ? (
        <ol className="space-y-1.5">
          {itens.map((item) => (
            <li
              key={item.chave}
              className="flex items-center justify-between gap-3 text-xs"
            >
              <span className="min-w-0 break-words text-muted-foreground" title={item.nome}>
                {item.nome}
              </span>
              <span
                className={
                  positivo
                    ? "shrink-0 num font-medium text-positivo"
                    : "shrink-0 num font-medium text-negativo"
                }
              >
                {positivo ? "+" : ""}
                {formatarMoeda(item.diferenca)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[11px] text-muted-foreground">
          Nenhum movimento relevante neste recorte.
        </p>
      )}
    </div>
  );
}
