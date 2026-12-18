"use client";

import { createPortal } from "react-dom";
import { MetricsStrip, type MetricsStripItem } from "@/components/analytics/metrics-strip";
import { useReportContext } from "./report-context";

/** Cada visão ativa é responsável por sua única faixa (até quatro indicadores).
 * O portal preserva o estado local da visão, sem efeitos de sincronização.
 * Consumidores autônomos mantêm a faixa junto ao próprio conteúdo.
 */
export function ReportIndicators({ itens = [], incluirPeriodo = false }: {
  itens?: readonly MetricsStripItem[];
  incluirPeriodo?: boolean;
}) {
  const contexto = useReportContext();
  const visiveis = [...(incluirPeriodo ? contexto?.indicadoresPeriodo ?? [] : []), ...itens];
  if (!visiveis.length) return null;
  const faixa = <MetricsStrip layout="relatorio" itens={visiveis} />;
  if (!contexto || !("indicadoresSlot" in contexto)) return faixa;
  return contexto.indicadoresSlot ? createPortal(faixa, contexto.indicadoresSlot) : null;
}
