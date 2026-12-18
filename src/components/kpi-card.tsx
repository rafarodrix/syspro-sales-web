"use client";

import { MetricTrace } from "@/components/analytics/metric-trace";
import type { RastreabilidadeIndicador } from "@/lib/analytics-contract";
import { MetricValue } from "@/components/analytics/metric-value";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { Sparkline } from "@/components/analytics/sparkline";

export interface KpiCardProps {
  titulo: string;
  valor: string;
  unidade?: string;
  subtitulo?: string;
  variacao?: string;
  valorAnterior?: string;
  periodoComparado?: string;
  tendenciaPositiva?: boolean;
  neutro?: boolean;
  destaque?: boolean;
  /** Discreto por padrão: o ícone acompanha o rótulo, não compete com o número. */
  icone?: React.ElementType;
  sparklineData?: readonly (number | null)[];
  rastreabilidade?: RastreabilidadeIndicador;
}

/**
 * Indicador no padrão Enterprise Analytics.
 *
 * Sem cartão, gradiente ou sombra: uma hairline no topo separa a coluna e o
 * espaço fica com o número. O dado é neutro; a cor só aparece no desvio
 * (verde = favorável, vermelho = alerta), sempre acompanhada do valor do
 * período anterior para explicar a variação.
 */
export function KpiCard({
  titulo,
  valor,
  unidade,
  subtitulo,
  variacao,
  valorAnterior,
  periodoComparado,
  tendenciaPositiva = true,
  neutro = false,
  destaque = false,
  icone: Icone,
  sparklineData,
  rastreabilidade,
}: KpiCardProps) {
  const corVariacao = neutro
    ? "text-muted-foreground"
    : tendenciaPositiva
      ? "text-positivo"
      : "text-negativo";
  const IconeVariacao = neutro ? Minus : tendenciaPositiva ? ArrowUpRight : ArrowDownRight;

  return (
    <div className={`@container flex min-w-0 flex-col justify-start ${destaque ? "col-span-full sm:col-span-1 border-t-2 border-primary pt-1 sm:pt-3" : "border-t border-linha pt-1 sm:pt-3"}`}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1">
        <div className="flex min-w-0 items-center gap-1">
          {Icone && destaque ? <Icone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /> : null}
          <span className="min-w-0 break-words text-xs font-medium text-muted-foreground">{titulo}</span>
        </div>
        {rastreabilidade ? <MetricTrace titulo={titulo} dados={rastreabilidade} /> : <span/>}
        <div className="col-span-2 flex min-w-0 items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <MetricValue valor={valor} unidade={unidade} destaque={destaque} />
          </div>
          {sparklineData && sparklineData.length > 1 ? (
            <div className={destaque ? "shrink-0" : "hidden shrink-0 @min-[15rem]:block"}>
              <Sparkline dados={sparklineData} tom="neutro" altura={destaque ? 30 : 26}/>
            </div>
          ) : null}
        </div>
        {subtitulo ? <p className="col-span-2 mt-1 break-words text-[length:var(--texto-xs)] leading-snug text-muted-foreground">{subtitulo}</p> : null}
      </div>

      {variacao || valorAnterior ? (
        <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
          {variacao ? (
            <span
              className={`num inline-flex items-center gap-0.5 text-[length:var(--texto-xs)] font-semibold ${corVariacao}`}
              title={
                periodoComparado
                  ? `Variação sobre o período anterior (${periodoComparado})`
                  : "Variação sobre o período anterior"
              }
            >
              <IconeVariacao className="size-3" aria-hidden />
              {variacao}
            </span>
          ) : null}
          {valorAnterior ? (
            <span
              className="num break-words text-[length:var(--texto-xs)] text-muted-foreground"
              title={
                periodoComparado
                  ? `Período anterior (${periodoComparado}): ${valorAnterior}`
                  : `Período anterior: ${valorAnterior}`
              }
            >
              vs. {valorAnterior}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
