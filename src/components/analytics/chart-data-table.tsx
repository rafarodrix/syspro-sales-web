"use client";
import { useState, type ReactNode } from "react";
import { TablePagination } from "@/components/table-pagination";
import { paginarRegistros, TAMANHO_PAGINA_PADRAO } from "@/lib/pagination";
export function ChartDataTable({titulo,colunas,linhas}:{titulo:string;colunas:string[];linhas:readonly {id:string;cells:ReactNode[]}[]}) {
 const [aberto,setAberto]=useState(false);
 const [pagina,setPagina]=useState(1);
 const [tamanho,setTamanho]=useState(TAMANHO_PAGINA_PADRAO);
 const recorte=paginarRegistros(linhas,pagina,tamanho);
 return <details onToggle={e=>setAberto(e.currentTarget.open)} className="min-w-0 text-xs">
  <summary className="min-h-11 cursor-pointer py-2 sm:py-3 font-medium focus-visible:outline-2 focus-visible:outline-primary">Dados do gráfico ({linhas.length})</summary>
  {aberto&&<><div role="region" aria-label={titulo} tabIndex={0} className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-primary">
   <table className="w-full text-xs"><caption className="sr-only">{titulo}</caption><thead><tr>{colunas.map((c,i)=><th key={i} scope="col" className={i===0?"p-2 text-left":"p-2 text-right"}>{c}</th>)}</tr></thead>
   <tbody>{recorte.registros.map(l=><tr key={l.id} className="border-t border-linha">{l.cells.map((c,i)=>i===0?<th key={i} scope="row" className="p-2 text-left font-normal">{c}</th>:<td key={i} className="p-2 text-right num">{c}</td>)}</tr>)}</tbody></table>
  </div><TablePagination paginaAtual={recorte.pagina} totalItens={linhas.length} itensPorPagina={tamanho} onPaginaChange={setPagina} onItensPorPaginaChange={setTamanho} /></>}
 </details>
}
