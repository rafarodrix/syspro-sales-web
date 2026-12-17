"use client";

import { useEffect, useRef, useState } from "react";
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
  return <div role="status" aria-live="polite" aria-atomic="true" className={offline ? "no-print shrink-0 bg-muted px-3 py-2 text-xs text-foreground" : "sr-only"}>{offline ? "Sem conexão · Dados exibidos podem estar desatualizados." : ""}</div>;
}

export function InstallGuide() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [instalando, setInstalando] = useState(false);
  const emInstalacao = useRef(false);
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
      <DialogTitle>Syspro Reports na tela inicial</DialogTitle>
      <DialogDescription>Abra o Syspro Reports como aplicativo, sem precisar procurar o endereço.</DialogDescription>
      {event ? <Button disabled={instalando} onClick={async () => {
        if (emInstalacao.current) return;
        emInstalacao.current = true;
        setInstalando(true);
        try { await event.prompt(); await event.userChoice; }
        catch { /* instruções manuais permanecem disponíveis */ }
        finally { emInstalacao.current = false; setInstalando(false); setEvent(null); }
      }}>{instalando ? "Instalando…" : "Instalar"}</Button> : null}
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
  const [workerPendente, setWorkerPendente] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let ativo = true;
    let consultando = false;
    async function verificarWorker() {
      if (!ativo || consultando || document.visibilityState !== "visible") return;
      consultando = true;
      try { const r = await navigator.serviceWorker.getRegistration(); if (ativo) setWorkerPendente(Boolean(r?.waiting)); } catch { /* indisponível */ }
      finally { consultando = false; }
    }
    void verificarWorker();
    const timer = window.setInterval(verificarWorker, 30_000);
    navigator.serviceWorker.addEventListener("controllerchange", verificarWorker);
    document.addEventListener("visibilitychange", verificarWorker);
    return () => { ativo = false; window.clearInterval(timer); navigator.serviceWorker.removeEventListener("controllerchange", verificarWorker); document.removeEventListener("visibilitychange", verificarWorker); };
  }, []);

  useEffect(() => {
    if (!atual || atual === "development") return;
    let ativo = true;
    let consulta: AbortController | null = null;
    let ultimaConsulta = 0;
    async function verificar() {
      if (document.visibilityState !== "visible" || !navigator.onLine || consulta || Date.now() - ultimaConsulta < 60_000) return;
      ultimaConsulta = Date.now();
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

  return (
    <div className={novaVersao || workerPendente ? "no-print flex shrink-0 items-center justify-between gap-2 border-b border-linha bg-muted px-3 py-1" : "sr-only"}>
      <span role="status" aria-live="polite" aria-atomic="true" className="text-xs">{novaVersao ? "Nova versão disponível." : workerPendente ? "Atualização do aplicativo em espera. Feche todas as abas para concluir." : ""}</span>
      {novaVersao && <Button variant="outline" size="sm" className="min-h-11 shrink-0 sm:min-h-9" onClick={() => {
        if (window.confirm("Atualizar agora? Consultas e alterações ainda não salvas podem ser perdidas.")) window.location.reload();
      }}>Atualizar</Button>}
    </div>
  );
}

export function AppDiagnostics() {
 const [aberto,setAberto]=useState(false);
 const [info,setInfo]=useState({rede:"Não verificada",modo:"Não verificado",worker:"Não verificado",servidor:"Não verificado",versao:"Não verificada"});
 const [consultando,setConsultando]=useState(false);
 const [mensagem,setMensagem]=useState("");
 const atual=process.env.NEXT_PUBLIC_REPORTS_BUILD_ID ?? "development";
 async function verificar(){
  setConsultando(true);setMensagem("");
  const base={rede:navigator.onLine?"Conectada (indicador local)":"Offline",modo:window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as Navigator & {standalone?:boolean}).standalone)?"Instalado":"Navegador",worker:"serviceWorker" in navigator?(navigator.serviceWorker.controller?"Ativo nesta página":"Sem controle nesta página"):"Não suportado"};
  const c=new AbortController();const timer=window.setTimeout(()=>c.abort(),5000);
  try{
   const r=await fetch("/api/version",{cache:"no-store",signal:c.signal});
   if(!r.ok)throw Error("Servidor indisponível");
   const d=await r.json() as {buildId?:unknown};
   const id=typeof d.buildId==="string"&&(/^[a-f0-9-]{36}$/i.test(d.buildId)||d.buildId==="development")?d.buildId:null;
   setInfo({...base,servidor:"Endpoint de versão acessível",versao:id===null?"Não confirmada":id===atual?"Atualizada":"Nova versão disponível"});
  }catch{setInfo({...base,servidor:"Sem resposta confirmada",versao:"Não verificada"});}
  finally{window.clearTimeout(timer);setConsultando(false);}
 }
 return <Dialog open={aberto} onOpenChange={setAberto}><DialogTrigger asChild><Button variant="outline" className="min-h-11">Sobre o aplicativo</Button></DialogTrigger><DialogContent><DialogTitle>Syspro Reports · Trilink</DialogTitle><DialogDescription>Diagnóstico do aplicativo, sem consultar dados do ERP.</DialogDescription><dl className="grid gap-3 text-sm">{Object.entries({Build:atual,Modo:info.modo,Rede:info.rede,Servidor:info.servidor,"Service Worker":info.worker,Atualização:info.versao}).map(([k,v])=><div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="break-all">{v}</dd></div>)}</dl><Button disabled={consultando} onClick={()=>void verificar()} className="min-h-11">{consultando?"Verificando...":"Verificar conexão e versão"}</Button><Button variant="outline" className="min-h-11" onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify({build:atual,...info},null,2));setMensagem("Diagnóstico copiado.");}catch{setMensagem("Não foi possível copiar o diagnóstico.");}}}>Copiar diagnóstico</Button><p role="status" className="text-xs">{mensagem}</p></DialogContent></Dialog>;
}
