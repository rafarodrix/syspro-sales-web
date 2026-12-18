"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { linkDetalheItensVendas } from "@/lib/drilldown-vendas";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import type { ItemRankeado } from "@/lib/vendas";
import { distribuicaoGrafico } from "@/lib/distribuicao-grafico";
import { formatarValorGrafico } from "@/lib/chart-format";
import { formatarMoeda, formatarPercentual } from "@/lib/formatters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const CORES_PALETA = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--muted-foreground)"];

interface PieChartCardProps {
  titulo: string;
  descricao: string;
  itens: ItemRankeado[];
  empresaId?: string;
  periodo?: PeriodoAnalitico;
  drilldownParam?: string;
  detalharItens?:boolean;
}

export function PieChartCard({
  titulo,
  descricao,
  itens,
  empresaId,
  periodo,
  drilldownParam = "formaPagamento",
  detalharItens=false,
}: PieChartCardProps) {
  const [hoveredIndex,setHoveredIndex] = useState<number|null>(null);
  const distribuicao=useMemo(()=>distribuicaoGrafico(itens),[itens]);
  const totalFaturamento=distribuicao.total;
  const fatias=useMemo(()=>{
    let inicio=0;
    const resultado = [];
    for (const [index,item] of distribuicao.fatias.entries()) {
      const startAngle=inicio,endAngle=inicio+item.percentual*3.6;
      resultado.push({...item,startAngle,endAngle,cor:CORES_PALETA[index%CORES_PALETA.length]});
      inicio=endAngle;
    }
    return resultado;
  },[distribuicao]);
  const exibirRosca=fatias.length>2;
  // Função auxiliar para converter polar em cartesiano
  function polarToCartesian(
    centerX: number,
    centerY: number,
    radius: number,
    angleInDegrees: number,
  ) {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: centerX + radius * Math.cos(angleInRadians),
      y: centerY + radius * Math.sin(angleInRadians),
    };
  }

  // Gera path SVG de um arco donut
  function createDonutArc(
    x: number,
    y: number,
    innerRadius: number,
    outerRadius: number,
    startAngle: number,
    endAngle: number,
  ) {
    // Se a fatia for 360 graus inteiros
    if (endAngle - startAngle >= 359.99) {
      endAngle = startAngle + 359.99;
    }

    const startOuter = polarToCartesian(x, y, outerRadius, endAngle);
    const endOuter = polarToCartesian(x, y, outerRadius, startAngle);
    const startInner = polarToCartesian(x, y, innerRadius, startAngle);
    const endInner = polarToCartesian(x, y, innerRadius, endAngle);

    const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

    return [
      "M", startOuter.x, startOuter.y,
      "A", outerRadius, outerRadius, 0, largeArcFlag, 0, endOuter.x, endOuter.y,
      "L", startInner.x, startInner.y,
      "A", innerRadius, innerRadius, 0, largeArcFlag, 1, endInner.x, endInner.y,
      "Z",
    ].join(" ");
  }

  const activeItem =
    hoveredIndex !== null && fatias[hoveredIndex]
      ? fatias[hoveredIndex]
      : null;

  return (
    <Card className="border-0 shadow-none min-w-0 flex flex-col h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold text-foreground">
              {titulo}
            </CardTitle>
          </div>
        </div>
        <CardDescription className="text-xs">{descricao}</CardDescription>
      </CardHeader>

      <CardContent>
        {fatias.length === 0 ? (
          itens.length ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Não há uma composição percentual válida. Valores líquidos e participações com denominador disponível permanecem no detalhe.</p>
              <div className="flex flex-wrap justify-between gap-2 text-sm font-medium"><span>Total líquido declarado</span><span className="num">{formatarValorGrafico(totalFaturamento,"moeda")}</span></div>
            </div>
          ) : <div className="py-8 text-center text-xs text-muted-foreground">Nenhum valor declarado no período.</div>
        ) : (
          <div className={exibirRosca?"grid min-w-0 grid-cols-1 gap-2 sm:gap-4 sm:grid-cols-12 sm:items-center":"min-w-0 space-y-2"}>
            {/* Gráfico Donut Interativo (Bklit Style) */}
            {exibirRosca ? <div className="relative flex items-center justify-center sm:col-span-6">
              <svg
                viewBox="0 0 200 200"
                className="size-32 max-w-full sm:size-44 overflow-visible select-none" aria-hidden="true"
              >
                {fatias.map((fatia, index) => {
                  const isHovered = hoveredIndex === index;
                  const innerR = 52;
                  const outerR = isHovered ? 82 : 76;
                  const path = createDonutArc(
                    100,
                    100,
                    innerR,
                    outerR,
                    fatia.startAngle,
                    fatia.endAngle,
                  );

                  return (
                    <path
                      key={fatia.id}
                      d={path}
                      fill={fatia.cor}
                      className="motion-safe:transition-all motion-safe:duration-300"
                      
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    />
                  );
                })}
              </svg>

              {/* Informação Central no Donut */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center p-2">
                <span className="text-xs font-medium text-muted-foreground truncate max-w-[110px]">
                  {activeItem ? activeItem.nome : "Total declarado"}
                </span>
                <span className="num text-xs sm:text-sm font-semibold text-foreground truncate max-w-[120px]">
                  {activeItem
                    ? formatarMoeda(activeItem.total)
                    : formatarValorGrafico(totalFaturamento,"moeda")}
                </span>
                <span className="num text-xs font-medium text-muted-foreground">
                  {activeItem
                    ? formatarPercentual(activeItem.percentual, 1)
                    : "100%"}
                </span>
              </div>
            </div> : <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs"><span className="text-muted-foreground">Total declarado</span><strong className="num text-foreground">{formatarValorGrafico(totalFaturamento,"moeda")}</strong></div>}

            {/* Legenda Lateral Interativa com Links */}
            <div className={exibirRosca?"flex min-w-0 flex-col gap-1 sm:col-span-6":"flex min-w-0 flex-col gap-1"}>
              {fatias.map((item, index) => {
                const isHovered = hoveredIndex === index;
                const href =
                  !item.agrupada && empresaId
                    ? (detalharItens?linkDetalheItensVendas(empresaId,periodo,drilldownParam,item.nome):linkDetalheVendas(empresaId, periodo, drilldownParam, item.nome))
                    : undefined;

                const content = (
                  <div
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    className={`flex min-h-11 flex-wrap items-center justify-between gap-1 rounded-md px-2 py-1 text-xs ${
                      isHovered
                        ? "bg-muted"
                        : "hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.cor }}
                      />
                      <span
                        className="[overflow-wrap:anywhere] font-medium text-foreground"
                        title={item.nome}
                      >
                        {item.nome}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2 num text-[length:var(--texto-xs)]">
                      <span className="font-semibold text-foreground">
                        {formatarMoeda(item.total)}
                      </span>
                      <span className="text-muted-foreground text-[length:var(--texto-xs)]">
                        {formatarPercentual(item.percentual, 1)}
                      </span>
                    </div>
                    {!exibirRosca&&<div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{width:`${item.percentual}%`,backgroundColor:item.cor}}/></div>}
                  </div>
                );

                return href ? (
                  <Link prefetch={false} key={item.id} href={href} className="rounded-md focus-visible:outline-2 focus-visible:outline-primary" onFocus={() => setHoveredIndex(index)} onBlur={() => setHoveredIndex(null)}>
                    {content}
                  </Link>
                ) : (
                  <div key={item.id}>{content}</div>
                );
              })}
            </div>
          </div>
        )}
        {itens.length > 0 && <ChartDataTable key={distribuicao.valida?"composicao":"liquida"} inicialmenteAberta={!distribuicao.valida} titulo={titulo} colunas={["Categoria","Valor (R$)","Participação no total líquido"]} totalLinhas={itens.length} obterLinha={i=>{const item=itens[i];const href=empresaId&&drilldownParam?(detalharItens?linkDetalheItensVendas(empresaId,periodo,drilldownParam,item.nome):linkDetalheVendas(empresaId,periodo,drilldownParam,item.nome)):undefined;return {id:String(i),cells:[href?<Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">{item.nome}</Link>:item.nome,formatarValorGrafico(item.total,"moeda"),distribuicao.percentual(item.total)===null?"Indisponível":formatarPercentual(distribuicao.percentual(item.total),1)]};}}/>}
      </CardContent>
    </Card>
  );
}
