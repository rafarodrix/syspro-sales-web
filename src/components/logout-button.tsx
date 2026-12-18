"use client";

import { useContext, useRef, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";

export function useLogout() {
  const queryClient = useContext(QueryClientContext);
  const enviando = useRef(false);
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (enviando.current) return;
    enviando.current = true;
    setLoading(true);
    try {
      const { error } = await authClient.signOut();
      if (error) { toast.error("Não foi possível encerrar a sessão."); return; }
      if (queryClient) {
        await queryClient.cancelQueries();
        queryClient.clear();
      }
      try { localStorage.setItem("syspro:session-revoked", crypto.randomUUID()); } catch { /* storage unavailable */ }
      document.cookie = "syspro_empresa_ativa=; path=/; max-age=0; SameSite=Lax";
      window.location.replace("/login");
    } catch {
      toast.error("Não foi possível confirmar o encerramento da sessão.");
    } finally { enviando.current = false; setLoading(false); }
  }

  return { loading, sair: handleLogout };
}

