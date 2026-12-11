import { registrarEvento } from "@/lib/observability";

export class FilaSysproOcupada extends Error {
  constructor() {
    super("Fila de consultas Syspro ocupada. Tente novamente em instantes.");
    this.name = "FilaSysproOcupada";
  }
}

export const LIMITE_GLOBAL_SYSPRO = 6;
const LIMITE_ORIGEM = 2;
const MAX_ESPERA_ORIGEM = 32;
const MAX_ESPERA_GLOBAL = 64;
let ativos = 0;
const ativosPorOrigem = new Map<string, number>();
type Pedido = { origem: string; iniciar: () => void };
const fila: Pedido[] = [];

function ocupar(origem: string) {
  ativos++;
  ativosPorOrigem.set(origem, (ativosPorOrigem.get(origem) ?? 0) + 1);
}

function despachar() {
  while (ativos < LIMITE_GLOBAL_SYSPRO) {
    const indice = fila.findIndex(p => (ativosPorOrigem.get(p.origem) ?? 0) < LIMITE_ORIGEM);
    if (indice < 0) break;
    const [pedido] = fila.splice(indice, 1);
    ocupar(pedido.origem);
    pedido.iniciar();
  }
}

export async function executarConsultaSyspro<T>(baseUrl: string, tarefa: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const inicio = performance.now();
  signal?.throwIfAborted();
  const origem = new URL(baseUrl).origin;
  if (ativos < LIMITE_GLOBAL_SYSPRO && (ativosPorOrigem.get(origem) ?? 0) < LIMITE_ORIGEM) {
    ocupar(origem);
  } else {
    if (fila.length >= MAX_ESPERA_GLOBAL || fila.filter(p => p.origem === origem).length >= MAX_ESPERA_ORIGEM) {
      registrarEvento("syspro_queue_full", { ativos, espera: fila.length });
      throw new FilaSysproOcupada();
    }
    await new Promise<void>((resolve, reject) => {
      const cancelar = () => {
        const i = fila.indexOf(pedido);
        if (i < 0) return;
        fila.splice(i, 1);
        signal?.removeEventListener("abort", cancelar);
        registrarEvento("syspro_queue_cancelled", { waitMs: Math.round(performance.now() - inicio), ativos, espera: fila.length });
        reject(signal?.reason);
        despachar();
      };
      const pedido: Pedido = { origem, iniciar: () => {
        signal?.removeEventListener("abort", cancelar);
        resolve();
      } };
      fila.push(pedido);
      signal?.addEventListener("abort", cancelar, { once: true });
      if (signal?.aborted) cancelar();
    });
  }
  try {
    registrarEvento("syspro_queue_acquired", { waitMs: Math.round(performance.now() - inicio), ativos, ativosOrigem: ativosPorOrigem.get(origem) ?? 0, espera: fila.length });
    signal?.throwIfAborted();
    return await tarefa();
  } finally {
    ativos--;
    const restantes = (ativosPorOrigem.get(origem) ?? 1) - 1;
    if (restantes) ativosPorOrigem.set(origem, restantes);
    else ativosPorOrigem.delete(origem);
    despachar();
  }
}
