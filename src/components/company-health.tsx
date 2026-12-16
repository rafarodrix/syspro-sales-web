"use client";
import { useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";

const INTERVALO = 30_000;
const RECUO = 60_000;
type Estado = { id: string; status: "nao-verificado" | "indisponivel" | "credencial" | "configuracao" };
type Props = { userId: string; empresas: readonly {id:string; razaoSocial:string}[]; selecionada?: string };
type Resposta = { estados: Estado[]; limitado: boolean };

export function CompanyHealth(props: Props) {
  return <CompanyHealthSession key={props.userId} {...props}/>;
}

function CompanyHealthSession(props: Props) {
  const [client] = useState(() => new QueryClient());
  return <QueryClientProvider client={client}><CompanyHealthStatus {...props}/></QueryClientProvider>;
}

function CompanyHealthStatus({ userId, empresas, selecionada }: Props) {
  const consulta = useQuery({
    queryKey: ["empresas-status", userId, empresas.map(e=>e.id).sort()],
    enabled: empresas.length > 0,
    queryFn: async ({signal}): Promise<Resposta> => {
      const r = await fetch("/api/empresas/status", { cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
      if (r.status === 429) return { estados: [], limitado: true };
      if (r.status === 401 || r.status === 403) return { estados: [], limitado: false };
      if (!r.ok) throw new Error("Status indisponível");
      const dados = await r.json() as { estados: Estado[] };
      if (!Array.isArray(dados.estados)) throw new Error("Resposta inválida");
      return { estados: dados.estados, limitado: false };
    },
    staleTime: q => q.state.data?.limitado ? RECUO : INTERVALO,
    refetchInterval: q => q.state.data?.limitado ? RECUO : INTERVALO,
    refetchIntervalInBackground: false,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    gcTime: 60_000,
  });
  const estados = consulta.isError ? [] : consulta.data?.estados ?? [];
  const ids = selecionada === "todas" ? empresas.map(e => e.id) : (selecionada || empresas[0]?.id || "").split(",");
  const problemas = estados.filter(e => ids.includes(e.id) && e.status !== "nao-verificado" && empresas.some(emp => emp.id === e.id));
  if (!problemas.length) return null;
  return <div role="status" className="no-print shrink-0 border-b border-linha bg-muted px-3 py-2 text-xs">
    {problemas.map(e => <p key={e.id}>{empresas.find(emp => emp.id === e.id)?.razaoSocial}: {e.status === "indisponivel" ? "SysproServer temporariamente indisponível; dados anteriores podem estar desatualizados." : e.status === "credencial" ? "Credencial requer revisão administrativa." : "Configuração da conexão inválida."}</p>)}
  </div>;
}
