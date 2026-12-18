"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ChartDataTable } from "@/components/analytics/chart-data-table";
import { linkDetalheItensVendas } from "@/lib/drilldown-vendas";
import { linkDetalheVendas, type PeriodoAnalitico } from "@/lib/analytics-contract";
import type { ItemRankeado } from "@/lib/vendas";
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
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const totalFaturamento = useMemo(
    () => itens.reduce((acc, item) => acc + item.total, 0),
    [itens],
  );

  // Top 5 + Outros
  const fatias = useMemo(() => {
    if (!itens.length || totalFaturamento <= 0 || itens.some(item => item.total < 0)) {
      return [];
    }

    const principais = itens.slice(0, 5);
    const outrosTotal = itens.slice(5).reduce((acc, item) => acc + item.total, 0);

    const dados = [...principais];
    if (outrosTotal > 0) {
      dados.push({
        nome: "Outros",
        total: outrosTotal,
        percentual: (outrosTotal / totalFaturamento) * 100,
      });
    }

    let anguloAcumulado = 0; // Começar no topo (12 horas)
    const fatiasCalc = dados.map((item, index) => {
      const anguloFatia = (item.total / totalFaturamento) * 360;
      const startAngle = anguloAcumulado;
      const endAngle = anguloAcumulado + anguloFatia;
      anguloAcumulado += anguloFatia;

      return {
        ...item,
        startAngle,
        endAngle,
        cor: CORES_PALETA[index % CORES_PALETA.length],
      };
    });

    return fatiasCalc;
  }, [itens, totalFaturamento]);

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
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Os valores não formam uma distribuição percentual válida. Confira os valores individuais.</p>
              <dl className="divide-y divide-linha">{itens.map(item => (
                <div key={item.nome} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><dt className="min-w-0 break-words">{item.nome}</dt><dd className="num font-medium">{formatarMoeda(item.total)}</dd></div>
              ))}</dl>
              <div className="flex flex-wrap justify-between gap-2 border-t border-linha pt-3 text-sm font-medium"><span>Total declarado</span><span className="num">{formatarMoeda(totalFaturamento)}</span></div>
            </div>
          ) : <div className="py-8 text-center text-xs text-muted-foreground">Nenhum pagamento declarado no período.</div>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-2 sm:gap-4 sm:grid-cols-12 sm:items-center">
            {/* Gráfico Donut Interativo (Bklit Style) */}
            <div className="relative flex items-center justify-center sm:col-span-6">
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
                      key={`${fatia.nome}-${index}`}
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
                    : formatarMoeda(totalFaturamento)}
                </span>
                <span className="num text-xs font-medium text-muted-foreground">
                  {activeItem
                    ? formatarPercentual(activeItem.percentual, 1)
                    : "100%"}
                </span>
              </div>
            </div>

            {/* Legenda Lateral Interativa com Links */}
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-6">
              {fatias.map((item, index) => {
                const isHovered = hoveredIndex === index;
                const href =
                  item.nome !== "Outros" && empresaId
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
                  </div>
                );

                return href ? (
                  <Link prefetch={false} key={item.nome} href={href} className="rounded-md focus-visible:outline-2 focus-visible:outline-primary" onFocus={() => setHoveredIndex(index)} onBlur={() => setHoveredIndex(null)}>
                    {content}
                  </Link>
                ) : (
                  <div key={item.nome}>{content}</div>
                );
              })}
            </div>
          </div>
        )}
        {itens.length > 0 && <ChartDataTable titulo={titulo} colunas={["Categoria","Valor (R$)","Participação"]} totalLinhas={itens.length} obterLinha={i=>{const item=itens[i];const href=empresaId&&drilldownParam?(detalharItens?linkDetalheItensVendas(empresaId,periodo,drilldownParam,item.nome):linkDetalheVendas(empresaId,periodo,drilldownParam,item.nome)):undefined;return {id:String(i),cells:[href?<Link href={href} prefetch={false} className="inline-flex min-h-11 items-center text-primary underline">{item.nome}</Link>:item.nome,formatarMoeda(item.total),formatarPercentual(item.percentual,1)]};}}/>}
      </CardContent>
    </Card>
  );
}
