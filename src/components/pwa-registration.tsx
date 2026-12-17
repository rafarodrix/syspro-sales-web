"use client";
import { useEffect } from "react";

export function PwaRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !window.isSecureContext || !("serviceWorker" in navigator)) return;
    let ativo = true;
    let registration: ServiceWorkerRegistration | undefined;
    let verificando = false;
    let ultimaConsulta = 0;
    async function verificar() {
      if (!ativo || !registration || verificando || !navigator.onLine || document.visibilityState !== "visible" || Date.now() - ultimaConsulta < 60_000) return;
      verificando = true;
      ultimaConsulta = Date.now();
      try { await registration.update(); } catch { /* próxima oportunidade de conexão */ }
      finally { verificando = false; }
    }
    void navigator.serviceWorker.register("/sw.js", {scope:"/",updateViaCache:"none"}).then(r => {
      if (!ativo) return;
      registration = r;
      void verificar();
    }).catch(()=>{});
    window.addEventListener("online", verificar);
    document.addEventListener("visibilitychange", verificar);
    return () => {
      ativo = false;
      window.removeEventListener("online", verificar);
      document.removeEventListener("visibilitychange", verificar);
    };
  },[]);
  return null;
}
