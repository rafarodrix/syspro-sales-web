import { describe, expect, it } from "vitest";
import { custoTotalLinhaSyspro, custoUnitarioLinhaSyspro } from "./custo-venda-syspro";

describe("custo unitário da API Syspro × quantidade da linha", () => {
  it("calcula reposição e aquisição sem confundi-las", () => {
    const item = { produto_qtde: 4, produto_vlr_custo_reposicao: 15, produto_vlr_custo_aquisicao: 10 };
    expect(custoTotalLinhaSyspro(item, "reposicao")).toBe(60);
    expect(custoTotalLinhaSyspro(item, "aquisicao")).toBe(40);
  });
  it("preserva decimais e quantidades fracionárias", () => {
    const item = { produto_qtde: "2,5", produto_vlr_custo_reposicao: "42,5156", produto_vlr_custo_aquisicao: "30.125" };
    expect(custoTotalLinhaSyspro(item, "reposicao")).toBeCloseTo(106.289, 3);
    expect(custoTotalLinhaSyspro(item, "aquisicao")).toBeCloseTo(75.3125, 4);
  });
  it("interpreta formatos pt-BR e en-US sem alterar o valor decimal", () => {
    const br = { produto_qtde: "2,5", produto_vlr_custo_reposicao: "1.234,56" };
    const us = { produto_qtde: "2.5", produto_vlr_custo_reposicao: "1,234.56" };
    expect(custoTotalLinhaSyspro(br, "reposicao")).toBeCloseTo(3086.4, 2);
    expect(custoTotalLinhaSyspro(us, "reposicao")).toBeCloseTo(3086.4, 2);
    expect(custoUnitarioLinhaSyspro(us, "reposicao")).toBeCloseTo(1234.56, 2);
  });
  it("não descarta venda com prejuízo apenas pelo preço", () => {
    expect(custoTotalLinhaSyspro({ produto_qtde: 2, produto_vlr_custo_reposicao: 400 }, "reposicao")).toBe(800);
  });
  it("não substitui reposição por aquisição ausente nem o inverso", () => {
    const item = { produto_qtde: 2, produto_vlr_custo_aquisicao: 10 };
    expect(custoTotalLinhaSyspro(item, "reposicao")).toBeNull();
    expect(custoTotalLinhaSyspro(item, "aquisicao")).toBe(20);
  });
  it("mantém indisponíveis custos nulos, zero, inválidos ou quantidade sem valor", () => {
    for (const custo of [undefined, null, 0, -1, Infinity, "inválido"]) {
      expect(custoTotalLinhaSyspro({ produto_qtde: 2, produto_vlr_custo_reposicao: custo }, "reposicao")).toBeNull();
    }
    expect(custoTotalLinhaSyspro({ produto_qtde: 0, produto_vlr_custo_reposicao: 10 }, "reposicao")).toBeNull();
  });
});
