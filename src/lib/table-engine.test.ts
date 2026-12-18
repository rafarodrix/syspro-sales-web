import { describe, expect, it, vi } from "vitest";
import { limitarLargura, ordenarRegistros, reconciliarPreferencias, ordenarColunas, moverColuna, alternarColuna, restaurarVisualizacao, conciliarOrdemFixa } from "./table-engine";
import type { ConfiguracaoTabela } from "./preferencias-tabela";

const columns = [{ id: "nome", value: (row: { nome: string; valor: number | null }) => row.nome }, { id: "valor", value: (row: { nome: string; valor: number | null }) => row.valor }, { id: "novo" }];
const saved: ConfiguracaoTabela = { sort: { id: "removida", descending: false }, size: 25, density: "compacta", hiddenColumnIds: ["nome", "removida"], ordemColunas: ["valor", "removida", "valor"], larguras: { valor: 240, removida: 400 } };

describe("motor de tabela", () => {
  it("ordena números mantendo ausentes no final e sem alterar a origem", () => {
    const rows = [{ nome: "A", valor: null }, { nome: "B", valor: 10 }, { nome: "C", valor: 2 }];
    expect(ordenarRegistros(rows, columns, { id: "valor", descending: false }).map(r => r.nome)).toEqual(["C", "B", "A"]);
    expect(ordenarRegistros(rows, columns, { id: "valor", descending: true }).map(r => r.nome)).toEqual(["B", "C", "A"]);
    expect(rows.map(r => r.nome)).toEqual(["A", "B", "C"]);
  });
  it("extrai a chave uma vez por registro e usa ordenação textual natural", () => {
    const value = vi.fn((row: string) => row);
    expect(ordenarRegistros(["Item 10", "Item 2", "Item 1"], [{ id: "nome", value }], { id: "nome", descending: false })).toEqual(["Item 1", "Item 2", "Item 10"]);
    expect(value).toHaveBeenCalledTimes(3);
  });
  it("preserva a referência quando não existe ordenação", () => {
    const rows = ["A", "B"];
    expect(ordenarRegistros(rows, [], null)).toBe(rows);
  });
  it("remove IDs obsoletos e inclui novas colunas sem duplicação", () => {
    const estado = reconciliarPreferencias(columns, [], null, saved);
    expect(estado.ordemColunas).toEqual(["valor", "nome", "novo"]);
    expect(estado.visibleColumnIds).toEqual(["valor", "novo"]);
    expect(estado.larguras).toEqual({ valor: 240 });
    expect(estado.sort).toBeNull();
  });
  it("impede que todas as colunas fiquem invisíveis", () => {
    expect(reconciliarPreferencias(columns, [], null, { ...saved, hiddenColumnIds: ["nome", "valor", "novo"] }).visibleColumnIds).toEqual(["nome", "valor", "novo"]);
  });
  it("restaura visibilidade padrão sem reexibir todas as colunas ocultas", () => {
    const corrompida = { ...saved, hiddenColumnIds: ["nome", "valor", "novo"] };
    expect(reconciliarPreferencias(columns, ["novo"], null, corrompida).visibleColumnIds).toEqual(["nome", "valor"]);
    expect(reconciliarPreferencias(columns, ["nome", "valor", "novo"], null, corrompida).visibleColumnIds).toEqual(["nome"]);
  });
  it("mantém limites de largura", () => {
    expect([limitarLargura(30), limitarLargura(120.4), limitarLargura(900)]).toEqual([80, 120, 720]);
    expect([NaN, Infinity, -Infinity].map(limitarLargura)).toEqual([80, 80, 80]);
  });
});

