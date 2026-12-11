import { Input } from "@/components/ui/input";
import type { Periodo } from "@/lib/periodo";
import {
  resolverComparacao,
  ROTULOS_MODO_COMPARACAO,
  type ModoComparacao,
} from "@/lib/periodo-comparacao";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { FiltroRelatorio } from "./filtro-relatorio";

export function ComparacaoPeriodo({
  periodo,
  modo,
  personalizado,
  onModo,
  onPersonalizado,
  loading,
}: {
  periodo: Periodo;
  modo: ModoComparacao;
  personalizado: Periodo;
  onModo: (modo: ModoComparacao) => void;
  onPersonalizado: (periodo: Periodo) => void;
  loading: boolean;
}) {
  let descricao: string;
  let invalido = false;
  try {
    const anterior = resolverComparacao(periodo, modo, personalizado);
    descricao = `vs. ${formatarDataInputParaBR(anterior.inicial)} a ${formatarDataInputParaBR(anterior.final)}`;
  } catch (erro) {
    descricao = erro instanceof Error ? erro.message : "Comparação inválida.";
    invalido = true;
  }
  return (
    <fieldset disabled={loading} className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
      <legend className="sr-only">Período de comparação</legend>
      <FiltroRelatorio
        rotulo="Comparar com"
        largura="w-52 max-w-full"
        valor={modo}
        onChange={(valor) => onModo(valor as ModoComparacao)}
        opcoes={(Object.keys(ROTULOS_MODO_COMPARACAO) as ModoComparacao[]).map(
          (valor) => ({
            valor,
            rotulo: ROTULOS_MODO_COMPARACAO[valor],
          }),
        )}
      />
      {modo === "personalizado" ? (
        <>
          <Input
            type="date"
            aria-label="Início da comparação"
            className="w-36 max-w-full tabular-nums"
            value={personalizado.inicial}
            onChange={(e) =>
              onPersonalizado({ ...personalizado, inicial: e.target.value })
            }
          />
          <Input
            type="date"
            aria-label="Fim da comparação"
            className="w-36 max-w-full tabular-nums"
            value={personalizado.final}
            onChange={(e) =>
              onPersonalizado({ ...personalizado, final: e.target.value })
            }
          />
        </>
      ) : null}
      <span
        className={
          invalido
            ? "w-full text-xs text-destructive"
            : "text-xs text-muted-foreground"
        }
        role={invalido ? "alert" : undefined}
        title={descricao}
      >
        {descricao}
      </span>
    </fieldset>
  );
}
