"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatarValorGrafico, tooltipStyle } from "@/lib/chart-format";
import { ChartDataTable } from "./chart-data-table";

export type TomGrafico = "neutro" | "positivo" | "negativo";

/** A cor vem do texto do contêiner (`currentColor`), então segue o tema claro/escuro. */
function classeTom(tom: TomGrafico): string {
  if (tom === "positivo") return "text-positivo";
  if (tom === "negativo") return "text-negativo";
  return "text-muted-foreground";
}

/**
 * Tendência compacta para faixa de indicadores: sem eixos, sem grade, sem
 * legenda. Só a forma importa — o valor exato está escrito ao lado.
 */
export function Sparkline({
  dados,
  tom = "neutro",
  altura = 28,
}: {
  dados: number[];
  tom?: TomGrafico;
  altura?: number;
}) {
  if (dados.length < 2) return null;
  const serie = dados.map((valor, indice) => ({ indice, valor }));

  return (
    <div className={`h-7 w-16 shrink-0 ${classeTom(tom)}`} style={{ height: altura }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={serie} margin={{ top: 2, right: 0, bottom: 0, left: 0 }}>
          <Area
            type="linear"
            dataKey="valor"
            connectNulls={false}
            stroke="currentColor"
            strokeWidth={1.5}
            fill="currentColor"
            fillOpacity={0.1}
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface PontoGrafico {
  rotulo: string;
  valor: number;
}

/**
 * Gráfico de linha para leitura de tendência, com ponto clicável para
 * drill-down (o chamador filtra a tabela/visão pelo rótulo selecionado).
 */
export function GraficoLinha({
  dados,
  rotulo = "Valor",
  formato = "moeda",
  onPontoSelecionado,
  tom = "neutro",
  altura = 240,
}: {
  dados: PontoGrafico[];
  rotulo?: string;
  formato?: "moeda" | "numero";
  onPontoSelecionado?: (ponto: PontoGrafico) => void;
  tom?: TomGrafico;
  altura?: number;
}) {
  if (dados.length === 0) return null;
  const formatar = (valor: number) =>
    formatarValorGrafico(valor, formato);

  return (
    <div className="min-w-0 space-y-2"><div className={`w-full min-w-0 h-[var(--grafico-mobile)] sm:h-[var(--grafico-desktop)] ${classeTom(tom)}`} style={{ "--grafico-mobile": `${Math.min(altura,192)}px`, "--grafico-desktop": `${altura}px` } as React.CSSProperties}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={dados}
          margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          onClick={(estado) => {
            // Recharts v3 não expõe `activePayload` no tipo do evento, mas ele vem no runtime.
            const payload = (estado as unknown as { activePayload?: Array<{ payload: PontoGrafico }> })
              .activePayload;
            const ponto = payload?.[0]?.payload;
            if (ponto) onPontoSelecionado?.(ponto);
          }}
        >
          <CartesianGrid vertical={false} stroke="var(--linha)" strokeDasharray="0" />
          <XAxis
            dataKey="rotulo"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            minTickGap={24}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            tickFormatter={(valor: number) => formatar(valor)}
          />
          <Tooltip
            cursor={{ stroke: "var(--linha)" }}
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--muted-foreground)", fontSize: 11 }}
            formatter={(valor) => [formatarValorGrafico(valor, formato), rotulo]}
          />
          <Line
            type="linear"
            dataKey="valor"
            stroke="currentColor"
            strokeWidth={1.75}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
    <ChartDataTable titulo={rotulo} colunas={["Categoria", rotulo]} linhas={dados.map((p,i)=>({id:String(i),cells:[onPontoSelecionado ? <button type="button" className="min-h-11 text-primary underline" onClick={()=>onPontoSelecionado(p)}>{p.rotulo}</button>:p.rotulo,formatar(p.valor)]}))}/></div>
  );
}

/**
 * Ranking em barras horizontais: responde "quem puxou o resultado".
 * Barra positiva fica neutra; negativa fica vermelha (o desvio é que tem cor).
 */
export function GraficoBarras({
  dados,
  rotulo = "Valor",
  formato = "moeda",
  onBarraSelecionada,
  altura = 240,
}: {
  dados: Array<{ rotulo: string; valor: number }>;
  rotulo?: string;
  formato?: "moeda" | "numero";
  onBarraSelecionada?: (indice: number) => void;
  altura?: number;
}) {
  if (dados.length === 0) return null;
  const formatar = (valor: number) =>
    formatarValorGrafico(valor, formato);

  return (
    <div className="min-w-0 space-y-2"><div className="w-full min-w-0" style={{ height: altura }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} layout="vertical" margin={{ top: 4, right: 36, bottom: 0, left: 0 }}>
          <CartesianGrid horizontal={false} stroke="var(--linha)" />
          <XAxis
            type="number"
            domain={[(min:number)=>Math.min(0,min),(max:number)=>Math.max(0,max)]}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10.5, fill: "var(--muted-foreground)" }}
            tickFormatter={(valor: number) => formatar(valor)}
          />
          <YAxis
            type="category"
            dataKey="rotulo"
            width={100}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--foreground)" }}
          />
          <Tooltip
            cursor={{ fill: "var(--muted)", opacity: 0.25 }}
            contentStyle={tooltipStyle}
            labelStyle={{ color: "var(--muted-foreground)", fontSize: 11 }}
            formatter={(valor) => [formatarValorGrafico(valor, formato), rotulo]}
          />
          <Bar
            dataKey="valor"
            radius={[0, 2, 2, 0]}
            barSize={14}
            isAnimationActive={false}
            onClick={(_dado, indice) => onBarraSelecionada?.(indice)}
            className={onBarraSelecionada ? "cursor-pointer" : undefined}
          >
            {dados.map((ponto, indice) => (
              <Cell
                key={`${ponto.rotulo}-${indice}`}
                fill={ponto.valor < 0 ? "var(--negativo)" : "var(--muted-foreground)"}
              />
            ))}
            <LabelList
              dataKey="valor"
              position="right"
              className="num"
              style={{ fontSize: 10.5, fill: "var(--muted-foreground)" }}
              formatter={(valor) => formatarValorGrafico(valor, formato)}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <ChartDataTable titulo={rotulo} colunas={["Categoria", rotulo]} linhas={dados.map((p,i)=>({id:String(i),cells:[onBarraSelecionada ? <button type="button" className="min-h-11 text-primary underline" onClick={()=>onBarraSelecionada(i)}>{p.rotulo}</button>:p.rotulo,formatar(p.valor)]}))}/></div>
  );
}
