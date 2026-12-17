import { describe, expect, it } from "vitest";
import { GUIAS_RELATORIOS } from "@/components/relatorio-guia";

describe("guias dos relatorios", () => {
  it("explica a formula dos campos calculados de compras", () => {
    const termos = GUIAS_RELATORIOS.compras.glossario ?? [];
    const nomes = termos.map((item) => item.termo);

    for (const esperado of [
      "Demanda para compras",
      "Curva ABC (por demanda)",
      "Cobertura",
      "Cobertura alvo",
      "Situação de estoque",
      "Sugestão de compra (un)",
      "Custo sugestão",
      "Estoque a custo aquisição / reposição",
      "Margem",
      "CMV gerencial (reposição)",
      "Capital parado",
    ]) {
      expect(nomes).toContain(esperado);
    }

    const comFormula = termos.filter((item) => item.definicao.startsWith("Fórmula"));
    expect(comFormula.length).toBeGreaterThanOrEqual(8);
  });

  it("descreve a formula da curva ABC do relatorio de faturamento", () => {
    const curva = (GUIAS_RELATORIOS["curva-abc"].glossario ?? [])
      .find((item) => item.termo === "Curva ABC / Pareto");
    expect(curva?.definicao).toContain("Classe A: acumulado anterior abaixo de 80%");
    expect(curva?.definicao).toContain("B: abaixo de 95%");
    expect(curva?.definicao).toContain("C: restante");
  });

  it("explica a formula dos campos calculados de vendas e margem", () => {
    const termos = GUIAS_RELATORIOS.margens.glossario ?? [];
    const nomes = termos.map((item) => item.termo);

    for (const esperado of [
      "Lucro bruto antes EDV",
      "Lucro bruto depois EDV",
      "Margem depois EDV",
      "Impacto das EDVs",
      "Cobertura de custo",
      "Faturamento sem custo",
    ]) {
      expect(nomes).toContain(esperado);
    }

    const comFormula = termos.filter((item) => item.definicao.startsWith("Fórmula"));
    expect(comFormula.length).toBeGreaterThanOrEqual(5);
    expect(nomes).not.toContain("Ticket médio");
  });

  it("nao herda termos do panorama no relatorio de compras", () => {
    const nomes = (GUIAS_RELATORIOS.compras.glossario ?? []).map((item) => item.termo);
    expect(nomes).not.toContain("Pedidos / NF");
    expect(nomes).not.toContain("Ticket médio");
  });

  it("mantem os termos do panorama nos relatorios da central", () => {
    const nomes = (GUIAS_RELATORIOS["curva-abc"].glossario ?? []).map((item) => item.termo);
    expect(nomes).toContain("Ticket médio");
  });
});
