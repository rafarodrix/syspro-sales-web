"use client";
import dynamic from "next/dynamic";
import { oportunidadesEstoque, type SinalOperacional } from "@/lib/oportunidades-gerenciais";
import type { Dominio360Snapshot } from "@/lib/visao-360-export";
import { Fragment, useEffect, useState, useId } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarComprasApi, buscarPedidosApi, buscarTitulosApi } from "@/lib/relatorios-client";
import Link from "next/link";
import { MetricsStrip, type MetricsStripItem } from "@/components/analytics/metrics-strip";
import { FeedbackState } from "@/components/feedback-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { resumoCompras360, resumoEntregas360, link360 } from "@/lib/visao-360";
import { faixasAging } from "@/lib/titulos";
const Distribuicao360 = dynamic(()=>import("@/components/analytics/visao-360-charts").then(m=>m.Distribuicao360),{ssr:false,loading:()=> <Skeleton className="h-40"/>});
import { cobertura360, type Barra360 } from "@/lib/visao-360-analytics";
type Periodo = { inicial:string;final:string };
export type Acessos360 = {compras:boolean;entregas:boolean;financeiro:boolean;relatorios:boolean};
type Resultado = {estado:"loading"|"error"|"ok"; itens?:MetricsStripItem[]; nota?:string; alertas?:SinalOperacional[]; distribuicao?:{titulo:string;dados:Barra360[];formato:"numero"|"moeda"}};
type Dominio = {id:string;titulo:string;href:string;consulta:(signal:AbortSignal, forcarAtualizacao:boolean, reaproveitarVendas:boolean)=>Promise<Resultado>};
const n=(v:number)=>formatarNumero(v,0);
function Painel({dominio,resultado,repetir,atualizando}:{dominio:Dominio;resultado:Resultado;repetir:()=>void;atualizando:boolean}) {
 const [mostrarGrafico,setMostrarGrafico]=useState(false);
 const distribuicaoId=useId();
 return <section className="min-w-0 space-y-2 border-t border-linha pt-3" aria-busy={atualizando||resultado.estado==="loading"}>
  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="titulo-secao">{dominio.titulo}</h3><Link href={dominio.href} prefetch={false} className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">Ver relatório</Link></div>
  {atualizando&&resultado.estado==="ok"&&<p role="status" className="text-xs text-muted-foreground">Atualizando — dados da consulta anterior.</p>}
  {resultado.estado==="loading"?<><span role="status" className="sr-only">Consultando {dominio.titulo}</span><Skeleton className="h-20"/></>:resultado.estado==="error"?<FeedbackState variant="error" title="Dados indisponíveis nesta consulta" onRetry={repetir}/>:<><MetricsStrip itens={resultado.itens??[]}/><p className="text-xs text-muted-foreground">{resultado.nota}</p>{resultado.distribuicao&&<><Button size="sm" variant="ghost" aria-expanded={mostrarGrafico} aria-controls={distribuicaoId} onClick={()=>setMostrarGrafico(v=>!v)}>{mostrarGrafico?"Ocultar distribuição":"Ver distribuição"}</Button><div id={distribuicaoId} hidden={!mostrarGrafico}>{mostrarGrafico&&<Distribuicao360 {...resultado.distribuicao}/>}</div></>}</>}
 </section>
}
export function Visao360Dominios({empresaId,periodo,acessos,alvoDias,onSnapshot,somenteSinais=false,revisao=0}:{empresaId:string;periodo:Periodo;acessos:Acessos360;alvoDias:number;onSnapshot:(snapshot:Dominio360Snapshot[])=>void;somenteSinais?:boolean;revisao?:number}) {
 const queryClient = useQueryClient();
 const [resultados,setResultados]=useState<Record<string,{token:string;resultado:Resultado}>>({});
 const [tentativas,setTentativas]=useState<Record<string,number>>({});
 const individual=Boolean(empresaId)&&empresaId!=="todas"&&!empresaId.includes(",");
 const dominios:Dominio[]=[];
 if(acessos.compras)dominios.push({id:"compras",titulo:"Estoque e compras",href:link360("/relatorios/compras",empresaId,periodo),consulta:async (signal,forcarAtualizacao,reaproveitarVendas)=>{
  const rel=await buscarComprasApi(empresaId,periodo,{queryClient,signal,forcarAtualizacao,reaproveitarVendas});
  const alertas=somenteSinais?oportunidadesEstoque(rel.itens,alvoDias):[];
  if(somenteSinais)return {estado:"ok",alertas};
  const r=resumoCompras360(rel,alvoDias);
  return {estado:"ok",distribuicao:{titulo:"Classificação de cobertura",dados:cobertura360(rel.itens,alvoDias),formato:"numero"},nota:`Produtos movimentados no recorte; saldo consultado conforme análise de compras. ${r.avaliados} de ${r.produtos} com base de estoque; ${r.valorizados} com custo de reposição. Estimativa pelo custo médio do período; não representa o estoque total.`,itens:[
   {rotulo:"Estoque a custo de reposição",valor:r.capital===null?"—":formatarMoeda(r.capital)},
   {rotulo:"Rupturas",valor:r.avaliados?n(r.rupturas):"—",attention:r.rupturas>0},
   {rotulo:"Reposição prioritária",valor:r.avaliados?n(r.rupturas+r.criticos+r.abaixo):"—",detalhe:`Alvo de ${alvoDias} dias`},
   {rotulo:"Produtos em excesso",valor:r.avaliados?n(r.excesso):"—"},
   {rotulo:"Sem base de estoque",valor:n(r.semBase)}
  ]};
 }});
 if(acessos.entregas)dominios.push({id:"entregas",titulo:"Pedidos e entregas",href:link360("/relatorios/entregas",empresaId,periodo),consulta:async (signal,forcarAtualizacao)=>{
  const pedidos=await buscarPedidosApi(empresaId,periodo,"entregas",{queryClient,signal,forcarAtualizacao});
  const r=resumoEntregas360(pedidos);
  const alertas:SinalOperacional[]=r.atrasados>0?[{id:"entregas-atrasadas",titulo:`${r.atrasados} entregas em atraso`,detalhe:"Entregas do recorte consultado.",nivel:"atencao",natureza:"risco",prioridade:"alta",acao:"Revisar entregas pendentes e informar clientes."}]:[];
  if(somenteSinais)return {estado:"ok",alertas};
  return {estado:"ok",nota:"DAV de venda com entrega, no período de venda. Situação observada no momento da consulta.",itens:[
   {rotulo:"Entregas em aberto",valor:n(r.entregasEmAberto)},
   {rotulo:"Em rota",valor:n(r.emRota)},
   {rotulo:"Em atraso",valor:n(r.atrasados),attention:r.atrasados>0},
   {rotulo:"Entregues",valor:n(r.entregues)}
  ]};
 }});
 if(acessos.financeiro)for(const categoria of ["receber","pagar"] as const)dominios.push({id:categoria,titulo:categoria==="receber"?"Contas a receber":"Contas a pagar",href:link360("/financeiro/"+categoria,empresaId,periodo),consulta:async (signal,forcarAtualizacao)=>{
  const dados=await buscarTitulosApi(empresaId,periodo,categoria,"aberto",{queryClient,signal,forcarAtualizacao});
  if(dados.empresaId!==empresaId||!dados.resumo||!Array.isArray(dados.itens)||dados.avisoEmpresa)throw new Error("Escopo financeiro não confirmado");
  const r=dados.resumo;
  const aging=faixasAging(dados.itens);
  if(![r.emAberto,r.vencido,r.aVencer,...aging.map(f=>f.valor)].every(Number.isFinite) || Math.abs(aging.reduce((s,f)=>s+f.valor,0)-r.emAberto)>0.01 || Math.abs(r.vencido+r.aVencer-r.emAberto)>0.01)throw new Error("Saldo financeiro não reconciliado");
  const alertas:SinalOperacional[]=r.vencido>0?[{id:categoria+"-vencidos",titulo:categoria==="receber"?"Recebíveis vencidos":"Obrigações vencidas",detalhe:"Somente títulos em aberto retornados no recorte.",nivel:"atencao",natureza:"risco",prioridade:"alta",impacto:r.vencido,tipoImpacto:"vencido",acao:categoria==="receber"?"Priorizar cobrança dos títulos vencidos.":"Revisar pagamentos e negociar vencimentos."}]:[];
  if(somenteSinais)return {estado:"ok",alertas};
  return {estado:"ok",distribuicao:{titulo:"Aging do saldo em aberto",dados:aging.map(f=>({rotulo:f.rotulo,valor:f.valor})),formato:"moeda"},nota:"Títulos retornados na janela consultada, situação atual. Não é saldo total da carteira nem fluxo de caixa.",itens:[
   {rotulo:"Em aberto",valor:formatarMoeda(r.emAberto)},
   {rotulo:"Vencido",valor:formatarMoeda(r.vencido),attention:r.vencido>0},
   {rotulo:"A vencer / sem vencimento",valor:formatarMoeda(r.aVencer)}
  ]};
 }});
 const token=(id:string)=>`${revisao}:${tentativas[id]??0}:${id==="compras"?alvoDias:""}`;
 const snapshot:Dominio360Snapshot[]=dominios.map(d=>{
  const entrada=resultados[d.id];
  const r=entrada?.resultado;
  const estado=individual?(entrada?.token===token(d.id)?r?.estado??"loading":"loading"):"not-applicable";
  return {id:d.id,titulo:d.titulo,estado,linhas:estado==="ok"?[...(r?.itens??[]).map(i=>[d.titulo,i.rotulo,i.valor,[i.detalhe,r?.nota].filter(Boolean).join(" · ")] as Dominio360Snapshot["linhas"][number]),...(r?.distribuicao?.dados??[]).map(i=>[d.titulo,r?.distribuicao?.titulo+" — "+i.rotulo,r?.distribuicao?.formato==="moeda"?formatarMoeda(i.valor):n(i.valor),r?.nota??""] as Dominio360Snapshot["linhas"][number])]:[],alertas:somenteSinais&&individual&&estado==="ok"?(r?.alertas??[]).map(alerta=>({...alerta,href:d.href,dominio:d.titulo})):[]};
 });
 const snapshotJson=JSON.stringify(snapshot);
 useEffect(()=>{onSnapshot(JSON.parse(snapshotJson) as Dominio360Snapshot[])},[snapshotJson,onSnapshot]);
 // O recorte aplicado define a montagem; somente a consulta remonta ao atualizar.
 if(!dominios.length)return null;
 if(!individual)return somenteSinais?null:<p className="text-xs text-muted-foreground">Selecione uma empresa individual para consultar estoque, entregas e títulos financeiros.</p>;
 const consultas=dominios.map(d=>{
  const t=token(d.id),entrada=resultados[d.id],atualizando=entrada?.token!==t;
  const resultado=entrada?.resultado??{estado:"loading" as const};
  const repetir=()=>setTentativas(prev=>({...prev,[d.id]:(prev[d.id]??0)+1}));
  return <Fragment key={d.id}><ConsultaDominio key={t} dominio={d} repetirConsulta={revisao>0||(tentativas[d.id]??0)>0} reaproveitarVendas={revisao>0&&!(tentativas[d.id]??0)} onResultado={r=>setResultados(prev=>({...prev,[d.id]:{token:t,resultado:r}}))}/>
   {somenteSinais?(!atualizando&&resultado.estado==="error"?<Button type="button" variant="outline" size="sm" onClick={repetir}>Repetir {d.titulo}</Button>:null):<Painel dominio={d} resultado={atualizando&&resultado.estado!=="ok"?{estado:"loading"}:resultado} repetir={repetir} atualizando={atualizando}/>}
  </Fragment>;
 });
 if(somenteSinais)return <div className="flex flex-wrap gap-2">{consultas}</div>;
 return <section aria-label="Visão integrada" className="space-y-4"><h2 className="titulo-secao">Visão integrada da empresa</h2>
  <div className="grid min-w-0 gap-4 xl:grid-cols-2">{consultas}</div>
 </section>
}
function ConsultaDominio({dominio,onResultado,repetirConsulta,reaproveitarVendas}:{dominio:Dominio;onResultado:(r:Resultado)=>void;repetirConsulta:boolean;reaproveitarVendas:boolean}) {
 // A base, e não o resultado derivado, pertence ao QueryClient da sessão.
 const [consulta]=useState(()=>dominio.consulta);
 const [publicar]=useState(()=>onResultado);
 const [forcar]=useState(repetirConsulta);
 const [reusarVendas]=useState(reaproveitarVendas);
 useEffect(()=>{
  const c=new AbortController();
  void consulta(c.signal,forcar,reusarVendas).then(dados=>{
   if(!c.signal.aborted)publicar(dados);
  }).catch(()=>{if(!c.signal.aborted)publicar({estado:"error"});});
  return()=>c.abort();
 },[consulta,publicar,forcar,reusarVendas]);
 return null;
}