describe("operações de colunas", () => {
  it("preserva a ordem declarada de novas colunas", () => {
    expect(ordenarColunas([{id:"a"},{id:"b"},{id:"c"}], ["b"]).map(c => c.id)).toEqual(["b","a","c"]);
  });
  it("ordena IDs duplicados pela primeira ocorrência", () => {
    expect(ordenarColunas([{id:"a"},{id:"b"},{id:"c"}], ["b","a","b"]).map(c=>c.id)).toEqual(["b","a","c"]);
  });
  it("move uma coluna sem modificar a ordem original", () => {
    const ordem = ["a","b","c"];
    expect(moverColuna(ordem,"b",-1)).toEqual(["b","a","c"]);
    expect(moverColuna(ordem,"a",-1)).toEqual(ordem);
    expect(moverColuna(ordem,"c",1)).toEqual(ordem);
    expect(ordem).toEqual(["a","b","c"]);
  });
  it("não permite ocultar a última coluna ou duplicar IDs", () => {
    expect(alternarColuna(["a"],"a",false)).toEqual(["a"]);
    expect(alternarColuna(["a"],"a",true)).toEqual(["a"]);
    expect(alternarColuna(["a","b"],"b",false)).toEqual(["a"]);
  });
});

describe("contrato de paridade DataTable", () => {
  it("ordena a coleção integral antes de qualquer paginação, preservando empates e ausentes", () => {
    const rows = [{nome:"A",valor:10},{nome:"B",valor:null},{nome:"C",valor:2},{nome:"D",valor:10}];
    expect(ordenarRegistros(rows, columns, {id:"valor",descending:false}).map(r=>r.nome)).toEqual(["C","A","D","B"]);
    expect(ordenarRegistros(rows, columns, {id:"valor",descending:true}).map(r=>r.nome)).toEqual(["A","D","C","B"]);
  });
  it("movimentos sucessivos preservam o conjunto de IDs e a visibilidade", () => {
    const ids = ["a","b","c","d"];
    let ordem = ids;
    for (const id of ids) for (const d of [-1,1] as const) ordem = moverColuna(ordem,id,d);
    expect([...ordem].sort()).toEqual(ids);
    expect(ids).toEqual(["a","b","c","d"]);
    let visiveis = ids;
    for (const id of ids) visiveis = alternarColuna(visiveis,id,false);
    expect(visiveis).toHaveLength(1);
  });
});

it("preserva zero e negativos e mantém valores não finitos no final", () => {
  const rows = [NaN, 0, Infinity, -2, 5, -Infinity, null];
  const cols = [{ id: "valor", value: (row: number | null) => row }];
  expect(ordenarRegistros(rows, cols, {id:"valor",descending:false})).toEqual([-2,0,5,NaN,Infinity,-Infinity,null]);
  expect(ordenarRegistros(rows, cols, {id:"valor",descending:true})).toEqual([5,0,-2,NaN,Infinity,-Infinity,null]);
});

describe("TABLECORE14", () => {
  it("restaura apenas configuração visual e mantém ordenação, tamanho e modo de consulta", () => {
    const atual = reconciliarPreferencias(columns, [], null, { ...saved, sort: { id: "valor", descending: true }, size: 100, modoVisualizacao: "lista" });
    const padrao = reconciliarPreferencias(columns, ["novo"], null, null);
    expect(restaurarVisualizacao(atual, padrao)).toEqual({ ...padrao, sort: atual.sort, size: 100, modoVisualizacao: "lista" });
  });
  it("reconcilia ordem e visibilidade de colunas protegidas mesmo em preferências antigas", () => {
    const catalogo = [{ ...columns[0], required: true, fixed: true }, columns[1], columns[2]];
    const estado = reconciliarPreferencias(catalogo, ["nome"], null, saved);
    expect(estado.visibleColumnIds).toContain("nome");
    expect(estado.ordemColunas[0]).toBe("nome");
    expect(conciliarOrdemFixa(catalogo, ["novo", "valor", "nome"])).toEqual(["nome", "novo", "valor"]);
  });
  it("detecta identidades duplicadas em vez de aplicar uma preferência ambígua", () => {
    expect(() => reconciliarPreferencias([columns[0], columns[0]], [], null, null)).toThrow("Identificadores de colunas duplicados");
  });
});
