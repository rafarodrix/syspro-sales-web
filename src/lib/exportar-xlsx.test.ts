import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { gerarXlsx } from "./exportar-xlsx";

describe("exportar XLSX", () => {
  it("gera pacote OOXML com textos seguros e números", () => {
    const arquivos = unzipSync(gerarXlsx(["Telefone", "Valor", "Nome"], [["001234", 42.5, "=A1&<"]]));
    expect(Object.keys(arquivos)).toContain("[Content_Types].xml");
    expect(Object.keys(arquivos)).toContain("xl/workbook.xml");
    const planilha = strFromU8(arquivos["xl/worksheets/sheet1.xml"]);
    expect(planilha).toContain('r="A2" t="inlineStr"');
    expect(planilha).toContain("001234");
    expect(planilha).toContain('<c r="B2"><v>42.5</v></c>');
    expect(planilha).toContain("=A1&amp;&lt;");
    expect(planilha).not.toContain("<f>");
    expect(planilha).toContain('autoFilter ref="A1:C2"');
  });
  it("rejeita linhas inconsistentes e números inválidos", () => {
    expect(() => gerarXlsx(["A"], [["a", "b"]])).toThrow();
    expect(() => gerarXlsx(["A"], [[Infinity]])).toThrow();
  });
});
