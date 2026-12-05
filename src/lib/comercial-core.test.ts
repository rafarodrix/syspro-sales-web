import { describe, expect, it } from "vitest";
import { acumularVendaComercial, agregarDevolucoesComerciais, calcularIndicadoresComerciais, type AcumuladorVendaComercial } from "./comercial-core";
import { montarRelatorioCompras } from "./relatorio-compras";
import type { MovimentoKardex } from "./kardex";
import type { VendaProduto } from "./syspro-api";

const periodo = { inicial: "2026-10-01", final: "2026-10-31" };
function venda(qtd: number, custo?: number): VendaProduto {
  return { produto_id: "P1", produto_codigo_auxiliar: "P1", produto_descricao: "Produto 1",
    produto_un: "UN", produto_qtde: qtd, produto_vlr_total_liquido: qtd * 50,
    produto_vlr_custo_aquisicao: 10, produto_vlr_custo_reposicao: custo } as VendaProduto;
}
function edv(documento: string, quantidadeMovimentada: number, valorTotal: number, extra: Partial<MovimentoKardex> = {}) {
  return { produtoIdProduto: "P1", produtoCodigoAuxiliar: "P1", produtoDescricao: "Produto 1",
    documento, quantidadeMovimentada, valorTotal, dataMovimento: "2026-10-10", grupoDocumento: "EDV",
    grupoEstoque: "GERAL (1)", saldo: 10, ...extra } as MovimentoKardex;
}
function acumulador(): AcumuladorVendaComercial {
  return { quantidadeVendida: 0, valorVendido: 0, totalCustoAquisicao: 0, totalCustoReposicao: 0,
    quantidadeComCustoAquisicao: 0, quantidadeComCustoReposicao: 0 };
}
describe("contrato comercial compartilhado", () => {
  it("preserva custo ponderado apenas sobre quantidades com custo positivo", () => {
    const a = acumulador();
    for (const v of [venda(10, 20), venda(30, 28), venda(5, 0), venda(5)]) acumularVendaComercial(a, v);
    const resultado = calcularIndicadoresComerciais({ ...a, quantidadeDevolvida: 2, valorDevolvido: 100 });
    expect(resultado).toMatchObject({ custoReposicaoMedio: 26, custoAquisicaoMedio: 10, quantidadeLiquidaReal: 48,
      demandaLiquida: 48, valorVendaLiquida: 2400, custoTotalMercadorias: 1248, margemBrutaPercentual: 48 });
  });
  it("não usa aquisição como fallback para margem", () => {
    const a = acumulador();
    acumularVendaComercial(a, venda(5));
    expect(calcularIndicadoresComerciais({ ...a, quantidadeDevolvida: 0, valorDevolvido: 0 }))
      .toMatchObject({ custoAquisicaoMedio: 10, custoReposicaoMedio: null, custoTotalMercadorias: null, margemBrutaPercentual: null });
  });
  it("preserva estornos, grupo configurado, período e identidade do produto", () => {
    const movimentos = [
      edv("A", 5, 250), edv("A", -2, -100), edv("B", 1, 50), edv("B", -1, -50),
      edv("C", 2, 100, { grupoEstoque: "FISCAL" }),
      edv("D", 3, 150, { grupoDocumento: "EDC" }),
      edv("E", 3, 150, { dataMovimento: "2026-09-30" }),
      edv("F", 1, 50, { produtoIdProduto: "P2" }),
    ];
    const totais = agregarDevolucoesComerciais(movimentos, periodo, "GERAL");
    expect(totais.get("P1")).toEqual({ quantidadeDevolvida: 3, valorDevolvido: 150 });
    expect(totais.get("P2")).toEqual({ quantidadeDevolvida: 1, valorDevolvido: 50 });
    const relatorio = montarRelatorioCompras([venda(10, 20)], movimentos, periodo, { grupoEstoquePadrao: "GERAL" });
    expect(relatorio.itens.find(i => i.produtoId === "P1")).toMatchObject({
      quantidadeVendida: 10, quantidadeDevolvida: 3, quantidadeLiquidaReal: 7, valorVendaLiquida: 350,
      custoReposicaoMedio: 20, custoTotalMercadorias: 140, margemBrutaPercentual: 60,
    });
    expect(relatorio.itens.find(i => i.produtoId === "P2")).toMatchObject({
      quantidadeVendida: 0, quantidadeDevolvida: 1, quantidadeLiquidaReal: -1, demandaLiquida: 0,
      valorVendaLiquida: -50, custoReposicaoMedio: null, margemBrutaPercentual: null,
    });
  });
  it("preserva compatibilidade de depósitos numerados e documento cancelado", () => {
    const movimentos = [
      edv("DOC", 4, 200, { grupoEstoque: "GERAL (1)" }),
      edv("DOC", -1, -50, { grupoEstoque: "GERAL (2)" }),
    ];
    expect(agregarDevolucoesComerciais(movimentos, periodo, "GERAL").get("P1"))
      .toEqual({ quantidadeDevolvida: 3, valorDevolvido: 150 });
    expect(agregarDevolucoesComerciais(movimentos, periodo, "GERAL (1)").get("P1"))
      .toEqual({ quantidadeDevolvida: 4, valorDevolvido: 200 });
  });
});
