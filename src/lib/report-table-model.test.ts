import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { renderReportTableModel } from "./report-table-test-support";
import { reportFeatures, reportColumnDefs } from "./report-table-model";
import { ordenarRegistros } from "./table-engine";
import { calcularPaginacao } from "./pagination";

type Linha = { id: number; nome: string; valor: number | null | undefined };
const columns = [
  { id: "nome", value: (r: Linha) => r.nome },
  { id: "valor", value: (r: Linha) => r.valor },
  { id: "id", value: (r: Linha) => r.id },
];

function modelo(data: Linha[], id: "nome" | "valor", desc: boolean, page: number, size: number) {
  const recorte = calcularPaginacao(data.length, page, size);
  return renderReportTableModel({
    features: reportFeatures,
    data,
    columns: reportColumnDefs(columns, desc),
    initialState: {
      sorting: [{ id, desc }],
      pagination: { pageIndex: recorte.pagina - 1, pageSize: size },
      columnOrder: ["valor", "nome", "id"],
      columnVisibility: { id: false },
    },
    autoResetPageIndex: false,
  }, table => table);
}

describe("paridade do modelo TanStack de relatórios", () => {
  it("preserva empates, ordenação natural e ausentes nas duas direções", () => {
    const data: Linha[] = [
      {id:1,nome:"Produto 10",valor:null},
      {id:2,nome:"Produto 2",valor:2},
      {id:3,nome:"Produto 1",valor:2},
      {id:4,nome:"Produto 3",valor:undefined},
    ];
    for (const desc of [false,true]) {
      for (const id of ["nome","valor"] as const) {
        expect(modelo(data,id,desc,1,5).getSortedRowModel().rows.map(r=>r.original))
          .toEqual(ordenarRegistros(data,columns,{id,descending:desc}));
      }
    }
  });
  it("reconcilia ordenação integral e página por propriedades", () => {
    fc.assert(fc.property(
      fc.array(fc.record({nome:fc.string(),valor:fc.oneof(fc.integer(),fc.constant(null),fc.constant(undefined))}),{maxLength:150}),
      fc.boolean(), fc.constantFrom("nome" as const,"valor" as const),
      fc.integer({min:1,max:40}), fc.constantFrom(5,15,25,50,100),
      (items,desc,id,page,size) => {
        const data = items.map((r,i)=>({...r,id:i}));
        const original = [...data];
        const esperado = ordenarRegistros(data,columns,{id,descending:desc});
        const t = modelo(data,id,desc,page,size);
        const recorte = calcularPaginacao(data.length,page,size);
        expect(t.getSortedRowModel().rows.map(r=>r.original)).toEqual(esperado);
        expect(t.getRowModel().rows.map(r=>r.original)).toEqual(esperado.slice(recorte.inicio,recorte.fim));
        expect(data).toEqual(original);
      },
    ), {seed:261216,numRuns:250});
  });
  it("mantém colunas ocultas fora da visualização sem excluir registros", () => {
    const t = modelo([{id:1,nome:"A",valor:2}],"nome",false,1,5);
    expect(t.getVisibleLeafColumns().map(c=>c.id)).toEqual(["valor","nome"]);
    expect(t.getAllLeafColumns().map(c=>c.id)).toEqual(["valor","nome","id"]);
    expect(t.getSortedRowModel().rows).toHaveLength(1);
  });
});
