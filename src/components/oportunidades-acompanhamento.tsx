"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ESTADOS_OPORTUNIDADE, permissaoOportunidade, chaveRecorteOportunidade, ROTULOS_ESTADO_OPORTUNIDADE, type RegistroOportunidade, type RegistroOportunidadeAnterior, type EscopoOportunidade, type EstadoOportunidade } from "@/lib/oportunidades-acompanhamento";
import type { RegistroCarteiraConsolidada } from "@/lib/oportunidades-carteira";
export type Registro=RegistroOportunidade;
export type RegistroAnterior=RegistroOportunidadeAnterior;
type Responsavel={id:string;nome:string};
type Evento={id:string;estado:EstadoOportunidade;estadoAnterior:EstadoOportunidade|null;autorNome:string|null;createdAt:string;observacao:string;prazo:string|null;responsavelId:string|null};
export type EscopoAcompanhamento=EscopoOportunidade;
export const rotulos=ROTULOS_ESTADO_OPORTUNIDADE;
const REGISTROS_VAZIOS: Registro[]=[];
const ANTERIORES_VAZIOS: RegistroAnterior[]=[];
const CONSOLIDADOS_VAZIOS: RegistroCarteiraConsolidada[]=[];
function corpo(escopo:EscopoAcompanhamento){return {empresaId:escopo.empresaId,inicial:escopo.periodo.inicial,final:escopo.periodo.final,anteriorInicial:escopo.anterior?.inicial,anteriorFinal:escopo.anterior?.final};}
async function post(body:object,signal?:AbortSignal){
 const res=await fetch("/api/oportunidades",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(body),signal});
 const dados=await res.json();
 if(!res.ok)throw new Error(dados.error||"Acompanhamento indisponível.");
 return dados;
}
export function useAcompanhamento(escopo?:EscopoAcompanhamento, incluirAnteriores=false,revisaoExterna=0){
 const chave=escopo?JSON.stringify(corpo(escopo)):"";
 const [snapshot,setSnapshot]=useState<{chave:string;registros:Registro[];anteriores:RegistroAnterior[];erro:string;revisao:string}>({chave:"",registros:[],anteriores:[],erro:"",revisao:""});
 const [revisao,setRevisao]=useState(0);
 const token=`${revisaoExterna}:${revisao}`;
 useEffect(()=>{
  if(!chave)return;
  const c=new AbortController();
  post({...JSON.parse(chave),operacao:"listar",incluirAnteriores},c.signal).then(d=>{
    if(!c.signal.aborted)setSnapshot({chave,registros:d.registros,anteriores:d.anteriores??[],erro:"",revisao:token});
  },e=>{if(!c.signal.aborted)setSnapshot({chave,registros:[],anteriores:[],erro:e instanceof Error?e.message:"Acompanhamento indisponível.",revisao:token});});
  return ()=>c.abort();
 },[chave,token,incluirAnteriores]);
 function publicar(registro:Registro, origem?:EscopoAcompanhamento){
  if(!escopo)return;
  const atual=chaveRecorteOportunidade(escopo), recorte=chaveRecorteOportunidade(origem??escopo);
  if(origem && origem.empresaId!==escopo.empresaId)return;
  setSnapshot(s=>s.chave!==chave?s:recorte===atual
    ? {...s,registros:[...s.registros.filter(r=>r.sinal!==registro.sinal),registro]}
    : {...s,anteriores:s.anteriores.flatMap(r=>r.recorte===recorte&&r.sinal===registro.sinal?(registro.estado==="resolvida"?[]:[{...r,...registro}]):[r])});
 }
 return {pronto:!!chave&&snapshot.chave===chave&&snapshot.revisao===token&&!snapshot.erro,erro:snapshot.chave===chave&&snapshot.revisao===token?snapshot.erro:"",registros:snapshot.chave===chave?snapshot.registros:REGISTROS_VAZIOS,anteriores:snapshot.chave===chave?snapshot.anteriores:ANTERIORES_VAZIOS,recarregar:()=>setRevisao(x=>x+1),publicar};
}
/** Consulta exclusivamente ações persistidas, nunca executa consultas do ERP por empresa. */
export function useCarteiraConsolidada(empresas:readonly string[],revisaoExterna=0){
 const chave=empresas.length?JSON.stringify([...empresas].sort()):"";
 const [revisao,setRevisao]=useState(0);
 const token=`${revisaoExterna}:${revisao}`;
 const [snapshot,setSnapshot]=useState<{chave:string;token:string;registros:RegistroCarteiraConsolidada[];erro:string}>({chave:"",token:"",registros:[],erro:""});
 useEffect(()=>{
  if(!chave)return;
  const c=new AbortController();
  post({operacao:"listar-consolidado",empresasIds:JSON.parse(chave)},c.signal).then(d=>{
    if(!c.signal.aborted)setSnapshot({chave,token,registros:d.registros,erro:""});
  },e=>{if(!c.signal.aborted)setSnapshot({chave,token,registros:[],erro:e instanceof Error?e.message:"Carteira consolidada indisponível."});});
  return()=>c.abort();
 },[chave,token]);
 const vigente=Boolean(chave)&&snapshot.chave===chave&&snapshot.token===token;
 return {pronto:vigente&&!snapshot.erro,erro:vigente?snapshot.erro:"",registros:snapshot.chave===chave?snapshot.registros:CONSOLIDADOS_VAZIOS,recarregar:()=>setRevisao(r=>r+1)};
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
