import { cn } from "@/lib/utils";

export function MetricValue({ valor, unidade, destaque = false, compacto = false, className }: {
  valor: string;
  unidade?: string;
  destaque?: boolean;
  compacto?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("num block min-w-0 max-w-full break-words leading-tight font-semibold tracking-tight text-foreground",
      destaque ? "text-[length:clamp(1.05rem,3.6vw,1.625rem)]" : compacto ? "text-[length:clamp(1rem,1.05vw,1.375rem)]" : "text-[length:var(--texto-xl)]",
      className)} title={unidade ? unidade + " " + valor : valor}>
      {unidade ? <span className="mr-1 text-sm font-medium text-muted-foreground">{unidade}</span> : null}{valor}
    </span>
  );
}
