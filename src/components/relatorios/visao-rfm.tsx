"use client";
import { useMemo,useState } from "react";
import { ReportIndicators } from "./report-indicators";
import { segmentarRfm,type SegmentoRfm } from "@/lib/clientes-rfm";
import type { VendaProduto } from "@/lib/syspro-api";
import type { Periodo } from "@/lib/periodo";
import { formatarMoeda,formatarPercentual,formatarNumero } from "@/lib/formatters";
import { prepararPesquisa } from "@/lib/global-search";
import { ReportTable } from "./report-table";
const rotulos:Record<SegmentoRfm,string>={"alto-valor":"Alto valor",fieis:"Fiéis",promissores:"Promissores","em-risco":"Em risco",reativar:"Reativar",regular:"Regular"};
export function VisaoRfm({vendas,periodo,busca}:{vendas:VendaProduto[];periodo:Periodo;busca:string}){
 const [segmento,setSegmento]=useState("todos");
 const base=useMemo(()=>segmentarRfm(vendas,periodo),[vendas,periodo]);
 const itens=useMemo(()=>{const corresponde=prepararPesquisa(busca);return base.itens.filter(i=>(segmento==="todos"||i.segmento===segmento)&&corresponde([{valor:i.nome},{valor:i.empresaNome},{valor:rotulos[i.segmento]}]));},[base,segmento,busca]);
 return <section className="flex min-w-0 flex-col gap-3 lg:flex-1">
 <ReportIndicators itens={[
 {rotulo:"Clientes classificados",valor:formatarNumero(itens.length,0),definicao:"Clientes elegíveis na segmentação RFM, após pesquisa e filtro de segmento."},
 {rotulo:"Receita observada",valor:formatarMoeda(itens.reduce((soma,i)=>soma+i.valor,0)),definicao:"Receita positiva observada dos clientes classificados no recorte."},
 {rotulo:"Segmentos representados",valor:formatarNumero(new Set(itens.map(i=>i.segmento)).size,0),definicao:"Segmentos RFM presentes no recorte."},
 ]}/>
 <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Metodologia RFM · {base.excluidos} linhas excluídas</summary><p>Recência, documentos distintos e vendas positivas no período. Identificação aproximada por empresa, nome e praça; não desconta devoluções externas à fonte. {base.amostraPequena?"Amostra pequena: classificação exploratória.":""}</p></details>
 <label className="block text-xs">Segmento<select className="ml-2 min-h-11 rounded-md border border-linha bg-background px-2" value={segmento} onChange={e=>setSegmento(e.target.value)}><option value="todos">Todos</option>{Object.entries(rotulos).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <ReportTable preencherAltura listaDisponivel caption="Segmentação RFM" data={itens} rowKey={i=>i.chave} preferenceId="clientes-rfm" detalheEm="dialog" tituloDetalhe={i=>i.nome} renderDetalhe={i=><dl className="grid grid-cols-2 gap-3 p-4">{[["Última compra",i.ultima],["Documentos",i.frequencia],["Receita observada",formatarMoeda(i.valor)],["Ticket médio",formatarMoeda(i.ticket)],["Lucro bruto coberto",i.lucro===null?"—":formatarMoeda(i.lucro)],["Cobertura de custo",formatarPercentual(i.coberturaCusto,1)]].map(([l,v])=><div key={l}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="font-medium">{v}</dd></div>)}</dl>} columns={[
 {id:"nome",header:"Cliente",kind:"name",value:i=>i.nome,cell:i=>i.nome},
 {id:"empresa",header:"Empresa",kind:"name",value:i=>i.empresaNome,cell:i=>i.empresaNome},
 {id:"segmento",header:"Segmento",kind:"name",value:i=>rotulos[i.segmento],cell:i=>rotulos[i.segmento]},
 {id:"recencia",header:"Dias sem compra",kind:"number",value:i=>i.recencia,cell:i=>i.recencia},
 {id:"frequencia",header:"Documentos",kind:"number",value:i=>i.frequencia,cell:i=>i.frequencia},
 {id:"valor",header:"Receita observada",kind:"currency",value:i=>i.valor,cell:i=>formatarMoeda(i.valor)},
 {id:"rfm",header:"R/F/M",value:i=>[i.R,i.F,i.M].join("/"),cell:i=>[i.R,i.F,i.M].join("/")}
 ]}/></section>;
}
