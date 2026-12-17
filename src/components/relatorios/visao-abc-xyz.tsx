"use client";

import { useMemo, useState } from "react";
import { classificarXyz } from "@/lib/inteligencia-estoque";
import { calcularCurvaABC } from "@/lib/vendas";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { Periodo } from "@/lib/periodo";
import { unidadeComercial } from "@/lib/report-commercial-identity";
import { ReportTable } from "./report-table";
import { formatarNumero, formatarPercentual } from "@/lib/formatters";
import { Button } from "@/components/ui/button";

const ABC = ["A","B","C"] as const;
const XYZ = ["X","Y","Z"] as const;
const regularidade = { X:"Regular", Y:"Variável", Z:"Irregular" } as const;

export function VisaoAbcXyz({vendas,periodo,busca,classe,onClasseChange}:{vendas:VendaComEmpresa[];periodo:Periodo;busca:string;classe:string;onClasseChange:(classe:"todas"|"A"|"B"|"C")=>void}) {
  const [xyz,setXyz] = useState<"todos"|"X"|"Y"|"Z">("todos");
  const semanas = Math.max(0,Math.floor(((Date.parse(periodo.final)-Date.parse(periodo.inicial))/86400000+1)/7));
  const base = useMemo(()=>{
    const porEmpresa = new Map<string,VendaComEmpresa[]>();
    for(const v of vendas){const id=unidadeComercial(v);const lista=porEmpresa.get(id)??[];lista.push(v);porEmpresa.set(id,lista);}
    const mapa = new Map<string,{abc:string;produto:string;codigo:string;empresaNome:string}>();
    for(const lista of porEmpresa.values()){
      for(const i of calcularCurvaABC(lista,"quantidade").itens) if(i.chave) mapa.set(i.chave,{abc:i.classe,produto:i.produto,codigo:i.codigoReferencia,empresaNome:lista[0]?.empresa_nome||lista[0]?.empresa_codigo||""});
    }
    return classificarXyz(vendas,periodo).flatMap(i=>{const info=mapa.get(i.chave);return info?[{...i,...info}]:[]});
  },[vendas,periodo]);
  const termo=busca.trim().toLowerCase();
  const pesquisados=base.filter(i=>[i.produto,i.codigo,i.empresaNome].some(v=>v.toLowerCase().includes(termo)));
  const itens=pesquisados.filter(i=>(classe==="todas"||i.abc===classe)&&(xyz==="todos"||i.xyz===xyz));
  if(semanas<8) return <section className="rounded-lg border border-linha p-4 space-y-2" role="status">
    <h3 className="text-sm font-medium">Amplie o período para analisar a regularidade</h3>
    <p className="text-sm text-muted-foreground">O intervalo consultado contém {semanas} de 8 semanas necessárias. Selecione pelo menos 56 dias no filtro superior e consulte novamente. Para uma leitura mais estável, prefira 12 semanas.</p>
    <p className="text-xs text-muted-foreground">ABC: relevância por quantidade vendida. XYZ: regularidade semanal das vendas observadas.</p>
  </section>;
  if(!base.length) return <p role="status" className="text-sm text-muted-foreground">Nenhum produto com vendas positivas, identificação e unidade válidas nas semanas completas consultadas.</p>;
  return <section className="min-w-0 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-muted-foreground">{semanas} semanas completas · {base.length} produtos/unidades classificados · ABC por quantidade</p>
      <Button size="sm" variant="ghost" onClick={()=>{setXyz("todos");onClasseChange("todas");}}>Limpar classificação</Button>
    </div>
    <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-1.5" aria-label="Matriz de importância e regularidade">
      <span/>
      {XYZ.map(z=><div key={z} className="text-center text-xs text-muted-foreground">{z} · {regularidade[z]}</div>)}
      {ABC.map(a=><div key={a} className="contents">
        <span className="self-center text-xs font-medium">{a}</span>
        {XYZ.map(z=>{const ativo=classe===a&&xyz===z;return <button type="button" key={z} aria-label={a+z} aria-pressed={ativo} className={"min-h-12 rounded-md border p-2 text-xs focus-visible:outline-2 focus-visible:outline-primary "+(ativo?"border-primary bg-primary/10":"border-linha hover:bg-muted")} onClick={()=>{onClasseChange(ativo?"todas":a);setXyz(ativo?"todos":z);}}><span className="block font-medium">{a}{z}</span><span className="block text-muted-foreground">{pesquisados.filter(i=>i.abc===a&&i.xyz===z).length}</span></button>})}
      </div>)}
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <label>Regularidade <select className="min-h-11 rounded-md border border-linha bg-background px-2" value={xyz} onChange={e=>setXyz(e.target.value as typeof xyz)}><option value="todos">Todas</option>{XYZ.map(z=><option key={z} value={z}>{z} — {regularidade[z]}</option>)}</select></label>
      <span className="text-muted-foreground">{itens.length} registros no recorte</span>
    </div>
    <ReportTable listaDisponivel stickyFirst caption="Matriz ABC/XYZ de vendas observadas" data={itens} rowKey={i=>i.chave} exportObservacoes="ABC por quantidade vendida por empresa. XYZ calculado sobre semanas completas, incluindo semanas sem venda; não corrige ruptura nem devoluções externas." columns={[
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
