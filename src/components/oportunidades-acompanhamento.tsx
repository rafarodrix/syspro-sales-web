"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ESTADOS_OPORTUNIDADE, permissaoOportunidade, type EstadoOportunidade } from "@/lib/oportunidades-acompanhamento";
import type { Periodo } from "@/lib/periodo";
type Registro={sinal:string;estado:EstadoOportunidade;observacao:string;versao:number;updatedAt:string};
export type EscopoAcompanhamento={empresaId:string;periodo:Periodo;anterior?:Periodo};
const rotulos:Record<EstadoOportunidade,string>={pendente:"Pendente","em-analise":"Em análise","em-tratamento":"Em tratamento",resolvida:"Resolvida"};
function corpo(escopo:EscopoAcompanhamento){return {empresaId:escopo.empresaId,inicial:escopo.periodo.inicial,final:escopo.periodo.final,anteriorInicial:escopo.anterior?.inicial,anteriorFinal:escopo.anterior?.final};}
async function post(body:object,signal?:AbortSignal){
 const res=await fetch("/api/oportunidades",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(body),signal});
 const dados=await res.json();
 if(!res.ok)throw new Error(dados.error||"Acompanhamento indisponível.");
 return dados;
}
export function useAcompanhamento(escopo?:EscopoAcompanhamento){
 const chave=escopo?JSON.stringify(corpo(escopo)):"";
 const [snapshot,setSnapshot]=useState<{chave:string;registros:Registro[];erro:string}>({chave:"",registros:[],erro:""});
 const [revisao,setRevisao]=useState(0);
 useEffect(()=>{
  if(!chave)return;
  const c=new AbortController();
  post({...JSON.parse(chave),operacao:"listar"},c.signal).then(d=>{if(!c.signal.aborted)setSnapshot({chave,registros:d.registros,erro:""});},e=>{if(!c.signal.aborted)setSnapshot({chave,registros:[],erro:e instanceof Error?e.message:"Acompanhamento indisponível."});});
  return ()=>c.abort();
 },[chave,revisao]);
 return {pronto:!!chave&&snapshot.chave===chave&&!snapshot.erro,erro:snapshot.chave===chave?snapshot.erro:"",registros:snapshot.chave===chave?snapshot.registros:[],recarregar:()=>setRevisao(x=>x+1),publicar:(registro:Registro)=>setSnapshot(s=>s.chave===chave?{...s,registros:[...s.registros.filter(r=>r.sinal!==registro.sinal),registro]}:s)};
}
export function EditorAcompanhamento({sinal,escopo,registro,publicar,recarregar}:{sinal:string;escopo:EscopoAcompanhamento;registro?:Registro;publicar:(r:Registro)=>void;recarregar:()=>void}){
 const [estado,setEstado]=useState<EstadoOportunidade>(registro?.estado??"pendente");
 const [observacao,setObservacao]=useState(registro?.observacao??"");
 const [salvando,setSalvando]=useState(false);
 const [erro,setErro]=useState("");
 if(!permissaoOportunidade(sinal))return null;
 return <details className="mt-2"><summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-primary">Acompanhamento: {rotulos[registro?.estado??"pendente"]}</summary>
 <form className="space-y-2" onSubmit={async e=>{e.preventDefault();setSalvando(true);setErro("");try{const d=await post({...corpo(escopo),operacao:"registrar",sinal,estado,observacao,versao:registro?.versao??0});publicar(d.registro);}catch(e){setErro(e instanceof Error?e.message:"Falha ao salvar.");}finally{setSalvando(false);}}}>
 <label className="block text-xs">Situação<select className="mt-1 block min-h-11 w-full rounded-md border border-linha bg-background px-2 text-sm" value={estado} onChange={e=>setEstado(e.target.value as EstadoOportunidade)} disabled={salvando}>{ESTADOS_OPORTUNIDADE.map(s=><option key={s} value={s}>{rotulos[s]}</option>)}</select></label>
 <label className="block text-xs">Observação<textarea className="mt-1 block min-h-20 w-full rounded-md border border-linha bg-background p-2 text-sm" maxLength={1000} value={observacao} onChange={e=>setObservacao(e.target.value)} disabled={salvando}/></label>
 {erro&&<p role="alert" className="text-xs text-destructive">{erro}</p>}
 <div className="flex flex-wrap gap-2"><Button size="sm" type="submit" disabled={salvando}>{salvando?"Salvando...":"Salvar acompanhamento"}</Button>{erro&&<Button size="sm" type="button" variant="outline" onClick={recarregar}>Recarregar</Button>}</div>
 </form></details>;
}
