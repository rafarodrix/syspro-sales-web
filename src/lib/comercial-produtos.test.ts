import { describe, expect, it } from "vitest";
import { montarBaseComercial } from "./comercial-produtos";
import { montarRelatorioCompras } from "./relatorio-compras";
import { montarAnaliseMargens } from "./analise-margens";
import type { VendaProduto } from "./syspro-api";
import type { MovimentoKardex } from "./kardex";

const periodo = { inicial: "2026-10-01", final: "2026-10-31" };
const venda = (id: string, qtd: number, custo?: number) => ({
  produto_id: id, produto_codigo_auxiliar: id, produto_descricao: id, produto_un: "UN", produto_qtde: qtd,
  produto_vlr_total_liquido: qtd * 50, produto_vlr_custo_reposicao: custo, produto_vlr_custo_aquisicao: 10,
} as VendaProduto);
const mov = (id: string, documento: string, qtd: number, valor: number, extra: Partial<MovimentoKardex> = {}) => ({
  produtoIdProduto: id, produtoCodigoAuxiliar: id, produtoDescricao: id, documento,
  quantidadeMovimentada: qtd, valorTotal: valor, dataMovimento: "2026-10-10",
  grupoDocumento: "EDV", grupoEstoque: "GERAL (1)", saldo: 10, ...extra,
} as MovimentoKardex);

describe("equivalência comercial sem reconstrução de estoque", () => {
  it.each(["GERAL", "GERAL (1)", "FISCAL", "GERAL;FISCAL"])("preserva margens e marca para grupo %s", grupo => {
    const vendas = [venda("A", 10, 20), venda("A", 30, 28), venda("B", 5), venda("C", 1, 8)];
    const movimentos = [
      mov("A", "1", -1, 0, { grupoDocumento: "EVP", dataMovimento: "2026-09-15", produtoMarca: "Anterior" }),
      mov("A", "2", 5, 250), mov("A", "2", -2, -100),
      mov("A", "3", 1, 50), mov("A", "3", -1, -50),
      mov("B", "4", 2, 100, { grupoEstoque: "FISCAL" }),
      mov("D", "5", 1, 50), mov("E", "6", 1, 50, { grupoDocumento: "EDC" }),
      mov("A", "7", -1, 0, { grupoDocumento: "EVP", dataMovimento: "2026-10-20", produtoMarca: "Atual" }),
      mov("A", "8", -1, 0, { grupoDocumento: "EVP", dataMovimento: "2026-10-20", produtoMarca: "Última" }),
      mov("C", "9", 2, 100, { dataMovimento: "2026-09-30" }),
    ];
    const antigo = montarRelatorioCompras(vendas, movimentos, periodo, { grupoEstoquePadrao: grupo });
    const itens = montarBaseComercial(vendas, movimentos, periodo, grupo);
    expect(itens.map(i => i.produtoId)).toEqual(antigo.itens.map(i => i.produtoId));
    for (const [i, item] of itens.entries()) expect(antigo.itens[i]).toMatchObject(item);
    const a = montarAnaliseMargens([{ empresaId: "e1", empresaNome: "Empresa", relatorio: antigo }]);
    const b = montarAnaliseMargens([{ empresaId: "e1", empresaNome: "Empresa", relatorio: { itens } }]);
    expect(b.resumo).toEqual(a.resumo);
    for (const [i, item] of b.itens.entries()) expect(a.itens[i]).toMatchObject(item);
    expect(itens.every(i => !Object.hasOwn(i, "estoqueAtual"))).toBe(true);
  });
});
