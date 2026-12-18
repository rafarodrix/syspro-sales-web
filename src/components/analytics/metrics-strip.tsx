import type { CSSProperties } from "react";
import { MetricTrace } from "@/components/analytics/metric-trace";
import type { RastreabilidadeIndicador } from "@/lib/analytics-contract";
import { MetricValue } from "@/components/analytics/metric-value";

export interface MetricsStripItem {
  rotulo: string;
  valor: string;
  detalhe?: string;
  /** Explicação do indicador — exibida como tooltip no item. */
  definicao?: string;
  rastreabilidade?: RastreabilidadeIndicador;
  /** Destaca o valor em vermelho (ex.: resultado negativo). */
  attention?: boolean;
  tipo?: "texto" | "numero";
}

/**
 * Faixa compacta de indicadores de contexto — padrão único do app
 * (análise de compras, relatórios de vendas e visões analíticas).
 *
 * Hierarquia por espaçamento e tipografia, sem grade de bordas.
 */
export function MetricsStrip({ itens, layout = "padrao" }: { itens: readonly MetricsStripItem[]; layout?: "padrao" | "relatorio" }) {
  const compacto = layout === "relatorio";
  return (
    <div data-metrics-strip={layout} style={compacto ? { "--colunas-indicadores": Math.max(1, itens.length) } as CSSProperties : undefined} className={`grid min-w-0 gap-x-2 gap-y-1 py-1 sm:gap-x-4 sm:gap-y-2 sm:[grid-template-columns:repeat(auto-fit,minmax(min(100%,10.5rem),1fr))] ${compacto ? "grid-cols-1 min-[360px]:grid-cols-2 lg:[grid-template-columns:repeat(var(--colunas-indicadores),minmax(0,1fr))]" : "grid-cols-2"}`}>
      {itens.map((item) => (
        <div
          key={item.rotulo}
          data-metric-label={item.rotulo}
          title={item.definicao}
          className={`@container flex min-w-0 flex-col gap-0.5 py-1 ${
                      item.definicao ? "cursor-help" : ""
                    }`}
        >
          <div className="flex items-center justify-between gap-1">
          <span className="[overflow-wrap:anywhere] text-xs font-medium text-muted-foreground">
            {item.rotulo}
          </span>
          {item.rastreabilidade && <MetricTrace titulo={item.rotulo} dados={item.rastreabilidade} />}
          </div>
          {item.definicao ? <span className="sr-only">{item.definicao}</span> : null}
          <MetricValue valor={item.valor} compacto={compacto} className={[item.attention ? "text-negativo" : "", item.tipo === "texto" ? "whitespace-normal [overflow-wrap:anywhere]" : ""].join(" ")} />
          {item.detalhe ? (
            <span className="break-words text-[length:var(--texto-xs)] leading-snug text-muted-foreground">
              {item.detalhe}
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
