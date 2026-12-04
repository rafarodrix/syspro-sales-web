"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import type { PontoFaturamento, ProdutoRankeado } from "@/lib/vendas";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
  formatarK,
  formatarDataVisual,
} from "@/lib/formatters";
import { Badge } from "@/components/ui/badge";

type FormatoDoGrafico = "moeda" | "numero";

// Linear interpolation avoids inventing extrema between observed daily values.
function generateLinearPath(points: { x: number; y: number | null }[]): string {
  let previous = false;
  return points.map(p => {
    if (p.y === null) { previous = false; return ""; }
    const command = previous ? "L" : "M";
    previous = true;
    return `${command} ${p.x},${p.y}`;
  }).join(" ");
}

export function GraficoFaturamento({
  dados,
  formato = "moeda",
  rotuloMetrica,
  temComparacao = false,
}: {
  dados: PontoFaturamento[];
  formato?: FormatoDoGrafico;
  rotuloMetrica?: string;
  temComparacao?: boolean;
}) {
  const [pontoSelecionado, setPontoSelecionado] = useState<string | null>(null);
  type PontoInterativo = {
    x: number;
    y: number;
    item: PontoFaturamento;
    indice: number;
  };
  const selecionar = (p: PontoInterativo | null) => setPontoSelecionado(p?.item.data ?? null);

  const { pontosArray, pontosAnterioresArray, yLabels, zeroY } = useMemo(() => {
    if (!dados.length)
      return { pontosArray: [], pontosAnterioresArray: [], yLabels: [], zeroY: 88 };

    const values = dados.flatMap((item) => temComparacao && item.totalAnterior !== undefined
      ? [item.total, item.totalAnterior] : [item.total]);
    const min = Math.min(0, ...values);
    const max = Math.max(0, ...values);
    const step = Math.max(1, Math.ceil((max - min) / 4));
    const lower = Math.floor(min / step) * step;
    const upper = Math.max(lower + step * 4, Math.ceil(max / step) * step);
    const toY = (value: number) => 88 - ((value - lower) / (upper - lower)) * 76;
    const labels = [0, 1, 2, 3, 4].map((i) => lower + (upper - lower) * i / 4);

    const pontosArray = dados.map((item, indice) => {
      const x = dados.length === 1 ? 50 : (indice / (dados.length - 1)) * 100;
      const y = toY(item.total);
      return { x, y, item, indice };
    });

    const pontosAnterioresArray = dados.map((item, indice) => {
      const x = dados.length === 1 ? 50 : (indice / (dados.length - 1)) * 100;
      const totalAnt = item.totalAnterior;
      const y = totalAnt === undefined ? null : toY(totalAnt);
      return { x, y, total: totalAnt };
    });

    return { pontosArray, pontosAnterioresArray, yLabels: labels, zeroY: toY(0) };
  }, [dados, temComparacao]);

  const pontoHover = pontosArray.find(p => p.item.data === pontoSelecionado) ?? null;
  const smoothCurrentPath = useMemo(
    () => generateLinearPath(pontosArray),
    [pontosArray],
  );

  const smoothPreviousPath = useMemo(
    () => generateLinearPath(pontosAnterioresArray),
    [pontosAnterioresArray],
  );

  const smoothAreaCurrent = useMemo(() => {
    if (pontosArray.length <= 1) return "";
    return `${smoothCurrentPath} L 100,${zeroY} L 0,${zeroY} Z`;
  }, [smoothCurrentPath, pontosArray, zeroY]);

  const dateTicks = useMemo(() => {
    if (dados.length <= 5) return dados;
    const step = Math.ceil(dados.length / 4);
    return dados.filter(
      (_, index) => index % step === 0 || index === dados.length - 1,
    );
  }, [dados]);

  if (!dados.length) return <EstadoVazio />;

  return (
    <div
      className="flex flex-col gap-3.5"
      aria-label={rotuloMetrica ?? "Evolução diária de vendas"}
    >
      <div className="relative flex h-72 w-full pt-2">
        {/* Y Axis Labels */}
        <div className="relative w-16 shrink-0 pr-3 text-right text-[11px] font-mono font-semibold text-muted-foreground select-none">
          {yLabels.map((val, index) => (
            <span key={`${val}-${index}`} className="absolute right-3 -translate-y-1/2 leading-none" style={{ top: `${88 - index * 19}%` }}>
              {formato === "moeda" ? formatarK(val) : val}
            </span>
          ))}
        </div>

        {/* SVG Chart Area */}
        <div className="relative flex-1 overflow-visible">
          <svg
            className="size-full overflow-visible select-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            role="group" aria-label={rotuloMetrica ?? "Evolução de vendas"}
          >


            {/* Linhas de Grade Sutis */}
            {[12, 31, 50, 69, 88].map((y) => (
              <line
                key={y}
                x1="0"
                x2="100"
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-border/50"
                strokeDasharray="3 3"
                strokeWidth="0.35"
                vectorEffect="non-scaling-stroke"
              />
            ))}

            {/* Preenchimento de Área com Curva Suave (Current Period) */}
            {smoothAreaCurrent && (
              <path
                d={smoothAreaCurrent}
                fill="var(--primary)"
                fillOpacity="0.08"
                className="motion-safe:transition-all motion-safe:duration-300"
              />
            )}

            {/* Linha Comparativa do Período Anterior (Dashed) */}
            {temComparacao && smoothPreviousPath && (
              <path
                d={smoothPreviousPath}
                fill="none"
                stroke="var(--muted-foreground)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                opacity="0.9"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Linha Principal com Curva Suave e Glow (Current Period) */}
            {smoothCurrentPath && (
              <path
                d={smoothCurrentPath}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.4"
                vectorEffect="non-scaling-stroke"
                className="motion-safe:transition-all motion-safe:duration-300"
              />
            )}

            {/* Linha Guia Vertical no Hover */}
            {pontoHover && (
              <line
                x1={pontoHover.x}
                x2={pontoHover.x}
                y1={12}
                y2={88}
                stroke="var(--primary)"
                strokeWidth="1"
                strokeDasharray="2 2"
                opacity="0.6"
                vectorEffect="non-scaling-stroke"
              />
            )}

            {/* Marcadores de Nós Interativos (Bklit style) */}
            {pontosArray.map((p, idx) => {
              const isHovered = pontoHover?.indice === idx;
              return (
                <g
                  key={idx}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${formatarDataVisual(p.item.data)}: ${formato === "moeda" ? formatarMoeda(p.item.total) : formatarNumero(p.item.total, 0)}${temComparacao ? `; período anterior: ${p.item.totalAnterior === undefined ? "indisponível" : formato === "moeda" ? formatarMoeda(p.item.totalAnterior) : formatarNumero(p.item.totalAnterior, 0)}` : ""}`}
                  onFocus={() => selecionar(p)}
                  onBlur={() => selecionar(null)}
                  onClick={() => selecionar(p)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selecionar(p);
                    }
                  }}
                >
                  {/* Ponto externo / anel no hover */}
                  {isHovered && (
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="4.2"
                      fill="var(--primary)"
                      opacity="0.25"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {/* Ponto principal */}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? "2.8" : "1.6"}
                    className="fill-background stroke-primary motion-safe:transition-all motion-safe:duration-200"
                    strokeWidth={isHovered ? "1.8" : "1"}
                    vectorEffect="non-scaling-stroke"
                  />
                  {/* Alvo de toque/mouse ampliado */}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="8"
                    fill="transparent"
                    onMouseEnter={() => selecionar(p)}
                    onMouseLeave={() => selecionar(null)}
                  />
                </g>
              );
            })}
          </svg>

          {/* Tooltip Card Bklit Glassmorphism */}
          {pontoHover && (
            <div
              className="pointer-events-none absolute z-30 -translate-y-full rounded-lg border bg-popover p-2.5 text-xs w-44 max-w-full"
              style={{
                left: `clamp(0px, calc(${pontoHover.x}% - 5.5rem), calc(100% - min(11rem, 100%)))`,
                top: `calc(${pontoHover.y}% - 12px)`,
              }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5 font-bold text-foreground">
                <span>{pontoHover.item.rotulo}</span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {formatarDataVisual(pontoHover.item.data)}
                </span>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-muted-foreground">Atual:</span>
                <span className="font-mono font-extrabold text-primary text-xs">
                  {formato === "moeda"
                    ? formatarMoeda(pontoHover.item.total)
                    : formatarNumero(pontoHover.item.total, 0)}
                </span>
              </div>

              {temComparacao && pontoHover.item.totalAnterior !== undefined && (
                <div className="mt-1 flex items-center justify-between gap-3 border-t border-border/40 pt-1 text-[11px]">
                  <span className="text-muted-foreground">Anterior:</span>
                  <span className="font-mono font-semibold text-muted-foreground">
                    {formato === "moeda"
                      ? formatarMoeda(pontoHover.item.totalAnterior)
                      : formatarNumero(pontoHover.item.totalAnterior, 0)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <details className="rounded-md border border-linha p-2 text-xs">
        <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:outline-2 focus-visible:outline-primary">Dados da evolução</summary>
        <div role="region" aria-label="Dados do gráfico" tabIndex={0} className="max-h-72 overflow-auto focus-visible:outline-2 focus-visible:outline-primary">
          <table className="w-full text-xs">
            <caption className="sr-only">{rotuloMetrica ?? "Evolução de vendas"} ({formato === "moeda" ? "R$" : "quantidade"})</caption>
            <thead><tr><th scope="col" className="text-left p-2">Data</th><th scope="col" className="text-right p-2">Atual</th>{temComparacao && <th scope="col" className="text-right p-2">Anterior</th>}</tr></thead>
            <tbody>{dados.map(item => <tr key={item.data} className="border-t border-linha">
              <th scope="row" className="text-left p-2 font-normal">{formatarDataVisual(item.data)}</th>
              <td className="text-right p-2 num">{formato === "moeda" ? formatarMoeda(item.total) : formatarNumero(item.total, 0)}</td>
              {temComparacao && <td className="text-right p-2 num">{item.totalAnterior === undefined ? "Indisponível" : formato === "moeda" ? formatarMoeda(item.totalAnterior) : formatarNumero(item.totalAnterior, 0)}</td>}
            </tr>)}</tbody>
          </table>
        </div>
      </details>
      {/* X Axis Ticks */}
      <div className="flex justify-between gap-1 pl-16 pr-1 text-xs num text-muted-foreground">
        {dateTicks.map((tick) => (
          <span key={tick.data}>{formatarDataVisual(tick.data)}</span>
        ))}
      </div>

      {/* Legenda Executiva Estilo Bklit UI */}
      <div className="flex flex-wrap items-center justify-center gap-6 pt-1 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-primary shadow-xs" />
          <span className="font-semibold text-foreground">
            {rotuloMetrica ??
              (formato === "moeda" ? "Faturamento realizado" : "Pedidos / NF")}
          </span>
        </div>
        {temComparacao && (
          <div className="flex items-center gap-2">
            <span className="h-0.5 w-4 border-b-2 border-dashed border-muted-foreground" />
            <span>Período Anterior</span>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Top Produtos com Barras Ranqueadas Bklit UI + Badges de Pódio (#1, #2, #3)
 */
export function GraficoProdutos({
  dados,
  empresaId,
  periodo,
  rotuloMetrica = "faturamento",
}: {
  dados: ProdutoRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  rotuloMetrica?: string;
}) {
  if (!dados.length) return <EstadoVazio />;

  const menorValor = Math.min(0, ...dados.map((item) => item.total));
  const maiorValor = Math.max(0, ...dados.map((item) => item.total));
  const amplitude = maiorValor - menorValor || 1;
  const posicao = (valor: number) => (valor - menorValor) / amplitude * 100;
  const zero = posicao(0);
  const xTicks = amplitude === 1 && maiorValor === menorValor
    ? [0] : [menorValor, menorValor + amplitude / 2, maiorValor];

  const getPodiumBadge = (index: number) => (
    <span className="num flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
      {index + 1}
    </span>
  );

  return (
    <div
      className="flex flex-col justify-between gap-4"
      aria-label={`Produtos com maior ${rotuloMetrica}`}
    >
      <div className="flex flex-col gap-3 py-1">
        {dados.map((item, index) => {
          const href = empresaId
            ? linkDetalheVendas(empresaId, periodo, "busca", item.produto)
            : undefined;

          const content = (
            <div className="group/prod flex flex-col gap-1.5 p-1 rounded-lg transition-all hover:bg-muted/30">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  {getPodiumBadge(index)}
                  <span
                    className={`truncate font-semibold ${
                      href ? "group-hover/prod:text-primary transition-colors" : "text-foreground"
                    }`}
                    title={`${item.codigo ? `[${item.codigo}] ` : ""}${item.produto}`}
                  >
                    {item.produto}
                  </span>
                  {item.quantidade > 0 && (
                    <Badge variant="outline" className="text-[11px] font-mono px-1 py-0 h-4">
                      {formatarNumero(item.quantidade, 2)} {item.un}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                  <span className="font-extrabold text-foreground">
                    {formatarMoeda(item.total)}
                  </span>
                  <span className="text-muted-foreground text-[11px]">
                    ({formatarPercentual(item.percentual, 1)})
                  </span>
                </div>
              </div>

              {/* Barra com Gradiente Bklit */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted/60">
                <div
                  className={`absolute h-full rounded-full ${item.total < 0 ? "bg-negativo" : "bg-primary"}`}
                  style={{ left: `${Math.min(zero, posicao(item.total))}%`, width: `${Math.abs(posicao(item.total) - zero)}%` }}
                />
                {menorValor < 0 && <span aria-hidden className="absolute inset-y-0 w-px bg-foreground" style={{ left: `${zero}%` }} />}
              </div>
            </div>
          );

          return href ? (
            <Link key={`${item.id}-${index}`} href={href} prefetch={false} className="block rounded-md focus-visible:outline-2 focus-visible:outline-primary">
              {content}
            </Link>
          ) : (
            <div key={`${item.id}-${index}`}>{content}</div>
          );
        })}
      </div>

      {/* Eixo X com Escala */}
      <div className="flex justify-between border-t border-border/60 pt-2 text-[11px] font-mono font-semibold text-muted-foreground">
        {xTicks.map((val, index) => (
          <span key={`${val}-${index}`}>{formatarK(val)}</span>
        ))}
      </div>
    </div>
  );
}

function EstadoVazio() {
  return (
    <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
      Sem dados para o período selecionado.
    </div>
  );
}
