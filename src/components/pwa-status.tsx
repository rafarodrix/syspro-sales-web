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
      <DialogDescription>Abra o Reports como aplicativo, sem precisar procurar o endereço.</DialogDescription>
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
