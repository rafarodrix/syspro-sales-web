import { describe, expect, it } from "vitest";
import type { VendaProduto } from "@/lib/syspro-api";
import {
  calcularCoberturaEstoque,
  calcularMargemItem,
  valorComercialItem,
  calcularDemandaLiquida,
  calcularDiasInclusivos,
  calcularPercentual,
  calcularVariacao,
  classificarCurvaABC,
  normalizarCodigoProduto,
  valorBrutoItem,
  valorLiquidoItem,
} from "@/lib/metricas-negocio";

const venda = {
  produto_vlr_total_item: 100,
  produto_vlr_total_liquido: 92,
  produto_vlr_desconto: 10,
  produto_vlr_frete: 1,
  produto_vlr_seguro: 2,
  produto_vlr_outros: 3,
} as VendaProduto;

describe("métricas compartilhadas de negócio", () => {
  it("não descarta custo informado pela API somente por ser maior que o preço", () => {
    const milho = {
      produto_un: "KG",
      produto_qtde: 56950,
      produto_vlr_item: 2,
      produto_vlr_total_item: 113900,
      produto_vlr_total_liquido: 65492.5,
      produto_vlr_custo_reposicao: 42.5156,
    } as VendaProduto;
    const margem = calcularMargemItem(milho);
    expect(margem.custoTotal).toBeCloseTo(42.5156 * 56950, 2);
    expect(margem.custoInconsistente).toBeUndefined();
  });

  it("mantém custo unitário e custo total coerentes em formato internacional", () => {
    const venda = {
      produto_qtde: "2.5", produto_vlr_total_liquido: 4000,
      produto_vlr_custo_reposicao: "1,234.56",
    } as VendaProduto;
    const margem = calcularMargemItem(venda);
    expect(margem.custoUnitario).toBeCloseTo(1234.56);
    expect(margem.custoTotal).toBeCloseTo(3086.4);
    expect(margem.lucro).toBeCloseTo(913.6);
  });
  it("concilia receita e CMV internacionais no mesmo padrão numérico", () => {
    const item = {
      produto_qtde: "2.5",
      produto_vlr_total_liquido: "1,234.56",
      produto_vlr_custo_reposicao: "123,45",
    } as VendaProduto;
    const calculo = calcularMargemItem(item);
    expect(calculo.receita).toBeCloseTo(1234.56);
    expect(calculo.custoUnitario).toBeCloseTo(123.45);
    expect(calculo.custoTotal).toBeCloseTo(308.625);
    expect(calculo.lucro).toBeCloseTo(925.935);
  });
  it("mantém o custo quando preço e custo estão na mesma unidade", () => {
    const normal = {
      produto_un: "UNID",
      produto_qtde: 2,
      produto_vlr_item: 100,
      produto_vlr_total_item: 200,
      produto_vlr_total_liquido: 200,
      produto_vlr_custo_reposicao: 60,
    } as VendaProduto;
    const margem = calcularMargemItem(normal);
    expect(margem.custoTotal).toBe(120);
    expect(margem.lucro).toBe(80);
    expect(margem.custoInconsistente).toBeUndefined();
  });

  it.each(["42.5156", "42,5156", 42.5156])("preserva custo decimal %s na margem de vendas", (custo) => {
    const item = {
      produto_un: "UNID",
      produto_qtde: "2",
      produto_vlr_item: "100.00",
      produto_vlr_total_item: "200.00",
      produto_vlr_total_liquido: "200.00",
      produto_vlr_custo_reposicao: custo,
    } as unknown as VendaProduto;
    const margem = calcularMargemItem(item);
    expect(margem.custoTotal).toBeCloseTo(85.0312);
    expect(margem.lucro).toBeCloseTo(114.9688);
    expect(margem.margemPercentual).toBeCloseTo(57.4844);
  });

  it("separa bruto, comercial e líquido informado", () => {
    expect(valorBrutoItem(venda)).toBe(100);
    expect(valorComercialItem(venda)).toBe(96);
    expect(valorLiquidoItem(venda)).toBe(92);
  });

  it("usa o comercial quando o líquido não vem", () => {
    expect(valorLiquidoItem({ ...venda, produto_vlr_total_liquido: undefined })).toBe(96);
  });

  it("cai para preço × quantidade quando o total do item não vem", () => {
    expect(
      valorBrutoItem({
        produto_vlr_total_item: 0,
        produto_vlr_item: 12.5,
        produto_qtde: 4,
      } as VendaProduto),
    ).toBe(50);
  });

  it("calcula percentuais sem divisão inválida", () => {
    expect(calcularPercentual(20, 100)).toBe(20);
    expect(calcularPercentual(20, 0)).toBe(0);
  });

  it("classifica a curva pelo acumulado anterior ao item", () => {
    expect(classificarCurvaABC(0)).toBe("A");
    expect(classificarCurvaABC(80)).toBe("B");
    expect(classificarCurvaABC(95)).toBe("C");
  });

  it("identifica variação sem base sem inventar crescimento de 100%", () => {
    expect(calcularVariacao(50, 0)).toMatchObject({ texto: "Novo", percentual: 0, semBase: true });
    expect(calcularVariacao(0, 0)).toMatchObject({ texto: "Sem movimento", neutro: true, semBase: true });
    expect(calcularVariacao(120, 100)).toMatchObject({ texto: "+20,0%", semBase: false });
  });

  it("normaliza produto, demanda líquida e cobertura de estoque", () => {
    expect(normalizarCodigoProduto(" ab-1 ")).toBe("AB-1");
    expect(calcularDemandaLiquida(10, 3)).toBe(7);
    expect(calcularDemandaLiquida(3, 5)).toBe(0);
    expect(calcularDiasInclusivos("2026-10-01", "2026-10-10")).toBe(10);
    expect(calcularCoberturaEstoque(14, 7, 7)).toBe(14);
    expect(calcularCoberturaEstoque(null, 7, 7)).toBeNull();
  });
});
