import { MetricValue } from "@/components/analytics/metric-value";

export function ActionMetricCard({
  titulo,
  valor,
  descricao,
  onClick,
  acaoTitulo,
}: {
  titulo: string;
  valor: string;
  descricao?: string;
  onClick?: () => void;
  acaoTitulo?: string;
}) {
  const base = "@container flex min-w-0 flex-col justify-between border-t border-linha pt-3 text-left";
  const conteudo = (
    <>
      <span className="break-words text-[length:var(--texto-xs)] font-medium uppercase tracking-wide text-muted-foreground">
        {titulo}
      </span>
      <MetricValue valor={valor} compacto className="mt-1.5" />
      {descricao ? <span className="mt-2 text-[length:var(--texto-xs)] leading-snug text-muted-foreground">{descricao}</span> : null}
    </>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={acaoTitulo}
        className={base + " cursor-pointer rounded-sm transition-colors hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"}>
        {conteudo}
        {acaoTitulo ? <span className="sr-only">{acaoTitulo}</span> : null}
      </button>
    );
  }

  return <div className={base}>{conteudo}</div>;
}
