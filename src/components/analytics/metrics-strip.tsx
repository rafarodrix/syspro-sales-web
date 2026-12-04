export interface MetricsStripItem {
  rotulo: string;
  valor: string;
  detalhe?: string;
  /** Explicação do indicador — exibida como tooltip no item. */
  definicao?: string;
  /** Destaca o valor em vermelho (ex.: resultado negativo). */
  attention?: boolean;
}

/**
 * Faixa compacta de indicadores de contexto — padrão único do app
 * (análise de compras, relatórios de vendas e visões analíticas).
 *
 * Grade com separadores de 1px (sem borda por célula): mantém as colunas
 * alinhadas em qualquer quantidade de itens e evita o acúmulo de bordas.
 */
export function MetricsStrip({ itens }: { itens: MetricsStripItem[] }) {
  return (
    <div className="grid gap-px overflow-hidden bg-linha [grid-template-columns:repeat(auto-fit,minmax(min(100%,9.5rem),1fr))]">
      {itens.map((item) => (
        <div
          key={item.rotulo}
          title={item.definicao}
          className={`flex min-w-0 flex-col gap-1 bg-background px-3.5 py-2.5 ${
            item.definicao ? "cursor-help" : ""
          }`}
        >
          <span className="break-words text-[length:var(--texto-2xs)] font-medium uppercase tracking-wide text-muted-foreground">
            {item.rotulo}
          </span>
          {item.definicao ? <span className="sr-only">{item.definicao}</span> : null}
          <span
            className={`num break-words text-[length:var(--texto-xl)] leading-tight font-semibold tracking-tight ${
              item.attention ? "text-negativo" : "text-foreground"
            }`}
          >
            {item.valor}
          </span>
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
