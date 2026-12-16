"use client";
import { useEffect, useState } from "react";

type Estado = { id: string; status: "nao-verificado" | "indisponivel" | "credencial" | "configuracao" };
export function CompanyHealth({ userId, empresas, selecionada }: { userId: string; empresas: readonly {id:string; razaoSocial:string}[]; selecionada?: string }) {
  const [estados, setEstados] = useState<Estado[]>([]);
  useEffect(() => {
    let ativo = true;
    let proximaConsulta = 0;
    let controller: AbortController | null = null;
    async function verificar() {
      if (!ativo || controller || Date.now() < proximaConsulta || !navigator.onLine || document.visibilityState !== "visible") return;
      proximaConsulta = Date.now() + 30000;
      const atual = new AbortController();
      controller = atual;
      const timer = window.setTimeout(() => atual.abort(), 8000);
      try {
        const r = await fetch("/api/empresas/status", { cache: "no-store", signal: atual.signal });
        if (r.status === 429) { proximaConsulta = Date.now() + 60000; return; }
        if (!r.ok) return;
        const dados = await r.json() as { estados: Estado[] };
        if (ativo && Array.isArray(dados.estados)) setEstados(dados.estados);
      } catch { /* No status inference from a failed local request. */ }
      finally { window.clearTimeout(timer); controller = null; }
    }
    void verificar();
    const timer = window.setInterval(verificar, 30000);
    window.addEventListener("online", verificar);
    document.addEventListener("visibilitychange", verificar);
    return () => { ativo = false; controller?.abort(); window.clearInterval(timer); window.removeEventListener("online", verificar); document.removeEventListener("visibilitychange", verificar); };
  }, [userId]);
  const ids = selecionada === "todas" ? empresas.map(e => e.id) : (selecionada || empresas[0]?.id || "").split(",");
  const problemas = estados.filter(e => ids.includes(e.id) && e.status !== "nao-verificado" && empresas.some(emp => emp.id === e.id));
  if (!problemas.length) return null;
  return <div role="status" className="no-print shrink-0 border-b border-linha bg-muted px-3 py-2 text-xs">
    {problemas.map(e => <p key={e.id}>{empresas.find(emp => emp.id === e.id)?.razaoSocial}: {e.status === "indisponivel" ? "SysproServer temporariamente indisponível; dados anteriores podem estar desatualizados." : e.status === "credencial" ? "Credencial requer revisão administrativa." : "Configuração da conexão inválida."}</p>)}
  </div>;
}
