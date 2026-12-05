import { describe, expect, it } from "vitest";
import { diagnosticarFonteVendas } from "./comercial-fonte-vendas";
import type { VendaProduto } from "./syspro-api";
const venda = (grupo: string, qtd = 1, valor = 100) => ({nf_cd_grupo_documento: grupo, produto_qtde: qtd, produto_vlr_total_liquido: valor} as VendaProduto);
describe("diagnóstico da fonte comercial", () => {
  it("identifica EDV, ENP, grupos ausentes e sinais negativos sem mudar dados", () => {
    const vendas = [venda("EVP"), venda("EVD"), venda("EDV", -1, -100), venda("ENP"), venda("")];
    const resultado = diagnosticarFonteVendas(vendas);
    expect(resultado.gruposNaoConfirmados).toEqual(["EDV", "ENP", "SEM_GRUPO"]);
    expect(resultado.linhasNegativas).toBe(1);
    expect(resultado.apenasGruposVenda).toBe(false);
    expect(vendas).toHaveLength(5);
  });
  it("não confunde evidência de grupos de venda com homologação de origem", () => {
    expect(diagnosticarFonteVendas([venda(" evp "), venda("EVD")])).toMatchObject({apenasGruposVenda:true, exigeReconciliacao:true});
    expect(diagnosticarFonteVendas([]).apenasGruposVenda).toBe(false);
  });
});
