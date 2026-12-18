"use client";
import { useState, type ReactNode } from "react";
import { FeedbackState } from "@/components/feedback-state";
import { TablePagination } from "@/components/table-pagination";
import { calcularPaginacao, TAMANHO_PAGINA_PADRAO } from "@/lib/pagination";
type Linha={id:string;cells:ReactNode[]};
type Props={titulo:string;colunas:string[];alinharEsquerda?:readonly number[];inicialmenteAberta?:boolean}&(
 {linhas:readonly Linha[];totalLinhas?:never;obterLinha?:never}|
 {linhas?:never;totalLinhas:number;obterLinha:(indice:number)=>Linha}
);
/** A alternativa completa permanece navegável sem formatar milhares de células ocultas. */
export function ChartDataTable({titulo,colunas,alinharEsquerda=[0],inicialmenteAberta=false,...fonte}:Props) {
 const [aberto,setAberto]=useState(inicialmenteAberta);
 const [pagina,setPagina]=useState(1);
 const [tamanho,setTamanho]=useState(TAMANHO_PAGINA_PADRAO);
 const total=fonte.linhas?.length??fonte.totalLinhas??0;
 const recorte=calcularPaginacao(total,pagina,tamanho);
 const registros=aberto?Array.from({length:recorte.fim-recorte.inicio},(_,i)=>fonte.linhas?.[recorte.inicio+i]??fonte.obterLinha!(recorte.inicio+i)):[];
 if(total===0)return <FeedbackState variant="empty" title="Sem dados detalhados para o período"/>;
 const classe=(i:number)=>alinharEsquerda.includes(i)?"p-2 text-left break-words":"p-2 text-right num";
 return <details open={aberto} onToggle={e=>setAberto(e.currentTarget.open)} className="min-w-0 text-xs">
  <summary className="min-h-11 cursor-pointer py-2 sm:py-3 font-medium focus-visible:outline-2 focus-visible:outline-primary">Dados do gráfico ({total})<span className="sr-only"> — {titulo}</span></summary>
  {aberto&&<><div role="region" aria-label={titulo} tabIndex={0} className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-primary">
   <table className="w-full text-xs"><caption className="sr-only">{titulo}</caption><thead className="bg-muted text-foreground"><tr>{colunas.map((c,i)=><th key={i} scope="col" className={classe(i)}>{c}</th>)}</tr></thead>
   <tbody>{registros.map(l=><tr key={l.id} className="border-t border-linha">{l.cells.map((c,i)=>i===0?<th key={i} scope="row" className={classe(i)+" font-normal"}>{c}</th>:<td key={i} className={classe(i)}>{c}</td>)}</tr>)}</tbody></table>
  </div>{total>0&&<TablePagination paginaAtual={recorte.pagina} totalItens={total} itensPorPagina={tamanho} onPaginaChange={setPagina} onItensPorPaginaChange={setTamanho} />}</>}
 </details>
}
