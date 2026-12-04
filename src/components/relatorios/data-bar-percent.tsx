import { cn } from "@/lib/utils";

/** Significado do percentual — define a cor da barra em todo o app. */
export type TomBarra = "primario" | "positivo" | "atencao" | "negativo" | "neutro";

/** Cor da barra por classe ABC, igual em clientes, curva e margens. */
export function tomPorClasse(classe?: string | null): TomBarra {
  const chave = (classe ?? "").toUpperCase();
  if (chave === "A") return "positivo";
  if (chave === "B") return "primario";
  if (chave === "C") return "atencao";
  return "neutro";
}

const TONS: Record<TomBarra, string> = {
  primario: "bg-primary/15",
  positivo: "bg-positivo/20",
  atencao: "bg-atencao/20",
  negativo: "bg-negativo/20",
  neutro: "bg-muted",
};

/**
 * Valor com barra de participação ao fundo. A cor vem do significado (tom),
 * não de classes soltas em cada aba — antes cada tela passava a sua.
 */
export function DataBarPercent({
  valor,
  percentual,
  tom = "primario",
  classe,
  cor,
  className,
}: {
  valor: string;
  percentual: number;
  tom?: TomBarra;
  /** Se informada, o tom vem da classe ABC (A/positivo, B/primário, C/atenção). */
  classe?: string | null;
  /** Sobrescreve a classe da barra (usar só em casos especiais). */
  cor?: string;
  className?: string;
}) {
  const distribuicaoValida = Number.isFinite(percentual) && percentual >= 0 && percentual <= 100;
  const largura = distribuicaoValida ? percentual : 0;
  const tomFinal = classe ? tomPorClasse(classe) : tom;
  return (
    <div
      className={cn(
        "relative flex items-center justify-end overflow-hidden rounded px-2 py-0.5 num text-xs",
        className,
      )}
      title={percentual ? `${percentual.toFixed(1)}% do total` : undefined}
    >
      {distribuicaoValida && <div aria-hidden="true"
        className={cn("absolute inset-y-0 right-0 rounded-sm motion-safe:transition-all motion-safe:duration-300", cor ?? TONS[tomFinal])}
        style={{ width: `${largura}%` }}
      />}
      <span className="relative z-10 font-medium text-foreground tabular-nums">{valor}</span>
    </div>
  );
}
