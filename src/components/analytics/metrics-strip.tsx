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
}

/**
 * Faixa compacta de indicadores de contexto — padrão único do app
 * (análise de compras, relatórios de vendas e visões analíticas).
 *
 * Separadores desenhados nas próprias células (borda direita/inferior) em vez
 * de fundo no contêiner: como a última linha quase nunca fecha a grade, o
 * fundo do contêiner aparecia como bloco cinza vazio no fim da faixa.
 */
export function MetricsStrip({ itens }: { itens: MetricsStripItem[] }) {
  return (
    <div className="grid overflow-hidden bg-background [grid-template-columns:repeat(auto-fit,minmax(min(100%,10.5rem),1fr))]">
      {itens.map((item) => (
        <div
          key={item.rotulo}
          title={item.definicao}
          className={`-mr-px -mb-px @container flex min-w-0 flex-col gap-1 border-r border-b border-linha px-3.5 py-2.5 ${
                      item.definicao ? "cursor-help" : ""
                    }`}
        >
          <div className="flex items-center justify-between gap-1">
          <span className="break-words text-[length:var(--texto-2xs)] font-medium uppercase tracking-wide text-muted-foreground">
            {item.rotulo}
          </span>
          {item.rastreabilidade && <MetricTrace titulo={item.rotulo} dados={item.rastreabilidade} />}
          </div>
          {item.definicao ? <span className="sr-only">{item.definicao}</span> : null}
          <MetricValue valor={item.valor} className={item.attention ? "text-negativo" : undefined} />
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
