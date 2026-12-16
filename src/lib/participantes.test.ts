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
