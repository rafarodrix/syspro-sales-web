import { cn } from "@/lib/utils";

/**
 * Valor numérico de indicador.
 *
 * Regra do produto: número nunca quebra linha nem é truncado. O tamanho se
 * ajusta ao espaço real da célula via container query (`cqi`) — valores longos
 * como "R$ 758.070,19" encolhem em vez de virar duas linhas.
 */
export function MetricValue({ valor, unidade, destaque = false, compacto = false, className }: {
  valor: string;
  unidade?: string;
  destaque?: boolean;
  compacto?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("num block min-w-0 max-w-full whitespace-nowrap leading-tight font-semibold tracking-tight text-foreground",
      destaque
        ? "text-[length:clamp(1.05rem,13cqi,1.625rem)]"
        : compacto
          ? "text-[length:clamp(1rem,10cqi,1.375rem)]"
          : "text-[length:clamp(0.95rem,11cqi,1.375rem)]",
      className)} title={unidade ? unidade + " " + valor : valor}>
      {unidade ? <span className="mr-1 text-sm font-medium text-muted-foreground">{unidade}</span> : null}{valor}
    </span>
  );
}
