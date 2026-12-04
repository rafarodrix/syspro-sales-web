"use client";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
export function ChartDataTable({titulo,colunas,linhas}:{titulo:string;colunas:string[];linhas:readonly {id:string;cells:ReactNode[]}[]}) {
 const [aberto,setAberto]=useState(false);
 const [pagina,setPagina]=useState(0);
 const tamanho=50;
 const total=Math.max(1,Math.ceil(linhas.length/tamanho));
 const atual=Math.min(pagina,total-1);
 return <details onToggle={e=>setAberto(e.currentTarget.open)} className="rounded-md border border-linha p-2 text-xs">
  <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:outline-2 focus-visible:outline-primary">Dados do gráfico ({linhas.length})</summary>
  {aberto&&<><div role="region" aria-label={titulo} tabIndex={0} className="max-h-72 overflow-auto focus-visible:outline-2 focus-visible:outline-primary">
   <table className="w-full text-xs"><caption className="sr-only">{titulo}</caption><thead><tr>{colunas.map((c,i)=><th key={i} scope="col" className={i===0?"p-2 text-left":"p-2 text-right"}>{c}</th>)}</tr></thead>
   <tbody>{linhas.slice(atual*tamanho,(atual+1)*tamanho).map(l=><tr key={l.id} className="border-t border-linha">{l.cells.map((c,i)=>i===0?<th key={i} scope="row" className="p-2 text-left font-normal">{c}</th>:<td key={i} className="p-2 text-right num">{c}</td>)}</tr>)}</tbody></table>
  </div>{total>1&&<div className="flex flex-wrap items-center justify-between gap-2 pt-2"><span role="status">Página {atual+1} de {total} · {linhas.length} registros</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={atual===0} onClick={()=>setPagina(atual-1)}>Anterior</Button><Button size="sm" variant="outline" disabled={atual>=total-1} onClick={()=>setPagina(atual+1)}>Próxima</Button></div></div>}</>}
 </details>
}
