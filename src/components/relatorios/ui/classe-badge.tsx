import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ClasseABC = "A" | "B" | "C";

/**
 * Paleta única das classes ABC no app. Curva, clientes e margens usam as
 * mesmas cores para o mesmo conceito — antes cada tela repetia o mapeamento.
 */
const TONS: Record<ClasseABC, string> = {
  A: "border-positivo/30 bg-sucesso-suave text-positivo",
  B: "border-informacao/30 bg-informacao-suave text-informacao",
  C: "border-atencao/40 bg-alerta-suave text-atencao",
};

export function ClasseBadge({
  classe,
  rotuloPrefixo,
  className,
}: {
  classe: ClasseABC | string;
  /** Ex.: "Classe" para renderizar "Classe A" em cabeçalhos e detalhes. */
  rotuloPrefixo?: string;
  className?: string;
}) {
  const chave = (classe || "").toUpperCase() as ClasseABC;
  const tom = TONS[chave] ?? "border-border bg-muted text-muted-foreground";
  return (
    <Badge
      variant="outline"
      title={
        rotuloPrefixo
          ? `${rotuloPrefixo} ${chave}`
          : `Classe ${chave} da curva ABC (A concentra a maior parte do faturamento)`
      }
      className={cn("font-mono font-bold", tom, className)}
    >
      {rotuloPrefixo ? `${rotuloPrefixo} ${chave}` : chave}
    </Badge>
  );
}
