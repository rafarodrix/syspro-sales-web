"use client";

import { useMemo, useState } from "react";
import { ReportIndicators } from "./report-indicators";
import { usePresentationPreference } from "@/hooks/use-presentation-preference";
import { scopedPresentationKey } from "@/lib/presentation-preferences";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { prepararPesquisa } from "@/lib/global-search";
import { buscarVendasApi } from "@/lib/vendas-client";
import { useReportContext } from "./report-context";
import { classificarXyz } from "@/lib/inteligencia-estoque";
import { calcularCurvaABC } from "@/lib/vendas";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import { periodoHistoricoXyz, type Periodo } from "@/lib/periodo";
import { unidadeComercial } from "@/lib/report-commercial-identity";
import { ReportTable } from "./report-table";
import { formatarNumero, formatarPercentual } from "@/lib/formatters";
import { Button } from "@/components/ui/button";

const ABC = ["A","B","C"] as const;
const XYZ = ["X","Y","Z"] as const;
const regularidade = { X:"Regular", Y:"Variável", Z:"Irregular" } as const;

export function VisaoAbcXyz({empresaId,periodo:comercial,busca,classe,onClasseChange}:{empresaId:string;periodo:Periodo;busca:string;classe:string;onClasseChange:(classe:"todas"|"A"|"B"|"C")=>void}) {
  const cliente = useQueryClient();
  const contexto = useReportContext();
  const chavePreferencia = contexto ? `syspro:xyz:janela:v2:${JSON.stringify([contexto.preferenceScope,empresaId])}` : null;
  const serverKey = contexto?.userId ? scopedPresentationKey(contexto.preferenceScope, contexto.userId, "xyz", contexto.companyIds ?? []) : null;
  const [janelaSalva, salvarJanela, janelaCarregada] = usePresentationPreference(contexto?.userId, serverKey, chavePreferencia);
  const valorJanela = Number(janelaSalva);
  const janela = [8,12,26].includes(valorJanela) ? valorJanela : 12;
  const historico = useMemo(()=>periodoHistoricoXyz(comercial.final,janela),[comercial.final,janela]);
  const periodo = historico ?? comercial;
  const consulta = useQuery({queryKey:["xyz-historico",contexto?.preferenceScope,empresaId,periodo.inicial,periodo.final],queryFn:({signal})=>buscarVendasApi(empresaId,periodo,{signal,queryClient:cliente}),enabled:Boolean(empresaId && historico && janelaCarregada),staleTime:300000,retry:false});
  const vendas = useMemo(()=>consulta.data ?? [],[consulta.data]);
  const [xyz,setXyz] = useState<"todos"|"X"|"Y"|"Z">("todos");
  const semanas = Math.max(0,Math.floor(((Date.parse(periodo.final)-Date.parse(periodo.inicial))/86400000+1)/7));
  const base = useMemo(()=>{
    if(!historico) return [];
    const porEmpresa = new Map<string,VendaComEmpresa[]>();
    for(const v of vendas){const unidade=v.produto_un?.trim().toUpperCase();if(!unidade)continue;const id=JSON.stringify([unidadeComercial(v),unidade]);const lista=porEmpresa.get(id)??[];lista.push(v);porEmpresa.set(id,lista);}
    const mapa = new Map<string,{abc:string;produto:string;codigo:string;empresaNome:string}>();
    for(const lista of porEmpresa.values()){
      for(const i of calcularCurvaABC(lista,"quantidade").itens) if(i.chave) mapa.set(i.chave,{abc:i.classe,produto:i.produto,codigo:i.codigoReferencia,empresaNome:lista[0]?.empresa_nome||lista[0]?.empresa_codigo||""});
    }
    return classificarXyz(vendas,periodo).flatMap(i=>{const info=mapa.get(i.chave);return info?[{...i,...info}]:[]});
  },[vendas,periodo,historico]);
  const corresponde=prepararPesquisa(busca);
  const pesquisados=base.filter(i=>corresponde([{valor:i.produto},{valor:i.codigo,tipo:"codigo"},{valor:i.empresaNome}]));
  const itens=pesquisados.filter(i=>(classe==="todas"||i.abc===classe)&&(xyz==="todos"||i.xyz===xyz));
  const controles = <div className="flex min-w-0 flex-wrap items-center gap-3"><label className="text-xs">Histórico XYZ <select disabled={!janelaCarregada} className="min-h-11 rounded-md border border-linha bg-background px-2" value={janela} onChange={e=>{const n=Number(e.target.value);salvarJanela(String(n));}}>{[8,12,26].map(n=><option key={n} value={n}>{n} semanas</option>)}</select></label><span className="text-xs text-muted-foreground">{periodo.inicial.split("-").reverse().join("/")} a {periodo.final.split("-").reverse().join("/")} · independente do período comercial</span></div>;
  if(!historico || !empresaId) return <p role="status" className="text-sm text-muted-foreground">Selecione uma empresa e consulte um período com data final válida.</p>;
  if(consulta.isPending) return <section className="space-y-3">{controles}<p role="status">Consultando histórico XYZ…</p></section>;
  if(consulta.isError) return <section className="space-y-3">{controles}<p role="alert">Não foi possível consultar o histórico.</p><Button onClick={()=>void consulta.refetch()}>Tentar novamente</Button></section>;
  if(semanas<8) return <section className="rounded-lg border border-linha p-4 space-y-2" role="status">
    {controles}
    <h3 className="text-sm font-medium">Amplie o histórico para analisar a regularidade</h3>
    <p className="text-sm text-muted-foreground">O intervalo consultado contém {semanas} de 8 semanas necessárias. Escolha uma janela histórica XYZ independente do período comercial. Para uma leitura mais estável, prefira 12 semanas.</p>
    <p className="text-xs text-muted-foreground">ABC: relevância por quantidade vendida. XYZ: regularidade semanal das vendas observadas.</p>
  </section>;
  if(!base.length) return <section className="space-y-3">{controles}<p role="status" className="text-sm text-muted-foreground">Nenhum produto com vendas positivas, identificação e unidade válidas nas semanas completas consultadas.</p></section>;
  return <section className="flex min-w-0 flex-col gap-3 lg:flex-1">
    <ReportIndicators itens={[
      {rotulo:"Semanas completas",valor:formatarNumero(semanas,0),definicao:"Semanas completas do histórico independente de XYZ."},
      {rotulo:"Produtos/unidades classificados",valor:formatarNumero(base.length,0),definicao:"Identidades elegíveis à matriz ABC/XYZ, antes dos filtros."},
      {rotulo:"Regularidade X",valor:formatarNumero(base.filter(i=>i.xyz==="X").length,0),definicao:"Produtos/unidades na classe de maior regularidade das vendas observadas."},
    ]}/>
    {controles}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">ABC por quantidade, empresa e unidade</p>
      <Button size="sm" variant="ghost" onClick={()=>{setXyz("todos");onClasseChange("todas");}}>Limpar classificação</Button>
    </div>
    <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-1.5" aria-label="Matriz de importância e regularidade">
      <span/>
      {XYZ.map(z=><div key={z} className="min-w-0 break-words text-center text-xs text-muted-foreground">{z} · {regularidade[z]}</div>)}
      {ABC.map(a=><div key={a} className="contents">
        <span className="self-center text-xs font-medium">{a}</span>
        {XYZ.map(z=>{const ativo=classe===a&&xyz===z;return <button type="button" key={z} aria-label={a+z} aria-pressed={ativo} className={"min-h-12 rounded-md border p-2 text-xs focus-visible:outline-2 focus-visible:outline-primary "+(ativo?"border-primary bg-primary/10":"border-linha hover:bg-muted")} onClick={()=>{onClasseChange(ativo?"todas":a);setXyz(ativo?"todos":z);}}><span className="block font-medium">{a}{z}</span><span className="block text-muted-foreground">{pesquisados.filter(i=>i.abc===a&&i.xyz===z).length}</span></button>})}
      </div>)}
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label>Regularidade <select className="min-h-11 rounded-md border border-linha bg-background px-2" value={xyz} onChange={e=>setXyz(e.target.value as typeof xyz)}><option value="todos">Todas</option>{XYZ.map(z=><option key={z} value={z}>{z} — {regularidade[z]}</option>)}</select></label>
    </div>
    <ReportTable preencherAltura listaDisponivel stickyFirst caption="Matriz ABC/XYZ de vendas observadas" preferenceId="abc-xyz" legacyPreferenceId="Matriz ABC/XYZ de vendas observadas" data={itens} rowKey={i=>i.chave} exportObservacoes={`Histórico ABC/XYZ: ${periodo.inicial} a ${periodo.final}. ABC por quantidade vendida por empresa e unidade de medida. XYZ inclui semanas sem venda; não corrige ruptura nem devoluções externas.`} detalheEm="dialog" detalhePrimeiraColuna tituloDetalhe={i=>i.produto} renderDetalhe={i=><div className="space-y-2"><p className="text-sm">Quantidade por semana · {i.unidade}</p>{i.semanas.map((q,n)=>{const inicio=new Date(Date.parse(periodo.inicial)+n*604800000).toISOString().slice(0,10);return <div key={inicio} className="grid grid-cols-[minmax(0,5.5rem)_minmax(0,1fr)_minmax(0,4rem)] sm:grid-cols-[7rem_1fr_5rem] items-center gap-2 text-xs"><span>{inicio.split("-").reverse().join("/")}</span><div className="h-2 rounded bg-muted"><div className="h-full rounded bg-primary" style={{width:(q/Math.max(...i.semanas,1)*100)+"%"}}/></div><span className="text-right">{formatarNumero(q,2)}</span></div>})}</div>} columns={[
      {id:"produto",header:"Produto",kind:"name",value:i=>i.produto,cell:i=>i.produto},
      {id:"codigo",header:"Código",value:i=>i.codigo,cell:i=>i.codigo},
      {id:"empresa",header:"Empresa",value:i=>i.empresaNome,cell:i=>i.empresaNome},
      {id:"unidade",header:"Unidade",value:i=>i.unidade,cell:i=>i.unidade},
      {id:"classe",header:"ABC/XYZ",value:i=>i.abc+i.xyz,cell:i=>i.abc+i.xyz},
      {id:"regularidade",header:"Regularidade",value:i=>regularidade[i.xyz],cell:i=>regularidade[i.xyz]},
      {id:"media",header:"Média semanal",kind:"number",value:i=>i.media,cell:i=>formatarNumero(i.media,2)},
      {id:"semanasComVenda",header:"Semanas com venda",kind:"number",value:i=>i.semanas.filter(q=>q>0).length,cell:i=>i.semanas.filter(q=>q>0).length+" / "+semanas},
      {id:"cv",header:"Variação semanal",kind:"percent",value:i=>i.cv*100,cell:i=>formatarPercentual(i.cv*100,1)}
    ]}/>
  </section>;
}
