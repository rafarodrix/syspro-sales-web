"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatarValorGrafico, tooltipStyle } from "@/lib/chart-format";
import { rotuloEixo } from "@/lib/chart-scale";
import { ChartDataTable } from "./chart-data-table";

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
            tickFormatter={rotuloEixo}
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
              formatter={(valor) => typeof valor === "number" ? rotuloEixo(valor) : "—"}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <ChartDataTable titulo={rotulo} colunas={["Categoria", rotulo]} totalLinhas={dados.length} obterLinha={i=>{const p=dados[i];return {id:String(i),cells:[onBarraSelecionada ? <button type="button" className="min-h-11 text-primary underline" onClick={()=>onBarraSelecionada(i)}>{p.rotulo}</button>:p.rotulo,formatar(p.valor)]};}}/></div>
  );
}
