"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const evento = "syspro:report-preference-change";
const snapshotServidor = () => null;

/** LocalStorage é uma fonte externa; snapshot primitivo estável e seguro para SSR. */
export function useLocalReportPreference(chave: string | null) {
  const [temporaria, setTemporaria] = useState<{ chave: string | null; valor: string } | null>(null);
  const subscribe = useCallback((notificar: () => void) => {
    const storage = (event: StorageEvent) => {
      if (event.key === chave || event.key === null) notificar();
    };
    window.addEventListener("storage", storage);
    window.addEventListener(evento, notificar);
    return () => {
      window.removeEventListener("storage", storage);
      window.removeEventListener(evento, notificar);
    };
  }, [chave]);
  const snapshot = useCallback(() => {
    if (!chave) return null;
    try { return window.localStorage.getItem(chave); }
    catch { return null; }
  }, [chave]);
  const salvo = useSyncExternalStore(subscribe, snapshot, snapshotServidor);
  const valor = temporaria && temporaria.chave === chave ? temporaria.valor : salvo;
  const salvar = useCallback((novo: string) => {
    if (chave) {
      try {
        window.localStorage.setItem(chave, novo);
        setTemporaria(null);
        window.dispatchEvent(new Event(evento));
        return;
      } catch { /* Continua funcionando quando o storage é bloqueado. */ }
    }
    setTemporaria({ chave, valor: novo });
  }, [chave]);
  return [valor, salvar] as const;
}
