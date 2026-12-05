"use client";
import * as React from "react";
import { toast } from "sonner";
import { salvarModo } from "@/app/actions/appearance";
import { APARENCIA_PADRAO, validarModo, type Aparencia } from "@/lib/appearance";
const AppearanceContext=React.createContext<Aparencia & {pronta:boolean;setModo:(value:string)=>void}>({...APARENCIA_PADRAO,pronta:false,setModo:()=>{}});
export const useAppearance=()=>React.useContext(AppearanceContext);
export function ThemeProvider({children,inicial,usuarioId}:{children:React.ReactNode;inicial:Aparencia;usuarioId:string|null}){
 const [salvando,setSalvando]=React.useState(false);
 const ocupado=React.useRef(false);
 React.useLayoutEffect(()=>{
  const media=window.matchMedia("(prefers-color-scheme: dark)");
  const aplicar=()=>{
   const escuro=inicial.modo==="dark"||(inicial.modo==="system"&&media.matches);
   const root=document.documentElement;
   root.classList.toggle("dark",escuro);root.classList.toggle("light",!escuro);
   root.style.colorScheme=escuro?"dark":"light";
   const cor=getComputedStyle(document.body).backgroundColor;
   const meta=document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
   meta.forEach(m=>{m.content=cor;});
  };
  aplicar();media.addEventListener("change",aplicar);
  return()=>media.removeEventListener("change",aplicar);
 },[inicial.modo,inicial.base,inicial.paleta]);
 async function alterarModo(value:string){
  if(ocupado.current)return;ocupado.current=true;setSalvando(true);
  try{if(!await salvarModo(validarModo(value),usuarioId))throw Error("Modo não salvo");}
  catch{toast.error("Não foi possível salvar o modo de exibição.");}
  finally{ocupado.current=false;setSalvando(false);}
 }
 return <AppearanceContext.Provider value={{...inicial,pronta:!salvando,setModo:value=>{void alterarModo(value)}}}>{children}</AppearanceContext.Provider>;
}
