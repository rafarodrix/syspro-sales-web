import { describe, expect, it } from "vitest";
import type { VendaProduto } from "@/lib/syspro-api";
import {
  custoDaVenda,
  custoCoerenteComPreco,
  fatorDaUnidade,
  fatorDoRotulo,
  resolverUnidades,
} from "@/lib/unidades";

/** Ração vendida em saco de 40 kg a R$ 98,00, com custo de R$ 70,12 por saco. */
function racao(unidade: string, quantidade: number, precoUnitario: number): VendaProduto {
  return {
    produto_id: "{5342}",
    produto_codigo_auxiliar: "5342",
    produto_un: unidade,
    produto_qtde: quantidade,
    produto_vlr_item: precoUnitario,
    produto_vlr_total_item: precoUnitario * quantidade,
    produto_vlr_total_liquido: precoUnitario * quantidade,
    produto_vlr_custo_reposicao: 70.12,
  } as VendaProduto;
}

describe("unidades: conversão de custo para a unidade de venda", () => {
  it("lê o fator direto do rótulo da unidade", () => {
    expect(fatorDoRotulo("SC40")).toBe(40);
    expect(fatorDoRotulo("CX20")).toBe(20);
    expect(fatorDoRotulo("GL20")).toBe(20);
    expect(fatorDoRotulo("45LT")).toBe(45);
    expect(fatorDoRotulo("SC")).toBeNull();
    expect(fatorDoRotulo("UNID")).toBeNull();
  });

  it("resolve o fator da linha por rótulo ou por unidade universal", () => {
    expect(fatorDaUnidade(racao("SC40", 30, 98))).toEqual({
      fator: 1,
      origem: "rotulo",
      custoEm: "unidade",
    });
    expect(fatorDaUnidade(racao("UNID", 3, 98))).toEqual({
      fator: 1,
      origem: "universal",
      custoEm: "unidade",
    });
    expect(fatorDaUnidade(racao("PAR", 2, 98))).toEqual({
      fator: 1,
      origem: "universal",
      custoEm: "unidade",
    });
  });

  it("não usa o kg como base quando o custo está claramente por saco", () => {
    expect(fatorDaUnidade(racao("KG", 10, 4))).toEqual({
      fator: null,
      origem: "desconhecido",
      custoEm: "unidade",
    });
  });

  it("usa o kg como base quando o custo é coerente com o preço", () => {
    const legitimo = { ...racao("KG", 10, 4), produto_vlr_custo_reposicao: 2.5 };
    expect(fatorDaUnidade(legitimo)).toEqual({
      fator: 1,
      origem: "universal",
      custoEm: "unidade",
    });
  });

  it("multiplica o custo unitário pela quantidade vendida", () => {
    expect(custoDaVenda(racao("SC40", 30, 98), 1)).toBeCloseTo(2103.6, 2);
  });

  it("descarta custo acima de 3× o valor do item mesmo com fator resolvido", () => {
    // 10 kg a R$ 4,00 com custo unitário de R$ 70,12 (que é do saco inteiro)
    expect(custoDaVenda(racao("KG", 10, 4), 1)).toBeNull();
  });

  it("fraciona o custo quando o custo é da embalagem inteira", () => {
    expect(custoDaVenda(racao("KG", 10, 4), 40, "embalagem")).toBeCloseTo(17.53, 2);
  });

  it("descarta a linha em KG quando o custo é do saco e não há âncora", () => {
    const vendas = [racao("KG", 10, 4), racao("KG", 20, 4)];
    const resolvedor = resolverUnidades(vendas);
    expect(resolvedor.fator(racao("KG", 10, 4)).fator).toBeNull();
  });

  it("não inventa âncora quando nenhum item do produto é confiável", () => {
    const suspenso = {
      ...racao("KG", 10, 4),
      produto_vlr_custo_reposicao: 900,
    };
    const resolvedor = resolverUnidades([suspenso]);
    expect(resolvedor.fator(suspenso).fator).toBeNull();
  });

  it("reconhece custo coerente só até 3× o preço", () => {
    expect(custoCoerenteComPreco(racao("UNID", 1, 100))).toBe(true);
    expect(
      custoCoerenteComPreco({ ...racao("UNID", 1, 100), produto_vlr_custo_reposicao: 250 }),
    ).toBe(true);
    expect(
      custoCoerenteComPreco({ ...racao("UNID", 1, 100), produto_vlr_custo_reposicao: 400 }),
    ).toBe(false);
  });
});
