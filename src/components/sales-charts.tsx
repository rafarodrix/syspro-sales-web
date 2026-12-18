"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { linkDetalheItensVendas } from "@/lib/drilldown-vendas";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import type { ProdutoRankeado } from "@/lib/vendas";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
  formatarK,
  formatarDataVisual,
} from "@/lib/formatters";
import type { PontoEvolucaoDashboard } from "@/lib/dashboard-series";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { formatarValorGrafico } from "@/lib/chart-format";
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
  dados: PontoEvolucaoDashboard[];
  formato?: FormatoDoGrafico;
  rotuloMetrica?: string;
  temComparacao?: boolean;
}) {
  const [pontoSelecionado, setPontoSelecionado] = useState<string | null>(null);
  const [pontoTeclado,setPontoTeclado]=useState<string|null>(null);
  type PontoInterativo = {
    x: number;
    y: number;
    item: PontoEvolucaoDashboard;
    indice: number;
  };
  const selecionar = (p: PontoInterativo | null) => setPontoSelecionado(p?.item.data ?? null);

  const { pontosArray, pontosAnterioresArray, yLabels, zeroY } = useMemo(() => {
    if (!dados.length)
      return { pontosArray: [], pontosAnterioresArray: [], yLabels: [], zeroY: 88 };

    const values = dados.flatMap((item) => temComparacao
      ? [item.total, item.totalAnterior] : [item.total]).filter((v):v is number=>typeof v==="number"&&Number.isFinite(v));
    const {min,max}=values.reduce((limites,v)=>({min:Math.min(limites.min,v),max:Math.max(limites.max,v)}),{min:0,max:0});
    const step = Math.max(1, Math.ceil((max - min) / 4));
    const lower = Math.floor(min / step) * step;
    const upper = Math.max(lower + step * 4, Math.ceil(max / step) * step);
    const toY = (value: number) => 88 - ((value - lower) / (upper - lower)) * 76;
    const labels = [0, 1, 2, 3, 4].map((i) => lower + (upper - lower) * i / 4);

    const pontosArray = dados.map((item, indice) => {
      const x = dados.length === 1 ? 50 : (indice / (dados.length - 1)) * 100;
      const y = item.total===null||!Number.isFinite(item.total)?null:toY(item.total);
      return { x, y, item, indice };
    });

    const pontosAnterioresArray = dados.map((item, indice) => {
      const x = dados.length === 1 ? 50 : (indice / (dados.length - 1)) * 100;
      const totalAnt = item.totalAnterior;
      const y = typeof totalAnt!=="number"||!Number.isFinite(totalAnt)?null:toY(totalAnt);
      return { x, y, total: totalAnt };
    });

    return { pontosArray, pontosAnterioresArray, yLabels: labels, zeroY: toY(0) };
  }, [dados, temComparacao]);

  const temDatasAnteriores=temComparacao&&dados.some(p=>p.dataAnterior!==undefined);
  const interativos=pontosArray.filter((p):p is PontoInterativo=>p.y!==null);
  const pontoTab=interativos.some(p=>p.item.data===pontoTeclado)?pontoTeclado:interativos[0]?.item.data;
  const pontoHover = interativos.find(p => p.item.data === pontoSelecionado) ?? null;
  const smoothCurrentPath = useMemo(
    () => generateLinearPath(pontosArray),
    [pontosArray],
  );

  const smoothPreviousPath = useMemo(
    () => generateLinearPath(pontosAnterioresArray),
    [pontosAnterioresArray],
  );

  const smoothAreaCurrent = useMemo(() => {
    if (pontosArray.length <= 1 || pontosArray.some(p=>p.y===null)) return "";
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
      className="flex min-w-0 flex-col gap-2 sm:gap-3.5"
      aria-label={rotuloMetrica ?? "Evolução diária de vendas"}
    >
      <div className="relative flex h-48 min-w-0 w-full pt-2 sm:h-72">
        {/* Y Axis Labels */}
        <div className="relative w-12 shrink-0 pr-2 sm:w-16 sm:pr-3 text-right text-[length:var(--texto-xs)] font-mono font-semibold text-muted-foreground select-none">
          {yLabels.map((val, index) => (
            <span key={`${val}-${index}`} className="absolute right-2 -translate-y-1/2 sm:right-3 leading-none" style={{ top: `${88 - index * 19}%` }}>
              {formato === "moeda" ? formatarK(val) : val}
            </span>
          ))}
        </div>

        {/* SVG Chart Area */}
        <div className="relative min-w-0 flex-1 overflow-visible">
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
            {interativos.map((p,i) => {
              const isHovered = pontoHover?.indice === p.indice;
              return (
                <g
                  key={p.item.data}
                  className="cursor-pointer focus-visible:outline-none"
                  role="button"
                  data-ponto-evolucao
                  tabIndex={p.item.data===pontoTab?0:-1}
                  aria-label={`${formatarDataVisual(p.item.data)}: ${formatarValorGrafico(p.item.total,formato)}${temComparacao ? `; período anterior${p.item.dataAnterior?" "+formatarDataVisual(p.item.dataAnterior):""}: ${formatarValorGrafico(p.item.totalAnterior,formato)}` : ""}`}
                  onFocus={() => {setPontoTeclado(p.item.data);selecionar(p);}}
                  onBlur={() => selecionar(null)}
                  onClick={event => {event.currentTarget.focus();selecionar(p);}}
                  onKeyDown={(event) => {
                    const destino=event.key==="ArrowRight"?Math.min(i+1,interativos.length-1):event.key==="ArrowLeft"?Math.max(i-1,0):event.key==="Home"?0:event.key==="End"?interativos.length-1:null;
                    if(destino!==null){event.preventDefault();event.currentTarget.ownerSVGElement?.querySelectorAll<SVGGElement>("[data-ponto-evolucao]")[destino]?.focus();return;}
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
                <span>{formatarDataVisual(pontoHover.item.data)}</span>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-[length:var(--texto-xs)] font-medium text-muted-foreground">Atual:</span>
                <span className="font-mono font-extrabold text-primary text-xs">
                  {formatarValorGrafico(pontoHover.item.total,formato)}
                </span>
              </div>

              {temComparacao && (
                <div className="mt-1 flex items-center justify-between gap-3 border-t border-border/40 pt-1 text-[length:var(--texto-xs)]">
                  <span className="text-muted-foreground">Anterior{pontoHover.item.dataAnterior?" "+formatarDataVisual(pontoHover.item.dataAnterior):""}:</span>
                  <span className="font-mono font-semibold text-muted-foreground">
                    {formatarValorGrafico(pontoHover.item.totalAnterior,formato)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {dados.some(p=>p.total===null||temComparacao&&p.totalAnterior===null)&&<p className="text-xs text-muted-foreground">Lacunas indicam dias sem base para calcular a métrica, não valor zero.</p>}
      <ChartDataTable titulo={rotuloMetrica ?? "Evolução de vendas"} colunas={temComparacao ? temDatasAnteriores?["Data atual","Atual","Data anterior","Anterior"]:["Data","Atual","Anterior"] : ["Data","Atual"]} alinharEsquerda={temDatasAnteriores?[0,2]:[0]} totalLinhas={dados.length} obterLinha={i=>{const item=dados[i];return {id:item.data,cells:[formatarDataVisual(item.data),formatarValorGrafico(item.total,formato),...(temDatasAnteriores?[item.dataAnterior?formatarDataVisual(item.dataAnterior):"—"]:[]),...(temComparacao?[formatarValorGrafico(item.totalAnterior,formato)]:[])]};}}/>
      {/* X Axis Ticks */}
      <div className="flex justify-between gap-1 pl-12 pr-1 text-[length:var(--texto-2xs)] sm:pl-16 sm:text-xs num text-muted-foreground">
        {dateTicks.map((tick) => (
          <span key={tick.data}>{formatarDataVisual(tick.data)}</span>
        ))}
      </div>

      {/* Legenda Executiva Estilo Bklit UI */}
      <div className="flex flex-wrap items-center justify-center gap-2 pt-1 sm:gap-6 text-xs text-muted-foreground">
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
  dadosDetalhe,
  empresaId,
  periodo,
  rotuloMetrica = "faturamento",
  detalharItens=false,
}: {
  dados: ProdutoRankeado[];
  dadosDetalhe?:readonly ProdutoRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  rotuloMetrica?: string;
  detalharItens?:boolean;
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
            ? (detalharItens?linkDetalheItensVendas(empresaId,periodo,"produto",item.chave):linkDetalheVendas(empresaId, periodo, "busca", item.produto))
            : undefined;

          const content = (
            <div className="group/prod flex flex-col gap-1.5 p-1 rounded-lg transition-all hover:bg-muted/30">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <div className="flex min-w-0 flex-1 items-center gap-2 pr-2">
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
                    <Badge variant="outline" className="text-[length:var(--texto-xs)] font-mono px-1 py-0 h-4">
                      {formatarNumero(item.quantidade, 2)} {item.un}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                  <span className="font-extrabold text-foreground">
                    {formatarMoeda(item.total)}
                  </span>
                  <span className="text-muted-foreground text-[length:var(--texto-xs)]">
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
            <Link key={item.chave??`${item.id}-${index}`} href={href} prefetch={false} className="block rounded-md focus-visible:outline-2 focus-visible:outline-primary">
              {content}
            </Link>
          ) : (
            <div key={`${item.id}-${index}`}>{content}</div>
          );
        })}
      </div>

      {/* Eixo X com Escala */}
      <div className="flex justify-between border-t border-border/60 pt-2 text-[length:var(--texto-xs)] font-mono font-semibold text-muted-foreground">
        {xTicks.map((val, index) => (
          <span key={`${val}-${index}`}>{formatarK(val)}</span>
        ))}
      </div>
      <ChartDataTable titulo={`Ranking por ${rotuloMetrica}`} colunas={["Produto","Código","Empresa","Valor","Participação","Cobertura de custo"]} alinharEsquerda={[0,1,2]} totalLinhas={(dadosDetalhe??dados).length} obterLinha={i=>{
        const item=(dadosDetalhe??dados)[i];
        const href=empresaId?(detalharItens?linkDetalheItensVendas(empresaId,periodo,"produto",item.chave):linkDetalheVendas(empresaId,periodo,"busca",item.produto)):undefined;
        return {id:item.chave??String(i),cells:[href?<Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">{item.produto}</Link>:item.produto,item.codigo||"—",item.empresaNome||"—",formatarMoeda(item.total),formatarPercentual(item.percentual,1),item.faturamentoComCusto>0?formatarPercentual(item.coberturaCusto,1):"Indisponível"]};
      }}/>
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
