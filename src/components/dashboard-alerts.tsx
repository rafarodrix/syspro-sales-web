"use client";

import Link from "next/link";
import {
  BellRing,
  ChevronDown,
  CircleAlert,
  Info,
  Sparkles,
  ArrowLeftRight,
} from "lucide-react";
import type { AlertaGerencial } from "@/lib/alertas-gerenciais";
import type { Periodo } from "@/lib/periodo";
import type { ModoComparacao } from "@/lib/periodo-comparacao";

export function DashboardAlerts({
  alertas,
  empresaId,
  periodo,
  periodoComparacao,
  modoComparacao,
}: {
  alertas: AlertaGerencial[];
  empresaId: string;
  periodo: Periodo;
  periodoComparacao?: Periodo;
  modoComparacao: ModoComparacao;
}) {
  if (!alertas.length) return null;

  const altos = alertas.filter((item) => item.prioridade === "alta").length;
  const riscos = alertas.filter((item) => item.natureza === "risco").length;
  const oportunidades = alertas.filter(
    (item) => item.natureza === "oportunidade",
  ).length;

  return (
    <details className="group rounded-lg border border-border/60 bg-card shadow-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 marker:hidden">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BellRing className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-foreground">
              Alertas gerenciais
            </div>
            <div className="truncate text-[10px] text-muted-foreground">
              Top {alertas.length}
              {altos ? ` · ${altos} alta prioridade` : ""}
              {riscos ? ` · ${riscos} risco${riscos === 1 ? "" : "s"}` : ""}
              {oportunidades
                ? ` · ${oportunidades} oportunidade${oportunidades === 1 ? "" : "s"}`
                : ""}
            </div>
          </div>
        </div>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>

      <div className="divide-y divide-border/60 border-t border-border/60">
        {alertas.map((alerta) => {
          const Icon =
            alerta.natureza === "risco"
              ? CircleAlert
              : alerta.natureza === "oportunidade"
                ? Sparkles
                : alerta.natureza === "mudanca"
                  ? ArrowLeftRight
                  : Info;
          const params = new URLSearchParams({
            aba: alerta.relatorio,
            empresa: empresaId,
            periodoInicial: periodo.inicial,
            periodoFinal: periodo.final,
            comparacao: modoComparacao,
            ...(modoComparacao === "personalizado" && periodoComparacao
              ? {
                  comparacaoInicial: periodoComparacao.inicial,
                  comparacaoFinal: periodoComparacao.final,
                }
              : {}),
          });
          return (
            <Link
              key={alerta.id}
              href={`/relatorios?${params.toString()}`}
              className="flex items-start gap-2.5 px-3.5 py-3 transition-colors hover:bg-muted/40"
            >
              <Icon
                className={
                  alerta.natureza === "risco"
                    ? "mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400"
                    : alerta.natureza === "oportunidade"
                      ? "mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      : alerta.natureza === "mudanca"
                        ? "mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                        : "mt-0.5 size-4 shrink-0 text-primary"
                }
              />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className={
                      alerta.prioridade === "alta"
                        ? "rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-700 dark:text-rose-400"
                        : alerta.prioridade === "media"
                          ? "rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400"
                          : "rounded border border-border px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted-foreground"
                    }
                  >
                    {alerta.prioridade}
                  </span>
                  <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                    {alerta.natureza}
                  </span>
                </div>
                <div className="text-xs font-semibold text-foreground">
                  {alerta.titulo}
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {alerta.detalhe}
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-medium text-primary">
                Ver análise
              </span>
            </Link>
          );
        })}
      </div>
    </details>
  );
}
