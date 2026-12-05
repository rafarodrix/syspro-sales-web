import { describe, expect, it } from "vitest";
import type { VendaProduto } from "@/lib/syspro-api";
import { gerarAlertasGerenciais } from "@/lib/alertas-gerenciais";

function venda(campos: Partial<VendaProduto> = {}): VendaProduto {
  return {
    empresa_codigo: "1",
    nf_numero: "1",
    cliente_nome: "CLIENTE",
    cliente_cidade: "Ituiutaba",
    cliente_uf: "MG",
    produto_id: "P1",
    produto_descricao: "Produto",
    produto_departamento: "Geral",
    produto_un: "UN",
    produto_qtde: 1,
    produto_vlr_item: 100,
    produto_vlr_icms_stb: 0,
    produto_vlr_desconto: 0,
    produto_vlr_frete: 0,
    produto_vlr_total_item: 100,
    produto_vlr_total_liquido: 100,
    vendedor_nome: "VENDEDOR",
    nf_dt_emissao: "2026-10-01",
    nf_modelo: "55",
    nf_forma_pagto: "PIX",
    ...campos,
  };
}

describe("alertas gerenciais", () => {
  it("não cria alertas sem comparativo quando custo está integralmente coberto", () => {
    expect(
      gerarAlertasGerenciais(
        [venda({ produto_vlr_custo_reposicao: 70 })],
        [],
      ),
    ).toEqual([]);
  });

  it("prioriza cobertura de custo incompleta mesmo sem período comparativo", () => {
    const alertas = gerarAlertasGerenciais([venda()], []);
    expect(alertas[0]).toEqual(
      expect.objectContaining({
        id: "custo-incompleto",
        nivel: "atencao",
        natureza: "risco",
        prioridade: expect.stringMatching(/alta|media/),
      }),
    );
  });

  it("limita e ordena os sinais por score", () => {
    const anterior = [
      venda({
        nf_numero: "1",
        cliente_nome: "CLIENTE A",
        vendedor_nome: "VENDEDOR A",
        produto_id: "A",
        produto_descricao: "A",
        produto_vlr_total_liquido: 20000,
        produto_vlr_desconto: 100,
        produto_vlr_custo_reposicao: 14000,
      }),
      venda({
        nf_numero: "2",
        cliente_nome: "CLIENTE B",
        vendedor_nome: "VENDEDOR B",
        produto_id: "B",
        produto_descricao: "B",
        produto_vlr_total_liquido: 30000,
        produto_vlr_custo_reposicao: 21000,
      }),
    ];
    const atual = [
      venda({
        nf_numero: "3",
        cliente_nome: "CLIENTE A",
        vendedor_nome: "VENDEDOR A",
        produto_id: "A",
        produto_descricao: "A",
        produto_vlr_total_liquido: 8000,
        produto_vlr_desconto: 2000,
        produto_vlr_custo_reposicao: 7000,
      }),
      venda({
        nf_numero: "4",
        cliente_nome: "CLIENTE C",
        vendedor_nome: "VENDEDOR C",
        produto_id: "C",
        produto_descricao: "C",
        produto_vlr_total_liquido: 25000,
        produto_vlr_custo_reposicao: 15000,
      }),
    ];

    const alertas = gerarAlertasGerenciais(atual, anterior, 5);

    expect(alertas.length).toBeLessThanOrEqual(5);
    expect(
      alertas.every((item, index) =>
        index === 0 ? true : alertas[index - 1].score >= item.score,
      ),
    ).toBe(true);
    expect(
      alertas.every((item) =>
        ["alta", "media", "baixa"].includes(item.prioridade),
      ),
    ).toBe(true);
    expect(
      alertas.every((item) =>
        ["risco", "oportunidade", "mudanca", "informativo"].includes(
          item.natureza,
        ),
      ),
    ).toBe(true);
    expect(alertas.some((item) => item.id === "clientes-queda")).toBe(true);
  });

  it("ignora queda financeira irrelevante no alerta de clientes", () => {
    const anterior = [
      venda({
        nf_numero: "10",
        cliente_nome: "CLIENTE A",
        produto_vlr_total_liquido: 100000,
        produto_vlr_custo_reposicao: 70000,
      }),
    ];
    const atual = [
      venda({
        nf_numero: "11",
        cliente_nome: "CLIENTE A",
        produto_vlr_total_liquido: 99990,
        produto_vlr_custo_reposicao: 69993,
      }),
    ];

    const alertas = gerarAlertasGerenciais(atual, anterior, 5);
    expect(alertas.some((item) => item.id === "clientes-queda")).toBe(false);
  });

  it("gera oportunidade quando vendedor cresce com melhora de ticket", () => {
    const anterior = [
      venda({
        nf_numero: "20",
        vendedor_nome: "VENDEDOR A",
        cliente_nome: "CLIENTE A",
        produto_vlr_total_liquido: 10000,
        produto_vlr_custo_reposicao: 7000,
      }),
      venda({
        nf_numero: "21",
        vendedor_nome: "VENDEDOR A",
        cliente_nome: "CLIENTE B",
        produto_vlr_total_liquido: 10000,
        produto_vlr_custo_reposicao: 7000,
      }),
    ];
    const atual = [
      venda({
        nf_numero: "22",
        vendedor_nome: "VENDEDOR A",
        cliente_nome: "CLIENTE A",
        produto_vlr_total_liquido: 18000,
        produto_vlr_custo_reposicao: 12600,
      }),
      venda({
        nf_numero: "23",
        vendedor_nome: "VENDEDOR A",
        cliente_nome: "CLIENTE B",
        produto_vlr_total_liquido: 18000,
        produto_vlr_custo_reposicao: 12600,
      }),
    ];

    const oportunidade = gerarAlertasGerenciais(atual, anterior).find(
      (item) => item.id === "oportunidade-vendedor",
    );

    expect(oportunidade).toEqual(
      expect.objectContaining({
        natureza: "oportunidade",
        impacto: 16000,
      }),
    );
  });
});
