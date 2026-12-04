import { registrarEvento } from "@/lib/observability";

type Fila = { ativos: number; espera: Array<() => void> };
const filas = new Map<string, Fila>();
const LIMITE = 2;
const MAX_ESPERA = 32;

export async function executarConsultaSyspro<T>(baseUrl: string, tarefa: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const inicio = performance.now();
  signal?.throwIfAborted();
  const chave = new URL(baseUrl).origin;
  const fila = filas.get(chave) ?? { ativos: 0, espera: [] };
  filas.set(chave, fila);
  if (fila.ativos < LIMITE) {
    fila.ativos++;
  } else {
    if (fila.espera.length >= MAX_ESPERA) {
      registrarEvento("syspro_queue_full", { ativos: fila.ativos, espera: fila.espera.length });
      throw new Error("Fila de consultas Syspro ocupada.");
    }
    await new Promise<void>((resolve, reject) => {
      const cancelar = () => {
        const i = fila.espera.indexOf(iniciar);
        if (i >= 0) fila.espera.splice(i, 1);
        reject(signal?.reason);
      };
      const iniciar = () => {
        signal?.removeEventListener("abort", cancelar);
        resolve();
      };
      fila.espera.push(iniciar);
      signal?.addEventListener("abort", cancelar, { once: true });
    });
  }
  try {
    registrarEvento("syspro_queue_acquired", { waitMs: Math.round(performance.now() - inicio), ativos: fila.ativos, espera: fila.espera.length });
    signal?.throwIfAborted();
    return await tarefa();
  } finally {
    const proximo = fila.espera.shift();
    if (proximo) proximo();
    else fila.ativos--;
    if (!fila.ativos && !fila.espera.length) filas.delete(chave);
  }
}
