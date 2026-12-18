"use client";

import { METRICAS, rastrearIndicador, type ContextoIndicador, type IndicadorComercialId } from "@/lib/analytics-contract";
import type { ResumoVendas } from "@/lib/vendas";
import type { ReactNode } from "react";
import type { VariacoesPeriodoVendas, VariacaoMetrica } from "@/lib/vendas";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { MetricsStrip, type MetricsStripItem } from "@/components/analytics/metrics-strip";

interface PanoramaPeriodoProps {
  variacoes: VariacoesPeriodoVendas;
  resumo?: ResumoVendas;
  contexto?: ContextoIndicador;
  rotuloPeriodoAnterior?: string;
  compacto?: boolean;
  comparacaoDisponivel?: boolean;
  mostrarClientes?: boolean;
  /** Indicadores pertinentes à tela; ausência preserva consumidores existentes. */
  indicadores?: readonly IndicadorComercialId[];
  /** Indicadores extras exibidos na mesma faixa (ex.: devoluções, descontos). */
  itensExtra?: MetricsStripItem[];
  metricaExtra?: ReactNode;
}

/** Texto curto da variação para a faixa de indicadores. */
function textoVariacao(variacao: VariacaoMetrica): string | null {
  if (variacao.neutro || variacao.semBase) return null;
  return variacao.texto;
}

/**
 * Panorama do período: faixa compacta (mesmo padrão da análise de compras) com a
 * variação das métricas centrais vs. o período anterior equivalente.
 * Cada item explica o cálculo no tooltip.
 */
export function criarItensPanoramaPeriodo({
  variacoes, resumo, contexto, comparacaoDisponivel = true, mostrarClientes = true, indicadores, itensExtra,
}: Pick<PanoramaPeriodoProps, "variacoes" | "resumo" | "contexto" | "comparacaoDisponivel" | "mostrarClientes" | "indicadores" | "itensExtra">): MetricsStripItem[] {
  const semComparativo = !comparacaoDisponivel || !variacoes.temAnterior;

  const itens: MetricsStripItem[] = [
    {
      rotulo: "Faturamento",
      valor: formatarMoeda(variacoes.faturamento.atual),
      detalhe: semComparativo
        ? (comparacaoDisponivel ? "sem vendas no comparativo" : "comparativo indisponível")
        : [textoVariacao(variacoes.faturamento), `antes: ${formatarMoeda(variacoes.faturamento.anterior)}`]
            .filter(Boolean)
            .join(" · "),
      definicao:
        "Valor final de todas as vendas do período, com descontos abatidos e frete/seguro/outros somados.",
    },
    {
      rotulo: "Pedidos / NF",
      valor: formatarNumero(variacoes.notas.atual, 0),
      detalhe: semComparativo
        ? undefined
        : [textoVariacao(variacoes.notas), `antes: ${formatarNumero(variacoes.notas.anterior, 0)}`]
            .filter(Boolean)
            .join(" · "),
      definicao: "Quantidade de notas fiscais emitidas no período — cada documento conta como uma venda.",
    },
    {
      rotulo: "Ticket médio",
      valor: variacoes.notas.atual > 0 ? formatarMoeda(variacoes.ticketMedio.atual) : "—",
      detalhe: semComparativo || variacoes.notas.atual <= 0 || variacoes.notas.anterior <= 0
        ? undefined
        : [textoVariacao(variacoes.ticketMedio), `antes: ${formatarMoeda(variacoes.ticketMedio.anterior)}`]
            .filter(Boolean)
            .join(" · "),
      definicao: "Faturamento do período ÷ número de notas. Mede o valor médio de cada venda.",
    },
    {
      rotulo: "Margem bruta",
      valor:
        variacoes.coberturaCustoAtual > 0
          ? formatarPercentual(variacoes.margemBruta.atual, 1)
          : "—",
      detalhe:
        variacoes.coberturaCustoAtual > 0
          ? `lucro ${formatarMoeda(variacoes.lucroBruto.atual)} · cobertura ${formatarPercentual(variacoes.coberturaCustoAtual, 1)}`
          : "custos de reposição não informados",
      definicao:
        "Lucro bruto dividido pela receita dos itens com custo de reposição válido. Itens sem custo não entram no cálculo.",
    },
  ];

  if (mostrarClientes) {
    itens.push({
      rotulo: "Clientes identificados",
      valor: formatarNumero(variacoes.clientes.atual, 0),
      detalhe: semComparativo
        ? undefined
        : [textoVariacao(variacoes.clientes), `antes: ${formatarNumero(variacoes.clientes.anterior, 0)}`]
            .filter(Boolean)
            .join(" · "),
      definicao:
        "Clientes distintos identificados que compraram no período. Consumidores genéricos de balcão são excluídos para não distorcer a comparação comercial.",
    });
  }

  if (resumo && contexto) {
    const ids: IndicadorComercialId[] = ["faturamento","notas","ticket","margemBruta",...(mostrarClientes ? ["clientesIdentificados" as const] : [])];
    ids.forEach((id, i) => {
      const trace = rastrearIndicador(id, resumo, contexto, false);
      itens[i].rastreabilidade = trace;
      itens[i].definicao = METRICAS[id].definition;
      itens[i].valor = trace.observation.status !== "observed" ? "—" :
        id === "faturamento" || id === "ticket" ? formatarMoeda(trace.observation.value) :
        id === "margemBruta" ? formatarPercentual(trace.observation.value, 1) :
        formatarNumero(trace.observation.value, 0);
      if (trace.observation.status !== "observed") itens[i].detalhe = "Dados insuficientes para calcular.";
    });
  }
  const idsBase: IndicadorComercialId[] = ["faturamento", "notas", "ticket", "margemBruta", ...(mostrarClientes ? ["clientesIdentificados" as const] : [])];
  const selecionados = indicadores
    ? [...new Set(indicadores)].flatMap(id => {
        const indice = idsBase.indexOf(id);
        return indice >= 0 ? [itens[indice]] : [];
      })
    : itens;
  return [...selecionados, ...(itensExtra ?? [])];
}

export function PanoramaPeriodo({ rotuloPeriodoAnterior, compacto = false, metricaExtra, ...props }: PanoramaPeriodoProps) {
  const comparacaoDisponivel = props.comparacaoDisponivel ?? true;
  const semComparativo = !comparacaoDisponivel || !props.variacoes.temAnterior;
  const visiveis = criarItensPanoramaPeriodo(props);

  if (visiveis.length === 0 && !metricaExtra) return null;

  return (
    <div className="min-w-0 space-y-2">
      {semComparativo && comparacaoDisponivel ? (
        <p className="text-xs text-muted-foreground">
          Sem vendas no período comparado{rotuloPeriodoAnterior ? ` (${rotuloPeriodoAnterior})` : ""}.
        </p>
      ) : null}

      {!compacto ? (
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[length:var(--texto-xs)] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Resumo executivo
          </span>
        </div>
      ) : null}

      <MetricsStrip itens={visiveis} />
      {metricaExtra ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metricaExtra}</div> : null}
    </div>
  );
}
