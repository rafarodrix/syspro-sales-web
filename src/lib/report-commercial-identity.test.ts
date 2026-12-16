import { describe, expect, it } from "vitest";
import type { VendaComEmpresa } from "./syspro-api";
import { identidadeDocumento, identidadeItem, identidadeCliente, identidadeVendedor, identidadeFornecedor } from "./report-commercial-identity";
import { analisarFornecedores, produtosPorFornecedor } from "./analise-fornecedores";
import { analisarFrequenciaClientes } from "./clientes-frequencia";
import { segmentarRfm } from "./clientes-rfm";
import { indexarContatos } from "./itens-por-cliente";
import { agruparVendasPorNota, chaveDaNota, analiseClientes, analiseVendedores, resumoVendas, calcularCurvaABC } from "./vendas";

const venda = (empresa_id: string): VendaComEmpresa => ({
  empresa_id, empresa_codigo:"1", nf_numero:"100", nf_modelo:"55", nf_dt_emissao:"16/12/2026",
  cliente_nome:"Maria Silva", cliente_cidade:"Ituiutaba", cliente_uf:"MG", vendedor_nome:"João",
  produto_id:"001", produto_descricao:"Produto A", produto_departamento:"Geral", produto_un:"UN",
  produto_qtde:1, produto_vlr_item:10, produto_vlr_icms_stb:0, produto_vlr_desconto:0, produto_vlr_frete:0,
  produto_vlr_total_item:10, nf_forma_pagto:"PIX", fornecedor_codigo:"001", fornecedor_nome:"Fornecedor A",
});

describe("identidades comerciais por unidade", () => {
  it("separa todas as entidades com códigos e nomes coincidentes em filiais", () => {
    const a=venda("matriz"), b=venda("filial");
    for(const chave of [identidadeDocumento, identidadeItem, identidadeCliente, identidadeVendedor, identidadeFornecedor]) {
      expect(chave(a)).not.toBe(chave(b));
    }
  });
  it("preserva códigos com zeros e separa unidades de medida", () => {
    const a=venda("matriz");
    expect(identidadeItem(a)).not.toBe(identidadeItem({...a,produto_id:"1"}));
    expect(identidadeItem(a)).not.toBe(identidadeItem({...a,produto_un:"KG"}));
  });
  it("integra chave documental sem misturar documentos de filiais", () => {
    const a=venda("matriz"), b=venda("filial");
    expect(chaveDaNota(a)).toBe(identidadeDocumento(a));
    const notas=agruparVendasPorNota([a,b,a]);
    expect(notas).toHaveLength(2);
    expect(notas.reduce((s,n)=>s+n.total,0)).toBe(30);
    expect(chaveDaNota(a)).not.toBe(chaveDaNota({...a,nf_modelo:"65"}));
  });
});

describe("reconciliação multiempresa", () => {
  it("preserva entidades e receita entre os agregadores", () => {
    const vendas=[venda("matriz"),venda("filial")];
    const periodo={inicial:"2026-12-01",final:"2026-12-31"};
    expect(analiseClientes(vendas).itens).toHaveLength(2);
    expect(analiseVendedores(vendas)).toHaveLength(2);
    expect(analisarFrequenciaClientes(vendas,[],periodo,null,false).itens).toHaveLength(2);
    expect(segmentarRfm(vendas,periodo).itens).toHaveLength(2);
    expect(analisarFornecedores(vendas).linhas).toHaveLength(2);
    expect(produtosPorFornecedor(vendas).size).toBe(2);
    expect(calcularCurvaABC(vendas).itens).toHaveLength(2);
    expect(resumoVendas(vendas)).toMatchObject({faturamento:20,notas:2,clientesIdentificados:2});
  });
  it("não escolhe contato arbitrário quando dois cadastros têm o mesmo nome", () => {
    expect(indexarContatos([{codigo:"1",nome:"Maria",telefone:"111"},{codigo:"2",nome:"Maria",telefone:"222"}]).has("MARIA")).toBe(false);
  });
});
