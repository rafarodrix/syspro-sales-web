import { SysproApiError } from "@/lib/syspro-api";
import { normalizarDataIso } from "@/lib/periodo";

export interface JanelaConsulta {
  inicial: string;
  final: string;
}

export function excedeuLimiteRespostaSyspro(error: unknown): boolean {
  let atual: unknown = error;
  for (let profundidade = 0; profundidade < 5 && atual; profundidade += 1) {
    if (atual instanceof SysproApiError
      && atual.status === 502
      && atual.message.includes("excede o limite")) {
      return true;
    }
    atual = (atual as { cause?: unknown }).cause;
  }
  return false;
}

export function dividirJanelaAoMeio(janela: JanelaConsulta): [JanelaConsulta, JanelaConsulta] | null {
  const inicial = normalizarDataIso(janela.inicial);
  const final = normalizarDataIso(janela.final);
  const inicio = Date.parse(`${inicial}T00:00:00Z`);
  const fim = Date.parse(`${final}T00:00:00Z`);
  if (!Number.isFinite(inicio) || !Number.isFinite(fim) || inicio >= fim) return null;

  const umDia = 86_400_000;
  const meio = inicio + Math.floor((fim - inicio) / umDia / 2) * umDia;
  const paraIso = (timestamp: number) => new Date(timestamp).toISOString().slice(0, 10);
  return [
    { inicial, final: paraIso(meio) },
    { inicial: paraIso(meio + umDia), final },
  ];
}

/** Divide respostas grandes em janelas sequenciais para não sobrecarregar o Syspro local. */
export async function consultarSysproAdaptativamente<T>(
  janela: JanelaConsulta,
  consultar: (parte: JanelaConsulta) => Promise<T[]>,
  signal?: AbortSignal,
): Promise<T[]> {
  signal?.throwIfAborted();
  try {
    const dados = await consultar(janela);
    signal?.throwIfAborted();
    return dados;
  } catch (error) {
    signal?.throwIfAborted();
    if (!excedeuLimiteRespostaSyspro(error)) throw error;
    const partes = dividirJanelaAoMeio(janela);
    if (!partes) throw error;

    const resultado: T[] = [];
    for (const parte of partes) {
      // Não usar push(...array): com Kardex de período longo a janela devolve
      // dezenas de milhares de itens e o spread estoura a pilha de chamadas
      // ("Maximum call stack size exceeded") — erro que virava 502 na rota.
      for (const item of await consultarSysproAdaptativamente(parte, consultar, signal)) resultado.push(item);
    }
    return resultado;
  }
}
