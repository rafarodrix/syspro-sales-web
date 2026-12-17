"use client";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { carregarFavoritos, salvarFavoritos } from "@/app/actions/workspace";
import { PreferenceQueue } from "@/lib/preference-queue";
import { itensRelatorios } from "@/lib/navigation";
import { temPermissao } from "@/lib/role-permissions";
import { toast } from "sonner";

const fila = new PreferenceQueue();
const Contexto = createContext<{ favoritos:string[]; pronto:boolean; alternar:(id:string)=>void } | null>(null);
const vazio: string[] = [];
const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
export function useReportFavorites() {
  const contexto = useContext(Contexto);
  const hidratado = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  return contexto && hidratado ? contexto : contexto ? { ...contexto, favoritos: vazio, pronto: false } : null;
}

export function ReportFavoritesProvider({userId, role, children}:{userId:string;role:string;children:ReactNode}) {
  const [estado,setEstado] = useState<{favoritos:string[];pronto:boolean}>({favoritos:[],pronto:false});
  const atual = useRef<string[]>([]);
  const permitido = (id:string) => itensRelatorios.some(item=>item.id===id && temPermissao(role,item.permissao));
  useEffect(()=>{
    let ativo=true;
    void fila.executar(userId,async()=>{
      const resposta=await carregarFavoritos(userId);
      if(!resposta.ok) throw Error("Preferências indisponíveis");
      let favoritos=resposta.favoritos;
      if(!resposta.existe){
        try {
          const local=JSON.parse(localStorage.getItem(JSON.stringify(["syspro:report-shortcuts:v1",userId]))??"{}");
          favoritos=[...new Set<string>([...(Array.isArray(local.favoritos)?local.favoritos.filter((x:unknown):x is string=>typeof x==="string"):[]),...itensRelatorios.filter(i=>localStorage.getItem("syspro:favorite-report:"+userId+":"+i.id)==="1").map(i=>i.id)])].slice(0,12);
        } catch { favoritos=[]; }
        favoritos=favoritos.filter(permitido);
        if(!await salvarFavoritos(userId,favoritos)) throw Error("Migração não confirmada");
      }
      if(ativo){
        try {
          const antiga=JSON.stringify(["syspro:report-shortcuts:v1",userId]);
          const nova=JSON.stringify(["syspro:report-recents:v1",userId]);
          const local=JSON.parse(localStorage.getItem(antiga)??"{}");
          if(!localStorage.getItem(nova)&&Array.isArray(local.recentes)) localStorage.setItem(nova,JSON.stringify({recentes:local.recentes.slice(0,6)}));
          localStorage.removeItem(antiga);
          for(const item of itensRelatorios) localStorage.removeItem("syspro:favorite-report:"+userId+":"+item.id);
        } catch { /* mantém a origem se a migração local falhar */ }
      }
      if(ativo){atual.current=favoritos.filter(permitido);setEstado({favoritos:atual.current,pronto:true});}
    }).catch(()=>{if(ativo)toast.error("Não foi possível carregar os favoritos.");});
    return()=>{ativo=false;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[userId,role]);
  function alternar(id:string){
    if(!estado.pronto||!permitido(id))return;
    const anterior=atual.current;
    const proximo=anterior.includes(id)?anterior.filter(x=>x!==id):[id,...anterior].slice(0,12);
    atual.current=proximo;setEstado({favoritos:proximo,pronto:true});
    void fila.executar(userId,async()=>{
      if(!await salvarFavoritos(userId,proximo))throw Error("Falha ao salvar");
    }).catch(()=>{toast.error("Favoritos não sincronizados. Reabra a tela para recuperar a versão salva.");if(atual.current===proximo){setEstado({favoritos:proximo,pronto:false});}});
  }
  return <Contexto.Provider value={{...estado,alternar}}>{children}</Contexto.Provider>;
}
