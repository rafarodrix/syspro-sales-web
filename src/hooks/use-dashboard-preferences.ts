"use client";
import { useEffect, useState } from "react";
import { lerPreferenciasDashboard, PREFERENCIAS_DASHBOARD_PADRAO, type PreferenciasDashboard } from "@/lib/dashboard-preferences";

export function useDashboardPreferences(usuarioId?:string){
  const chave=usuarioId?"syspro:visao360:v2:"+usuarioId:null;
  const legado=usuarioId?"syspro:visao360:v1:"+usuarioId:null;
  const [estado,setEstado]=useState<{chave:string|null;valor:PreferenciasDashboard}|null>(null);
  useEffect(()=>{
    if(!chave||!legado)return;
    const carregar=()=>{
      try{
        setEstado({chave,valor:lerPreferenciasDashboard(localStorage.getItem(chave),localStorage.getItem(legado))});
      }catch{/* armazenamento indisponível: preservar a configuração em memória */}
    };
    const frame=requestAnimationFrame(carregar);
    const sincronizar=(e:StorageEvent)=>{if(e.key===chave||e.key===legado||e.key===null)carregar();};
    window.addEventListener("storage",sincronizar);
    return()=>{cancelAnimationFrame(frame);window.removeEventListener("storage",sincronizar);};
  },[chave,legado]);
  const valor=estado&&estado.chave===chave?estado.valor:PREFERENCIAS_DASHBOARD_PADRAO;
  function atualizar(patch:Partial<PreferenciasDashboard>){
    let base=valor;
    if(chave&&legado&&estado?.chave!==chave){
      try{base=lerPreferenciasDashboard(localStorage.getItem(chave),localStorage.getItem(legado));}catch{}
    }
    const novo={...base,...patch};
    setEstado({chave,valor:novo});
    if(chave){try{localStorage.setItem(chave,JSON.stringify(novo));}catch{}}
  }
  return [valor,atualizar] as const;
}
