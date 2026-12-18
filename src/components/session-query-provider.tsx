"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type Sessao = { escopo: string; client: QueryClient };
type Contexto = { sessao: Sessao | null; ativar: (escopo: string) => void };
const SessaoContext = createContext<Contexto | null>(null);
function criarSessao(escopo: string): Sessao {
  return { escopo, client: new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }) };
}
function descartar(sessao: Sessao | null) {
  if (!sessao) return;
  void sessao.client.cancelQueries();
  sessao.client.clear();
}

/** O layout raiz mantém um único QueryClient em memória durante a navegação. */
export function SessionQueryProvider({ escopoInicial, children }: { escopoInicial: string | null; children: ReactNode }) {
  const [sessao, setSessao] = useState<Sessao | null>(() => escopoInicial ? criarSessao(escopoInicial) : null);
  const anterior = useRef(sessao);
  const ativar = useCallback((escopo: string) => {
    setSessao(atual => atual?.escopo === escopo ? atual : criarSessao(escopo));
  }, []);
  useEffect(() => {
    if (anterior.current !== sessao) {
      descartar(anterior.current);
      anterior.current = sessao;
    }
    const revogar = (event: StorageEvent) => {
      if (!["syspro:session-revoked","syspro:session-changed"].includes(event.key ?? "") || !event.newValue) return;
      descartar(sessao);
      window.location.replace(event.key === "syspro:session-revoked" ? "/login" : "/");
    };
    window.addEventListener("storage", revogar);
    return () => window.removeEventListener("storage", revogar);
  }, [sessao]);
  const contexto = useMemo(() => ({sessao,ativar}),[sessao,ativar]);
  return <SessaoContext.Provider value={contexto}>
    {sessao ? <QueryClientProvider client={sessao.client}>{children}</QueryClientProvider> : children}
  </SessaoContext.Provider>;
}

/** Nunca renderiza filhos com cache de sessão/revisão de autorização anterior. */
export function SessionQueryBoundary({ escopo, children }: { escopo: string; children: ReactNode }) {
  const contexto = useContext(SessaoContext);
  const ativar = contexto?.ativar;
  // Uma fronteira antiga ainda montada não pode reinstalar seu escopo quando a nova assumir.
  useLayoutEffect(() => { ativar?.(escopo); }, [ativar,escopo]);
  if (!contexto) throw new Error("SessionQueryProvider não encontrado.");
  if (contexto.sessao?.escopo !== escopo) return <p role="status" className="p-5 text-sm text-muted-foreground">Atualizando sessão de consulta…</p>;
  return children;
}
