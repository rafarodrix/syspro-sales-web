"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useReportFooter } from "@/components/report-footer-context";
import { ArrowDownRight, ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { formatarMoeda } from "@/lib/formatters";
import type { ItemContribuicaoVariacao } from "@/lib/vendas";

export interface DiagnosticoMetrica {
  label: string;
  value: string;
  detail?: string;
  definicao?: string;
  attention?: boolean;
}

export function ReportDiagnostics({
  titulo = "Análise complementar",
  tema,
  metricas = [],
  crescimento = [],
  queda = [],
  children,
}: {
  titulo?: string;
  /** Tema do conjunto, exibido discretamente ao lado do título. */
  tema?: string;
  metricas?: DiagnosticoMetrica[];
  crescimento?: ItemContribuicaoVariacao[];
  queda?: ItemContribuicaoVariacao[];
  children?: ReactNode;
}) {
  const destino = useReportFooter("analysis");
  if (!metricas.length && !crescimento.length && !queda.length && !children) return null;

  const conteudo = (
    <Dialog>
      <div className="no-print flex items-center">
        <DialogTrigger asChild>
          <button type="button" className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-xs text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary sm:min-h-8 any-pointer-coarse:min-h-11">
            <ChartNoAxesCombined className="size-4" aria-hidden />{titulo === "Diagnóstico" ? "Análise complementar" : titulo}
          </button>
        </DialogTrigger>
      </div>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{titulo === "Diagnóstico" ? "Análise complementar" : titulo}</DialogTitle>
          <DialogDescription>{tema || "Indicadores complementares do relatório."}</DialogDescription>
        </DialogHeader>
        <section className="min-w-0 space-y-3">
      {metricas.length ? (
        <MetricsStrip itens={metricas.map(item => ({ rotulo: item.label, valor: item.value, detalhe: item.detail, definicao:item.definicao, attention: item.attention }))} />
      ) : null}

      {crescimento.length > 0 || queda.length > 0 ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {crescimento.length > 0 && <DriverList
            titulo="Contribuições positivas"
            itens={crescimento}
            positivo
          />}
          {queda.length > 0 && <DriverList titulo="Contribuições negativas" itens={queda} />}
        </div>
      ) : null}
      {children}
      </section>
      </DialogContent>
    </Dialog>
  );
  return destino ? createPortal(conteudo, destino) : conteudo;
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
    <div className="min-w-0 border-t border-linha pt-3">
      <div className="mb-2 flex items-center gap-1.5 text-[length:var(--texto-xs)] font-bold text-foreground">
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
        <ol className="divide-y divide-linha">
          {itens.map((item) => (
            <li
              key={item.chave}
              className="flex items-center justify-between gap-3 py-2 text-xs"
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
        <p className="text-[length:var(--texto-xs)] text-muted-foreground">
          Nenhum movimento relevante neste recorte.
        </p>
      )}
    </div>
  );
}
