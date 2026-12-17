import type { QueryClient, QueryKey } from "@tanstack/react-query";

/** Invalidate only the requested scope and stop if its consumer has been replaced. */
export async function invalidarConsulta(client: QueryClient, queryKey: QueryKey, signal?: AbortSignal) {
  signal?.throwIfAborted();
  await client.cancelQueries({ queryKey, exact: true });
  signal?.throwIfAborted();
  await client.invalidateQueries({ queryKey, exact: true, refetchType: "none" });
  signal?.throwIfAborted();
}

/** Cancela somente a espera do consumidor, preservando a consulta compartilhada. */
export function aguardarConsulta<T>(consulta: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return consulta;
  return new Promise<T>((resolve, reject) => {
    const cancelar = () => reject(signal.reason);
    signal.addEventListener("abort", cancelar, { once: true });
    consulta.then(
      dados => { signal.removeEventListener("abort", cancelar); if (signal.aborted) cancelar(); else resolve(dados); },
      erro => { signal.removeEventListener("abort", cancelar); reject(erro); },
    );
    if (signal.aborted) cancelar();
  });
}
