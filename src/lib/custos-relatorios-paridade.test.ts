import { describe, expect, it } from "vitest";
import type { VendaProduto } from "./syspro-api";
import { custoTotalLinhaSyspro } from "./custo-venda-syspro";
import { calcularMargemItem } from "./metricas-negocio";
import { acumularVendaComercial, calcularIndicadoresComerciais, type AcumuladorVendaComercial } from "./comercial-core";
import { resumirMargens, resumoVendas } from "./vendas";
import { analisarFornecedores } from "./analise-fornecedores";

function linha(id: string, qtd: number, receita: number, aquisicao?: number, reposicao?: number): VendaProduto {
  return {
    empresa_codigo: "01", nf_numero: id, nf_dt_emissao: "2026-12-18",
    produto_id: id, produto_codigo_auxiliar: id, produto_descricao: id,
    produto_un: "UN", produto_qtde: qtd, produto_vlr_total_item: receita,
    produto_vlr_total_liquido: receita, fornecedor_nome: "Fornecedor A",
    produto_vlr_custo_aquisicao: aquisicao, produto_vlr_custo_reposicao: reposicao,
  } as VendaProduto;
}
function acumulador(): AcumuladorVendaComercial {
  return { quantidadeVendida: 0, valorVendido: 0,
    totalCustoAquisicao: 0, totalCustoReposicao: 0,
    quantidadeComCustoAquisicao: 0, quantidadeComCustoReposicao: 0 };
}
describe("REP02/03 — paridade de custos na mesma base de linhas", () => {
  it("concilia CMV da venda, compras, fornecedor e margem sem esconder prejuízo ou custo ausente", () => {
    const vendas = [
      linha("A", 2, 100, 20, 30),
      linha("B", 1, 90, 80, 120),
      linha("C", 1, 10, 10),
    ];
    const totalReposicao = vendas.reduce((s, v) => s + (custoTotalLinhaSyspro(v, "reposicao") ?? 0), 0);
    const totalAquisicao = vendas.reduce((s, v) => s + (custoTotalLinhaSyspro(v, "aquisicao") ?? 0), 0);
    const margem = resumirMargens(vendas);
    const resumo = resumoVendas(vendas);
    const fornecedor = analisarFornecedores(vendas);
    const acumulado = acumulador();
    for (const venda of vendas) acumularVendaComercial(acumulado, venda);
    const compras = calcularIndicadoresComerciais({
      ...acumulado, quantidadeDevolvida: 0, valorDevolvido: 0,
    });
    expect(totalReposicao).toBe(180);
    expect(totalAquisicao).toBe(130);
    expect(calcularMargemItem(vendas[1]).lucro).toBe(-30);
    expect(calcularMargemItem(vendas[2]).lucro).toBeNull();
    expect(margem).toMatchObject({
      custoReposicao: totalReposicao, faturamentoComCusto: 190,
      lucroBruto: 10, coberturaCusto: 95,
    });
    expect(resumo).toMatchObject({ custoReposicao: 180, lucroBruto: 10 });
    expect(fornecedor.linhas[0]).toMatchObject({
      custoReposicao: 180, custoAquisicao: 130, lucro: 10,
      diferencaCustosComparaveis: 60, itensCustosComparaveis: 2,
    });
    expect(fornecedor.resumo.coberturaCustosComparaveis).toBeCloseTo(200 / 3);
    expect(acumulado.totalCustoReposicao).toBe(totalReposicao);
    expect(acumulado.totalCustoAquisicao).toBe(totalAquisicao);
    // Média histórica é custo ponderado por quantidade, não CMV por nota.
    expect(compras.custoReposicaoMedio).toBe(60);
    expect(compras.custoAquisicaoMedio).toBe(32.5);
    expect(compras.custoTotalMercadorias).toBe(240);
  });
  it("não promove ausência de custo de reposição a custo zero", () => {
    const vendas = [linha("SEM", 3, 300, 50)];
    const f = analisarFornecedores(vendas);
    expect(resumirMargens(vendas).faturamentoComCusto).toBe(0);
    expect(calcularMargemItem(vendas[0]).custoTotal).toBeNull();
    expect(f.linhas[0].temCusto).toBe(false);
    expect(f.linhas[0].margem).toBeNull();
    expect(f.resumo.diferencaCustosComparaveis).toBeNull();
  });
});
