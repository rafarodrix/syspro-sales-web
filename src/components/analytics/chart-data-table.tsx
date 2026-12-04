import type { ReactNode } from "react";
export function ChartDataTable({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: readonly { id: string; cells: ReactNode[] }[] }) {
  return <details className="rounded-md border border-linha p-2 text-xs">
    <summary className="min-h-11 cursor-pointer py-3 font-medium focus-visible:outline-2 focus-visible:outline-primary">Dados do gráfico</summary>
    <div role="region" aria-label={titulo} tabIndex={0} className="max-h-72 overflow-auto focus-visible:outline-2 focus-visible:outline-primary">
      <table className="w-full text-xs"><caption className="sr-only">{titulo}</caption>
        <thead><tr>{colunas.map((c,i) => <th key={i} scope="col" className={i===0?"p-2 text-left":"p-2 text-right"}>{c}</th>)}</tr></thead>
        <tbody>{linhas.map(l => <tr key={l.id} className="border-t border-linha">{l.cells.map((c,i) => i===0?<th key={i} scope="row" className="p-2 text-left font-normal">{c}</th>:<td key={i} className="p-2 text-right num">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </details>;
}
