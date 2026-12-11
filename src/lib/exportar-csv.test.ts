import { describe, expect, it } from "vitest";
import { gerarConteudoCSV } from "./exportar-csv";

describe("conteúdo CSV", () => {
  it("preserva BOM, separador, aspas e negativos numéricos", () => {
    expect(gerarConteudoCSV(["Código", "Valor"], [['A;"B"', "-12,50"]]))
      .toBe('\uFEFF"Código";"Valor"\r\n"A;""B""";"-12,50"');
  });
  it("neutraliza fórmulas e mantém valores ausentes vazios", () => {
    expect(gerarConteudoCSV(["A", "B"], [["=1+1", null], ["@SUM(A1)", undefined]]))
      .toBe('\uFEFF"A";"B"\r\n"\'=1+1";""\r\n"\'@SUM(A1)";""');
  });
  it("neutraliza fórmulas precedidas por espaços e BOM", () => {
    expect(gerarConteudoCSV(["A"], [["  =1+1"], ["\uFEFF@SUM(A1)"], ["-12,50"]]))
      .toBe('\uFEFF"A"\r\n"\'  =1+1"\r\n"\'\uFEFF@SUM(A1)"\r\n"-12,50"');
  });
  it("inclui todos os 123 registros da coleção", () => {
    const linhas = Array.from({ length: 123 }, (_, i) => [i + 1]);
    const csv = gerarConteudoCSV(["ID"], linhas);
    expect(csv.split("\r\n")).toHaveLength(124);
    expect(csv.endsWith('"123"')).toBe(true);
  });
});
