"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ESTADOS_OPORTUNIDADE, permissaoOportunidade, type EstadoOportunidade } from "@/lib/oportunidades-acompanhamento";
import type { Periodo } from "@/lib/periodo";
export type Registro={sinal:string;estado:EstadoOportunidade;observacao:string;versao:number;updatedAt:string;createdAt:string;responsavelId:string|null;responsavelNome?:string|null;prazo:string|null;resolvidaEm:string|null};
type Responsavel={id:string;nome:string};
type Evento={id:string;estado:EstadoOportunidade;estadoAnterior:EstadoOportunidade|null;autorNome:string|null;createdAt:string;observacao:string;prazo:string|null;responsavelId:string|null};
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
 const [responsavelId,setResponsavelId]=useState(registro?.responsavelId??"");
 const [prazo,setPrazo]=useState(registro?.prazo??"");
 const [responsaveis,setResponsaveis]=useState<Responsavel[]|null>(null);
 const [eventos,setEventos]=useState<Evento[]|null>(null);
 const [salvando,setSalvando]=useState(false);
 const [erro,setErro]=useState("");
 if(!permissaoOportunidade(sinal))return null;
 return <details className="mt-2" onToggle={async e=>{if(!e.currentTarget.open||responsaveis!==null)return;try{const d=await post({...corpo(escopo),operacao:"responsaveis",sinal});setResponsaveis(d.responsaveis);}catch(e){setErro(e instanceof Error?e.message:"Falha ao carregar responsáveis.");}}}><summary className="min-h-11 cursor-pointer py-2 text-xs font-medium text-primary">Acompanhamento: {rotulos[registro?.estado??"pendente"]}</summary>
 <form className="space-y-2" onSubmit={async e=>{e.preventDefault();setSalvando(true);setErro("");try{const d=await post({...corpo(escopo),operacao:"registrar",sinal,estado,observacao,responsavelId:responsavelId||null,prazo:prazo||null,versao:registro?.versao??0});publicar({...d.registro,responsavelNome:responsaveis?.find(r=>r.id===d.registro.responsavelId)?.nome??(d.registro.responsavelId?"Responsável indisponível":null)});}catch(e){setErro(e instanceof Error?e.message:"Falha ao salvar.");}finally{setSalvando(false);}}}>
 <label className="block text-xs">Situação<select className="mt-1 block min-h-11 w-full rounded-md border border-linha bg-background px-2 text-sm" value={estado} onChange={e=>setEstado(e.target.value as EstadoOportunidade)} disabled={salvando}>{ESTADOS_OPORTUNIDADE.map(s=><option key={s} value={s}>{rotulos[s]}</option>)}</select></label>
 <label className="block text-xs">Responsável<select className="mt-1 block min-h-11 w-full rounded-md border border-linha bg-background px-2 text-sm" value={responsavelId} disabled={salvando||responsaveis===null} onChange={e=>setResponsavelId(e.target.value)}><option value="">Sem responsável</option>{responsavelId&&!responsaveis?.some(r=>r.id===responsavelId)&&<option value={responsavelId}>Responsável não disponível</option>}{responsaveis?.map(r=><option key={r.id} value={r.id}>{r.nome}</option>)}</select></label>
 <label className="block text-xs">Prazo<input type="date" className="mt-1 block min-h-11 w-full rounded-md border border-linha bg-background px-2 text-sm" value={prazo} onChange={e=>setPrazo(e.target.value)} disabled={salvando}/></label>
 <label className="block text-xs">Observação<textarea className="mt-1 block min-h-20 w-full rounded-md border border-linha bg-background p-2 text-sm" maxLength={1000} value={observacao} onChange={e=>setObservacao(e.target.value)} disabled={salvando}/></label>
 {erro&&<p role="alert" className="text-xs text-destructive">{erro}</p>}
 <div className="flex flex-wrap gap-2"><Button size="sm" type="submit" disabled={salvando}>{salvando?"Salvando...":"Salvar acompanhamento"}</Button>{erro&&<Button size="sm" type="button" variant="outline" onClick={recarregar}>Recarregar</Button>}</div>
 </form>
 {registro&&<div className="mt-3"><Button size="sm" variant="outline" type="button" onClick={async()=>{try{const d=await post({...corpo(escopo),operacao:"historico",sinal});setEventos(d.eventos);}catch(e){setErro(e instanceof Error?e.message:"Falha ao carregar histórico.");}}}>Ver histórico (até 100 alterações)</Button>{eventos&&<ul className="mt-2 space-y-2">{eventos.map(e=><li key={e.id} className="border-t border-linha pt-2 text-xs"><p>{e.autorNome??"Autor não identificado"} · {new Date(e.createdAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})}</p><p>{e.estadoAnterior?rotulos[e.estadoAnterior]+" → ":""}{rotulos[e.estado]}</p><p>{e.observacao}</p>{e.prazo&&<p>Prazo: {e.prazo}</p>}</li>)}</ul>}</div>}
 </details>;
}
