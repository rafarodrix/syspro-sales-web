"use client";
import { useEffect, useState } from "react";

const INTERVALO = 30_000;
const RECUO = 60_000;
const consultas = new Map<string, { proxima: number; estados: Estado[]; pendente?: Promise<Estado[] | null> }>();

type Estado = { id: string; status: "nao-verificado" | "indisponivel" | "credencial" | "configuracao" };
export function CompanyHealth({ userId, empresas, selecionada }: { userId: string; empresas: readonly {id:string; razaoSocial:string}[]; selecionada?: string }) {
  const [estados, setEstados] = useState<Estado[]>([]);
  useEffect(() => {
    let ativo = true;
    const registro = consultas.get(userId) ?? { proxima: 0, estados: [] };
    consultas.set(userId, registro);
    for (const id of consultas.keys()) if (id !== userId) consultas.delete(id);
    async function verificar() {
      if (!ativo || !navigator.onLine || document.visibilityState !== "visible") return;
      if (registro.pendente) {
        const dados = await registro.pendente;
        if (ativo && consultas.get(userId) === registro && dados) setEstados(dados);
        return;
      }
      if (Date.now() < registro.proxima) {
        if (ativo) setEstados(registro.estados);
        return;
      }
      registro.proxima = Date.now() + INTERVALO;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);
      const pendente = (async () => {
        try {
          const r = await fetch("/api/empresas/status", { cache: "no-store", signal: controller.signal });
          if (r.status === 429) registro.proxima = Date.now() + RECUO;
          if (r.status === 401 || r.status === 403) { registro.estados = []; return []; }
          if (!r.ok) return null;
          const dados = await r.json() as { estados: Estado[] };
          if (consultas.get(userId) !== registro || !Array.isArray(dados.estados)) return null;
          registro.estados = dados.estados;
          return dados.estados;
        } catch { return null; }
        finally { window.clearTimeout(timer); delete registro.pendente; }
      })();
      registro.pendente = pendente;
      const dados = await pendente;
      if (ativo && consultas.get(userId) === registro && dados) setEstados(dados);
    }
    void verificar();
    const timer = window.setInterval(verificar, 30000);
    window.addEventListener("online", verificar);
    document.addEventListener("visibilitychange", verificar);
    return () => { ativo = false; window.clearInterval(timer); window.removeEventListener("online", verificar); document.removeEventListener("visibilitychange", verificar); };
  }, [userId]);
  const ids = selecionada === "todas" ? empresas.map(e => e.id) : (selecionada || empresas[0]?.id || "").split(",");
  const problemas = estados.filter(e => ids.includes(e.id) && e.status !== "nao-verificado" && empresas.some(emp => emp.id === e.id));
  if (!problemas.length) return null;
  return <div role="status" className="no-print shrink-0 border-b border-linha bg-muted px-3 py-2 text-xs">
    {problemas.map(e => <p key={e.id}>{empresas.find(emp => emp.id === e.id)?.razaoSocial}: {e.status === "indisponivel" ? "SysproServer temporariamente indisponível; dados anteriores podem estar desatualizados." : e.status === "credencial" ? "Credencial requer revisão administrativa." : "Configuração da conexão inválida."}</p>)}
  </div>;
}
