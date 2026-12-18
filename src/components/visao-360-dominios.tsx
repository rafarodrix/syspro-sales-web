"use client";
import dynamic from "next/dynamic";
import { oportunidadesEstoque, type SinalOperacional } from "@/lib/oportunidades-gerenciais";
import type { Dominio360Snapshot } from "@/lib/visao-360-export";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { reportQueryKeys, reportQueryPolicy } from "@/lib/query-key";
import { aguardarConsulta, invalidarConsulta } from "@/lib/consulta-compartilhada";
import Link from "next/link";
import { MetricsStrip, type MetricsStripItem } from "@/components/analytics/metrics-strip";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { resumoCompras360, resumoEntregas360, link360 } from "@/lib/visao-360";
import type { RelatorioCompras } from "@/lib/relatorio-compras";
import type { PedidoSyspro } from "@/lib/pedidos";
import { faixasAging, type ResumoTitulos, type TituloNormalizado } from "@/lib/titulos";
const Distribuicao360 = dynamic(()=>import("@/components/analytics/visao-360-charts").then(m=>m.Distribuicao360),{ssr:false,loading:()=> <Skeleton className="h-40"/>});
import { cobertura360, type Barra360 } from "@/lib/visao-360-analytics";
import { exportarParaCSV } from "@/lib/exportar-csv";
type Periodo = { inicial:string;final:string };
export type Acessos360 = {compras:boolean;entregas:boolean;financeiro:boolean;relatorios:boolean};
type Resultado = {estado:"loading"|"error"|"ok"; itens?:MetricsStripItem[]; nota?:string; alertas?:SinalOperacional[]; distribuicao?:{titulo:string;dados:Barra360[];formato:"numero"|"moeda"}};
type Dominio = {id:string;titulo:string;href:string;consulta:(signal:AbortSignal)=>Promise<Resultado>};
async function post<T>(rota:string, body:object, signal:AbortSignal):Promise<T> {
  const res=await fetch(rota,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal});
  if(!res.ok)throw new Error("Consulta indisponível");
  return await res.json() as T;
}
const n=(v:number)=>formatarNumero(v,0);
function Painel({dominio,resultado,repetir}:{dominio:Dominio;resultado:Resultado;repetir:()=>void}) {
 const [mostrarGrafico,setMostrarGrafico]=useState(false);
 return <section className="min-w-0 space-y-2 border-t border-linha pt-3" aria-busy={resultado.estado==="loading"}>
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="titulo-secao">{dominio.titulo}</h3><Link href={dominio.href} prefetch={false} className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">Ver relatório</Link></div>
  {resultado.estado==="loading"?<><span role="status" className="sr-only">Consultando {dominio.titulo}</span><Skeleton className="h-20"/></>:resultado.estado==="error"?<div role="status" className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">Dados indisponíveis nesta consulta.<Button variant="outline" size="sm" onClick={repetir}>Tentar novamente</Button></div>:<><MetricsStrip itens={resultado.itens??[]}/><p className="text-xs text-muted-foreground">{resultado.nota}</p>{resultado.distribuicao&&<><Button size="sm" variant="ghost" aria-expanded={mostrarGrafico} onClick={()=>setMostrarGrafico(v=>!v)}>{mostrarGrafico?"Ocultar distribuição":"Ver distribuição"}</Button>{mostrarGrafico&&<Distribuicao360 {...resultado.distribuicao}/>}</>}</>}
 </section>
}
export function Visao360Dominios({empresaId,periodo,acessos,alvoDias,onSnapshot,somenteSinais=false}:{empresaId:string;periodo:Periodo;acessos:Acessos360;alvoDias:number;onSnapshot:(snapshot:Dominio360Snapshot[])=>void;somenteSinais?:boolean}) {
 const [resultados,setResultados]=useState<Record<string,Resultado>>({});
 const [tentativas,setTentativas]=useState<Record<string,number>>({});
 const individual=Boolean(empresaId)&&empresaId!=="todas"&&!empresaId.includes(",");
 const corpo={empresaId,dtInicial:periodo.inicial,dtFinal:periodo.final};
 const dominios:Dominio[]=[];
 if(acessos.compras)dominios.push({id:"compras",titulo:"Estoque e compras",href:link360("/relatorios/compras",empresaId,periodo),consulta:async signal=>{
  const rel=await post<RelatorioCompras>("/api/relatorios/compras",corpo,signal);
  if(!Array.isArray(rel.itens))throw new Error("Resposta inválida");
  const r=resumoCompras360(rel,alvoDias);
  return {estado:"ok",distribuicao:{titulo:"Classificação de cobertura",dados:cobertura360(rel.itens,alvoDias),formato:"numero"},nota:`Produtos movimentados no recorte; saldo consultado conforme análise de compras. ${r.avaliados} de ${r.produtos} com base de estoque; ${r.valorizados} com custo de reposição. Estimativa pelo custo médio do período; não representa o estoque total.`,itens:[
   {rotulo:"Estoque a custo de reposição",valor:r.capital===null?"—":formatarMoeda(r.capital)},
   {rotulo:"Rupturas",valor:r.avaliados?n(r.rupturas):"—",attention:r.rupturas>0},
   {rotulo:"Reposição prioritária",valor:r.avaliados?n(r.rupturas+r.criticos+r.abaixo):"—",detalhe:`Alvo de ${alvoDias} dias`},
   {rotulo:"Produtos em excesso",valor:r.avaliados?n(r.excesso):"—"},
   {rotulo:"Sem base de estoque",valor:n(r.semBase)}
  ],alertas:oportunidadesEstoque(rel.itens,alvoDias)};
 }});
 if(acessos.entregas)dominios.push({id:"entregas",titulo:"Pedidos e entregas",href:link360("/relatorios/entregas",empresaId,periodo),consulta:async signal=>{
  const dados=await post<{pedidos:PedidoSyspro[]}>("/api/pedidos",corpo,signal);
  if(!Array.isArray(dados.pedidos))throw new Error("Resposta inválida");
  const r=resumoEntregas360(dados.pedidos);
  return {estado:"ok",nota:"DAV de venda com entrega, no período de venda. Situação observada no momento da consulta.",itens:[
   {rotulo:"Entregas em aberto",valor:n(r.entregasEmAberto)},
   {rotulo:"Em rota",valor:n(r.emRota)},
   {rotulo:"Em atraso",valor:n(r.atrasados),attention:r.atrasados>0},
   {rotulo:"Entregues",valor:n(r.entregues)}
  ],alertas:r.atrasados>0?[{id:"entregas-atrasadas",titulo:`${r.atrasados} entregas em atraso`,detalhe:"Entregas do recorte consultado.",nivel:"atencao",natureza:"risco",prioridade:"alta",acao:"Revisar entregas pendentes e informar clientes."}]:[]};
 }});
 if(acessos.financeiro)for(const categoria of ["receber","pagar"] as const)dominios.push({id:categoria,titulo:categoria==="receber"?"Contas a receber":"Contas a pagar",href:link360("/financeiro/"+categoria,empresaId,periodo),consulta:async signal=>{
  const dados=await post<{resumo:ResumoTitulos;itens:TituloNormalizado[];empresaId:string;avisoEmpresa?:boolean}>("/api/financeiro/titulos",{...corpo,categoria,modo:"aberto"},signal);
  if(dados.empresaId!==empresaId||!dados.resumo||!Array.isArray(dados.itens)||dados.avisoEmpresa)throw new Error("Escopo financeiro não confirmado");
  const r=dados.resumo;
  const aging=faixasAging(dados.itens);
  if(![r.emAberto,r.vencido,r.aVencer,...aging.map(f=>f.valor)].every(Number.isFinite) || Math.abs(aging.reduce((s,f)=>s+f.valor,0)-r.emAberto)>0.01 || Math.abs(r.vencido+r.aVencer-r.emAberto)>0.01)throw new Error("Saldo financeiro não reconciliado");
  return {estado:"ok",distribuicao:{titulo:"Aging do saldo em aberto",dados:aging.map(f=>({rotulo:f.rotulo,valor:f.valor})),formato:"moeda"},nota:"Títulos retornados na janela consultada, situação atual. Não é saldo total da carteira nem fluxo de caixa.",itens:[
   {rotulo:"Em aberto",valor:formatarMoeda(r.emAberto)},
   {rotulo:"Vencido",valor:formatarMoeda(r.vencido),attention:r.vencido>0},
   {rotulo:"A vencer / sem vencimento",valor:formatarMoeda(r.aVencer)}
  ],alertas:r.vencido>0?[{id:categoria+"-vencidos",titulo:categoria==="receber"?"Recebíveis vencidos":"Obrigações vencidas",detalhe:"Somente títulos em aberto retornados no recorte.",nivel:"atencao",natureza:"risco",prioridade:"alta",impacto:r.vencido,tipoImpacto:"vencido",acao:categoria==="receber"?"Priorizar cobrança dos títulos vencidos.":"Revisar pagamentos e negociar vencimentos."}]:[]};
 }});
 const snapshot:Dominio360Snapshot[]=dominios.map(d=>{
  const r=resultados[d.id];
  const estado=individual?(r?.estado??"loading"):"not-applicable";
  return {id:d.id,titulo:d.titulo,estado,linhas:estado==="ok"?[...(r?.itens??[]).map(i=>[d.titulo,i.rotulo,i.valor,[i.detalhe,r?.nota].filter(Boolean).join(" · ")] as Dominio360Snapshot["linhas"][number]),...(r?.distribuicao?.dados??[]).map(i=>[d.titulo,r?.distribuicao?.titulo+" — "+i.rotulo,r?.distribuicao?.formato==="moeda"?formatarMoeda(i.valor):n(i.valor),r?.nota??""] as Dominio360Snapshot["linhas"][number])]:[],alertas:estado==="ok"?(r?.alertas??[]).map(alerta=>({...alerta,href:d.href,dominio:d.titulo})):[]};
 });
 const snapshotJson=JSON.stringify(snapshot);
 useEffect(()=>{onSnapshot(JSON.parse(snapshotJson) as Dominio360Snapshot[])},[snapshotJson,onSnapshot]);
 // Keyed parent remounts for every applied query, including same-period refresh.
 // Each domain owns its request lifecycle so retry never repeats healthy domains.
 if(!dominios.length)return null;
 if(!individual)return somenteSinais?null:<p className="text-xs text-muted-foreground">Selecione uma empresa individual para consultar estoque, entregas e títulos financeiros.</p>;
 const consultas=dominios.map(d=><ConsultaDominio key={d.id+":"+(tentativas[d.id]??0)} dominio={d} cacheKey={reportQueryKeys.visao360(empresaId,periodo,d.id,alvoDias)} repetirConsulta={(tentativas[d.id]??0)>0} somenteSinais={somenteSinais} onResultado={r=>setResultados(prev=>({...prev,[d.id]:r}))} resultado={resultados[d.id]} repetir={()=>{setResultados(prev=>({...prev,[d.id]:{estado:"loading"}}));setTentativas(prev=>({...prev,[d.id]:(prev[d.id]??0)+1}));}}/>);
 if(somenteSinais)return <div className="flex flex-wrap gap-2">{consultas}</div>;
 return <section aria-label="Visão integrada" className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="titulo-secao">Visão integrada da empresa</h2><Button size="sm" variant="outline" disabled={dominios.some(d=>!resultados[d.id]||resultados[d.id].estado==="loading")} onClick={()=>exportarParaCSV("visao-360-dominios",["Empresa","Início","Fim","Domínio","Estado","Indicador","Valor exibido","Escopo"],dominios.flatMap(d=>{const r=resultados[d.id];return r?.estado==="ok"?(r.itens??[]).map(i=>[empresaId,periodo.inicial,periodo.final,d.titulo,"Disponível",i.rotulo,i.valor,r.nota]):[[empresaId,periodo.inicial,periodo.final,d.titulo,"Indisponível","","","Consulta sem resultado"]]}))}>Exportar domínios (CSV)</Button></div>
  <div className="grid min-w-0 gap-4 xl:grid-cols-2">{consultas}</div>
 </section>
}
function ConsultaDominio({dominio,onResultado,resultado,repetir,cacheKey,repetirConsulta,somenteSinais}:{dominio:Dominio;onResultado:(r:Resultado)=>void;resultado?:Resultado;repetir:()=>void;cacheKey:ReturnType<typeof reportQueryKeys.visao360>;repetirConsulta:boolean;somenteSinais:boolean}) {
 // O pai remonta por recorte e tentativa; a chave e a função são imutáveis por montagem.
 const client=useQueryClient();
 const [consulta]=useState(()=>dominio.consulta);
 const [publicar]=useState(()=>onResultado);
 const [chave]=useState(()=>cacheKey);
 const [forcar]=useState(repetirConsulta);
 useEffect(()=>{
  const c=new AbortController();
  async function executar(){
   try {
    if(forcar)await invalidarConsulta(client,chave,c.signal);
    c.signal.throwIfAborted();
    const dados=await aguardarConsulta(client.fetchQuery({queryKey:chave,queryFn:({signal})=>consulta(signal),...reportQueryPolicy()}),c.signal);
    if(!c.signal.aborted)publicar(dados);
   }catch{if(!c.signal.aborted)publicar({estado:"error"});}
  }
  void executar();
  return()=>c.abort();
 },[consulta,publicar,chave,forcar,client]);
 if(somenteSinais)return resultado?.estado==="error"?<Button type="button" variant="outline" size="sm" onClick={repetir}>Repetir {dominio.titulo}</Button>:null;
 return <Painel dominio={dominio} resultado={resultado??{estado:"loading"}} repetir={repetir}/>
}
