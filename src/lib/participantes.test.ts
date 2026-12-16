import { describe, expect, it } from "vitest";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import { analisarParticipantes, contatosSemAmbiguidade, type FiltrosParticipantes } from "./participantes";

const venda = (data: string, overrides: Partial<VendaComEmpresa> = {}): VendaComEmpresa => ({
  empresa_codigo: "1", empresa_id: "a", nf_numero: "1", cliente_nome: "Maria Silva",
  cliente_cidade: "Ituiutaba", cliente_uf: "MG", produto_id: "10", produto_descricao: "Serviço",
  produto_departamento: "Estética", produto_un: "UN", produto_qtde: 1, produto_vlr_item: 10,
  produto_vlr_icms_stb: 0, produto_vlr_desconto: 0, produto_vlr_frete: 0,
  produto_vlr_total_item: 10, vendedor_nome: "", nf_dt_emissao: data, nf_modelo: "55",
  nf_forma_pagto: "", ...overrides,
});
const filtros: FiltrosParticipantes = { produto: "", departamento: "", cliente: "", agrupamento: "cliente" };

describe("participantes", () => {
  it("agrupa datas distintas sem confundir itens com dias", () => {
    const r = analisarParticipantes([venda("01/12/2026"), venda("01/12/2026"), venda("03/12/2026")], filtros);
    expect(r.participantes).toBe(1);
    expect(r.linhas[0].datas).toEqual(["2026-12-01", "2026-12-03"]);
    expect(r.linhas[0].itens).toBe(3);
  });
  it("separa meses e empresas", () => {
    const r = analisarParticipantes([venda("01/11/2026"), venda("01/12/2026"), venda("01/12/2026", { empresa_id: "b" })], {...filtros, agrupamento:"mes"});
    expect(r.linhas).toHaveLength(3);
    expect(r.participantes).toBe(2);
  });
  it("filtra produto e departamento antes de agrupar", () => {
    const r = analisarParticipantes([venda("01/12/2026"), venda("02/12/2026", {produto_departamento:"Outros"})], {...filtros, produto:"servico", departamento:"Estética"});
    expect(r.itens).toBe(1);
  });
  it("não associa telefone de homônimos nem de outra empresa", () => {
    const contatos = [{codigo:"1",nome:"Maria Silva",telefone:"111"}, {codigo:"2",nome:"Maria Silva",telefone:"222"}];
    expect(contatosSemAmbiguidade(contatos).get("MARIA SILVA")).toBeNull();
    expect(analisarParticipantes([venda("01/12/2026")], filtros, new Map([["b", contatos.slice(0,1)]])).linhas[0].telefone).toBe("");
  });
  it("sinaliza datas inválidas", () => {
    const r = analisarParticipantes([venda("31/02/2026")], filtros);
    expect(r.semData).toBe(1);
    expect(r.linhas).toHaveLength(0);
  });
});

// Invariantes determinísticas independentes de bibliotecas externas.
describe("invariantes de participantes", () => {
  it("reconcilia itens, participantes e detalhes em todos os agrupamentos", () => {
    const vendas = Array.from({ length: 48 }, (_, i) => venda(
      `${String(i % 28 + 1).padStart(2, "0")}/12/2026`,
      { empresa_id: i % 2 ? "a" : "b", cliente_nome: `Cliente ${i % 7}`, nf_numero: String(i), produto_id: String(i % 3) },
    ));
    for (const agrupamento of ["cliente", "dia", "mes", "detalhado"] as const) {
      const resultado = analisarParticipantes(vendas, { ...filtros, agrupamento });
      expect(resultado.itens).toBe(vendas.length);
      expect(resultado.linhas.reduce((s, l) => s + l.itens, 0)).toBe(resultado.itens);
      expect(resultado.linhas.reduce((s, l) => s + l.detalhes.length, 0)).toBe(resultado.itens);
      expect(new Set(resultado.linhas.map(l => l.chave)).size).toBe(resultado.linhas.length);
      expect(resultado.participantes).toBe(14);
      expect(analisarParticipantes([...vendas].reverse(), { ...filtros, agrupamento }).participantes).toBe(resultado.participantes);
    }
  });
});

describe("busca unificada de participantes", () => {
  const vendas = [venda("01/12/2026", {produto_descricao:"Banho pequeno porte", produto_departamento:"Banho e tosa", produto_codigo_auxiliar:"604941"}), venda("02/12/2026", {produto_descricao:"Ração", produto_departamento:"Alimentação"})];
  const contatos = new Map([["a", [{codigo:"1",nome:"Maria Silva",telefone:"(34) 99672-0707"}]]]);
  it.each(["banho","Maria banho","BANHO E TOSA","604941","racao"] )("filtra itens por %s", busca => {
    expect(analisarParticipantes(vendas, {...filtros,busca}, contatos).itens).toBe(1);
  });
  it("localiza telefone sem pontuação", () => {
    expect(analisarParticipantes(vendas, {...filtros,busca:"996720707"}, contatos).itens).toBe(2);
  });
  it("não inclui outros itens do cliente na exportação filtrada", () => {
    const r = analisarParticipantes(vendas, {...filtros,busca:"banho"}, contatos);
    expect(r.linhas[0].detalhes.map(d=>d.produto)).toEqual(["Banho pequeno porte"]);
  });
});

describe("histórico comercial de itens", () => {
  it("inclui consumidor genérico e data inválida sem inflar clientes identificados", () => {
    const vendas = [
      venda("01/12/2026"),
      venda("02/12/2026", {cliente_nome:"CONSUMIDOR"}),
      venda("31/02/2026", {cliente_nome:"Maria Silva"}),
    ];
    const r = analisarParticipantes(vendas, {...filtros, historico:true, agrupamento:"detalhado"});
    expect(r.itens).toBe(3);
    expect(r.participantes).toBe(1);
    expect(r.semData).toBe(1);
    expect(r.linhas).toHaveLength(3);
    expect(r.linhas.reduce((s,l)=>s+l.faturamento,0)).toBe(30);
  });
  it("agrupa por item sem misturar empresas e preserva detalhes de cada cliente", () => {
    const vendas = [
      venda("01/12/2026"),
      venda("02/12/2026",{cliente_nome:"Outro cliente"}),
      venda("02/12/2026",{empresa_id:"b"}),
    ];
    const r = analisarParticipantes(vendas,{...filtros,historico:true,agrupamento:"item"});
    expect(r.linhas).toHaveLength(2);
    expect(r.linhas.reduce((s,l)=>s+l.itens,0)).toBe(3);
    expect(r.linhas.reduce((s,l)=>s+l.detalhes.length,0)).toBe(3);
    expect(r.linhas.every(l=>l.cliente==="")).toBe(true);
  });
  it("agrupa por dia no escopo da empresa e mantém o valor integral", () => {
    const r = analisarParticipantes([venda("01/12/2026"),venda("01/12/2026",{cliente_nome:"Outro cliente"})], {...filtros,historico:true,agrupamento:"dia"});
    expect(r.linhas).toHaveLength(1);
    expect(r.linhas[0].itens).toBe(2);
    expect(r.linhas[0].faturamento).toBe(20);
  });
});
