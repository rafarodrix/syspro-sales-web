"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { limparCacheSessao } from "@/lib/cache-consulta";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";

export function useLogout() {
  const enviando = useRef(false);
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (enviando.current) return;
    enviando.current = true;
    setLoading(true);
    try {
      const { error } = await authClient.signOut();
      if (error) { toast.error("Não foi possível encerrar a sessão."); return; }
      limparCacheSessao();
      document.cookie = "syspro_empresa_ativa=; path=/; max-age=0; SameSite=Lax";
      window.location.replace("/login");
    } catch {
      toast.error("Não foi possível confirmar o encerramento da sessão.");
    } finally { enviando.current = false; setLoading(false); }
  }

  return { loading, sair: handleLogout };
}

export function LogOutButton({ compacto = false }: { compacto?: boolean }) {
  const { loading, sair: handleLogout } = useLogout();
  if (compacto) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={handleLogout} disabled={loading}
        aria-label="Sair da conta"
        title="Sair da conta"
      >
        <LogOut className="size-4" />
      </Button>
    );
  }

  return (
    <Button variant="outline" size="sm" onClick={handleLogout} disabled={loading}>
      Sair
    </Button>
  );
}
