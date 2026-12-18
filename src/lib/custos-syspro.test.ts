import { describe, expect, it } from "vitest";
import { valorizarSaldoSyspro, resumirCustosCompras } from "./custos-syspro";
import type { ItemRelatorioCompras } from "./relatorio-compras";

describe("contrato de custos gerenciais Syspro", () => {
  it("separa saldo, custo conhecido e ausência de custo", () => {
    expect(valorizarSaldoSyspro(40, 10)).toBe(400);
    expect(valorizarSaldoSyspro(40, 15)).toBe(600);
    expect(valorizarSaldoSyspro(-3, 15)).toBe(0);
    for (const custo of [null, undefined, 0, -1, Infinity, NaN]) expect(valorizarSaldoSyspro(40, custo)).toBeNull();
    expect(valorizarSaldoSyspro(null, 15)).toBeNull();
  });
  it("não agrega receita de produtos com custo de reposição inválido", () => {
    const com = { estoqueAtual: 40, demandaLiquida: 10, valorVendaLiquida: 200, custoTotalMercadorias: 150, custoEstoqueAquisicao: 400, custoEstoqueReposicao: 600 } as ItemRelatorioCompras;
    const sem = { ...com, valorVendaLiquida: 300, custoTotalMercadorias: null, custoEstoqueReposicao: null };
    expect(resumirCustosCompras([com, sem])).toMatchObject({
      receitaLiquidaComCustoReposicao: 200, custoTotalMercadorias: 150, margemBruta: 50, margemBrutaPercentual: 25,
      coberturaCusto: 50, produtosComCMV: 1, produtosValorizadosReposicao: 1, custoEstoqueReposicao: 600, custoEstoqueAquisicao: 800,
    });
  });
});
