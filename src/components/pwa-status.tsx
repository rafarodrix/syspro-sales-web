"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function ConnectionStatus() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return offline ? <p role="status" className="no-print shrink-0 bg-muted px-3 py-2 text-xs text-foreground">Sem conexão. Os dados exibidos podem estar desatualizados. Consulte novamente quando a conexão voltar.</p> : null;
}

export function InstallGuide() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const update = () => setInstalled(media.matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
    const capture = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); };
    const complete = () => { setInstalled(true); setEvent(null); };
    update();
    media.addEventListener("change", update);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", complete);
    return () => {
      media.removeEventListener("change", update);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  if (installed) return null;
  return <Dialog>
    <DialogTrigger asChild><Button variant="outline" className="min-h-11">Instalar aplicativo</Button></DialogTrigger>
    <DialogContent>
      <DialogTitle>Syspro na tela inicial</DialogTitle>
      <DialogDescription>Abra o Syspro ERP como aplicativo, sem precisar procurar o endereço.</DialogDescription>
      {event ? <Button onClick={async () => {
        try { await event.prompt(); await event.userChoice; } finally { setEvent(null); }
      }}>Instalar</Button> : null}
      <div className="space-y-3 text-sm">
        <p><strong>iPhone:</strong> no Safari, abra Compartilhar e escolha Adicionar à Tela de Início.</p>
        <p><strong>Android:</strong> no menu do navegador, escolha Instalar aplicativo ou Adicionar à tela inicial, se disponível.</p>
        <p className="text-muted-foreground">É necessária uma conexão com o servidor para consultar relatórios.</p>
      </div>
    </DialogContent>
  </Dialog>;
}

/** A checagem não consulta o ERP e nunca recarrega a página automaticamente. */
export function BuildUpdateNotice() {
  const atual = process.env.NEXT_PUBLIC_REPORTS_BUILD_ID;
  const [novaVersao, setNovaVersao] = useState<string | null>(null);

  useEffect(() => {
    if (!atual || atual === "development") return;
    let ativo = true;
    let consulta: AbortController | null = null;
    async function verificar() {
      if (document.visibilityState !== "visible" || !navigator.onLine || consulta) return;
      const controller = new AbortController();
      consulta = controller;
      const timeout = window.setTimeout(()=>controller.abort(),10_000);
      try {
        const resposta = await fetch("/api/version", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!resposta.ok) return;
        const dados: { buildId?: unknown } = await resposta.json();
        if (ativo && typeof dados.buildId === "string" && /^[0-9a-f-]{36}$/i.test(dados.buildId)) {
          setNovaVersao(dados.buildId === atual ? null : dados.buildId);
        }
      } catch {
        // Falha de conectividade não significa atualização disponível.
      } finally { window.clearTimeout(timeout); consulta = null; }
    }
    void verificar();
    const timer = window.setInterval(verificar, 300_000);
    window.addEventListener("online", verificar);
    document.addEventListener("visibilitychange", verificar);
    return () => {
      ativo = false;
      consulta?.abort();
      window.clearInterval(timer);
      window.removeEventListener("online", verificar);
      document.removeEventListener("visibilitychange", verificar);
    };
  }, [atual]);

  if (!novaVersao) return null;
  return (
    <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-linha bg-muted px-3 py-2">
      <span role="status" className="text-xs">Nova versão disponível. Atualize após concluir seu trabalho.</span>
      <Button variant="outline" size="sm" onClick={() => {
        if (window.confirm("Atualizar agora? Consultas e alterações ainda não salvas podem ser perdidas.")) window.location.reload();
      }}>Atualizar</Button>
    </div>
  );
}
