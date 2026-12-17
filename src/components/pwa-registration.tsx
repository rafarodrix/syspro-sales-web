"use client";
import { useEffect } from "react";

export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    let ativo = true;
    let registration: ServiceWorkerRegistration | undefined;
    let verificando = false;
    let registrando = false;
    let ultimaConsulta = 0;
    async function verificar() {
      if (!ativo || !registration || verificando || !navigator.onLine || document.visibilityState !== "visible" || Date.now() - ultimaConsulta < 60_000) return;
      verificando = true;
      ultimaConsulta = Date.now();
      try { await registration.update(); } catch { /* próxima oportunidade de conexão */ }
      finally { verificando = false; }
    }
    async function assegurarRegistro() {
      if (!ativo || !navigator.onLine || document.visibilityState !== "visible" || registrando) return;
      if (registration) { void verificar(); return; }
      registrando = true;
      try {
        const r = await navigator.serviceWorker.register("/sw.js", {scope:"/",updateViaCache:"none"});
        if (!ativo) return;
        registration = r;
        void verificar();
      } catch { /* nova tentativa na próxima oportunidade visível e online */ }
      finally { registrando = false; }
    }
    void assegurarRegistro();
    window.addEventListener("online", assegurarRegistro);
    document.addEventListener("visibilitychange", assegurarRegistro);
    return () => {
      ativo = false;
      window.removeEventListener("online", assegurarRegistro);
      document.removeEventListener("visibilitychange", assegurarRegistro);
    };
  },[]);
  return null;
}
