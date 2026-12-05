"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  BellRing,
  ChevronDown,
  CircleAlert,
  Info,
  Sparkles,
} from "lucide-react";
import type { Alerta360 } from "@/lib/visao-360-export";

export function DashboardAlerts({
  alertas,
  pendentes = 0,
  indisponiveis = 0,
}: {
  alertas: Alerta360[];
  pendentes?: number;
  indisponiveis?: number;
}) {
  const ordenados = [...alertas].sort(
    (a, b) =>
      (b.score ?? Number(b.nivel === "atencao") * 100) -
      (a.score ?? Number(a.nivel === "atencao") * 100),
  );
  const visiveis = ordenados.slice(0, 5);
  const altos = alertas.filter((item) => item.prioridade === "alta").length;
  const riscos = alertas.filter((item) => item.natureza === "risco").length;
  const oportunidades = alertas.filter(
    (item) => item.natureza === "oportunidade",
  ).length;
  const atencoes = alertas.filter((item) => item.nivel === "atencao").length;

  return (
    <details className="group rounded-lg border border-linha bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <BellRing className="size-5 shrink-0 text-primary" />
          <div>
            <h2 className="text-sm font-semibold">Central de atenção</h2>
            <p className="text-xs text-muted-foreground" role="status">
              {altos
                ? `${altos} alta prioridade`
                : `${atencoes} pontos de atenção`}
              {riscos ? ` · ${riscos} riscos` : ""}
              {oportunidades ? ` · ${oportunidades} oportunidades` : ""}
              {pendentes ? ` · ${pendentes} domínios consultando` : ""}
              {indisponiveis ? ` · ${indisponiveis} indisponíveis` : ""}
              {alertas.length > visiveis.length
                ? ` · Top 5 de ${alertas.length}`
                : ""}
            </p>
          </div>
        </div>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
      </summary>

      <div className="divide-y divide-linha border-t border-linha">
        {visiveis.length ? (
          visiveis.map((alerta) => {
            const Icon =
              alerta.natureza === "risco"
                ? CircleAlert
                : alerta.natureza === "oportunidade"
                  ? Sparkles
                  : alerta.natureza === "mudanca"
                    ? ArrowLeftRight
                    : alerta.nivel === "atencao"
                      ? CircleAlert
                      : Info;

            return (
              <Link
                key={alerta.id}
                href={alerta.href}
                prefetch={false}
                className="flex min-h-11 items-start gap-2 p-3 hover:bg-muted/40"
              >
                <Icon
                  className={
                    alerta.natureza === "risco"
                      ? "size-4 shrink-0 text-rose-600 dark:text-rose-400"
                      : alerta.natureza === "oportunidade"
                        ? "size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        : alerta.natureza === "mudanca"
                          ? "size-4 shrink-0 text-amber-600 dark:text-amber-400"
                          : alerta.nivel === "atencao"
                            ? "size-4 shrink-0 text-atencao"
                            : "size-4 shrink-0 text-primary"
                  }
                />
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex flex-wrap items-center gap-1.5">
                    <p className="text-xs text-muted-foreground">
                      {alerta.dominio}
                    </p>
                    {alerta.prioridade ? (
                      <span
                        className={
                          alerta.prioridade === "alta"
                            ? "rounded border border-rose-500/30 bg-rose-500/10 px-1 py-0.5 text-[9px] font-bold uppercase text-rose-700 dark:text-rose-400"
                            : alerta.prioridade === "media"
                              ? "rounded border border-amber-500/30 bg-amber-500/10 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-400"
                              : "rounded border border-linha px-1 py-0.5 text-[9px] font-bold uppercase text-muted-foreground"
                        }
                      >
                        {alerta.prioridade}
                      </span>
                    ) : null}
                    {alerta.natureza ? (
                      <span className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                        {alerta.natureza}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium">{alerta.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {alerta.detalhe}
                  </p>
                </div>
                <span className="text-xs text-primary">Ver análise</span>
              </Link>
            );
          })
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            Nenhum sinal identificado nos dados disponíveis. Isso não confirma
            ausência de problemas.
          </p>
        )}
      </div>
    </details>
  );
}
