"use client";
import { useMemo,useState } from "react";
import { classificarXyz } from "@/lib/inteligencia-estoque";
import { calcularCurvaABC } from "@/lib/vendas";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import type { Periodo } from "@/lib/periodo";
import { normalizarCodigoProduto } from "@/lib/metricas-negocio";
import { ReportTable } from "./report-table";
import { formatarNumero } from "@/lib/formatters";
export function VisaoAbcXyz({vendas,periodo,busca,classe}:{vendas:VendaComEmpresa[];periodo:Periodo;busca:string;classe:string}){
 const [xyz,setXyz]=useState("todos");
 const base=useMemo(()=>{
  const porEmpresa=new Map<string,VendaComEmpresa[]>();
  for(const v of vendas){const id=v.empresa_id||v.empresa_codigo;const lista=porEmpresa.get(id)??[];lista.push(v);porEmpresa.set(id,lista);}
  const mapa=new Map<string,{abc:string;produto:string;codigo:string;empresaNome:string}>();
  for(const [empresa,lista] of porEmpresa){
   for(const i of calcularCurvaABC(lista,"quantidade").itens)mapa.set(JSON.stringify([empresa,normalizarCodigoProduto(i.id,""),i.un.trim().toUpperCase()]),{abc:i.classe,produto:i.produto,codigo:i.codigoReferencia,empresaNome:lista[0]?.empresa_nome||lista[0]?.empresa_codigo||""});
  }
  return classificarXyz(vendas,periodo).flatMap(i=>{const chave=JSON.stringify([i.empresa,i.produtoId,i.unidade]);const info=mapa.get(chave);return info?[{...i,...info,chave}]:[]});
 },[vendas,periodo]);
 const itens=base.filter(i=>(classe==="todas"||i.abc===classe)&&(xyz==="todos"||i.xyz===xyz)&&[i.produto,i.codigo].some(v=>v.toLowerCase().includes(busca.trim().toLowerCase())));
 return <section className="space-y-3"><p className="text-xs text-muted-foreground">ABC por quantidade vendida no recorte; XYZ pela variação semanal de vendas observadas (X até 0,5; Y até 1; Z acima de 1). Mínimo de 8 semanas completas. Não corrige rupturas ou devoluções externas e não altera Compras.</p>
 {!base.length?<p role="status" className="text-sm text-muted-foreground">Sem histórico suficiente ou produtos comparáveis.</p>:<>
 <div className="grid grid-cols-3 gap-2">{["A","B","C"].flatMap(a=>["X","Y","Z"].map(z=><button type="button" key={a+z} className="min-h-11 rounded-md border border-linha p-2 text-xs" aria-pressed={xyz===z} onClick={()=>setXyz(v=>v===z?"todos":z)}>{a}{z} · {base.filter(i=>i.abc===a&&i.xyz===z).length}</button>))}</div>
 <label className="text-xs">Variabilidade <select className="min-h-11 rounded-md border border-linha bg-background px-2" value={xyz} onChange={e=>setXyz(e.target.value)}><option value="todos">Todas</option>{["X","Y","Z"].map(z=><option key={z}>{z}</option>)}</select></label>
 <ReportTable caption="Matriz ABC/XYZ de vendas observadas" data={itens} rowKey={i=>i.chave} columns={[
 {id:"produto",header:"Produto",value:i=>i.produto,cell:i=>i.produto},{id:"codigo",header:"Código",value:i=>i.codigo,cell:i=>i.codigo},{id:"empresa",header:"Empresa",value:i=>i.empresaNome,cell:i=>i.empresaNome},{id:"classe",header:"ABC/XYZ",value:i=>i.abc+i.xyz,cell:i=>i.abc+i.xyz},{id:"media",header:"Média semanal",kind:"number",value:i=>i.media,cell:i=>formatarNumero(i.media,2)},{id:"cv",header:"Coef. variação",kind:"number",value:i=>i.cv,cell:i=>formatarNumero(i.cv,2)}]}/></>}
 </section>;
}
