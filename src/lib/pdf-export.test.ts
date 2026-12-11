import { describe, expect, it } from "vitest";
import { exportarPdfAnalitico } from "./pdf-export";

const contexto = {
  empresaNome: "Empresa de teste " + "Nome empresarial extenso ".repeat(6),
  periodo: { inicial: "2026-12-01", final: "2026-12-11" },
};

describe("exportação PDF analítica", () => {
  it("gera arquivo PDF com todos os registros e páginas de continuação", async () => {
    const linhas = Array.from({ length: 150 }, (_, i) => [`Registro ${i + 1}`, i + 1]);
    const arquivo = await exportarPdfAnalitico({
      titulo: "Relatório de conferência", contexto, colunas: ["Registro", "Valor"], linhas, modo: "arquivo",
    });
    expect(arquivo).toBeInstanceOf(File);
    if (!arquivo) throw new Error("PDF ausente");
    expect(arquivo.type).toBe("application/pdf");
    expect(arquivo.name).toBe("relatorio-de-conferencia-2026-12-01-a-2026-12-11.pdf");
    const conteudo = await arquivo.text();
    expect(conteudo.startsWith("%PDF-")).toBe(true);
    expect(conteudo).toContain("Registro 150");
    expect((conteudo.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  });

  it("rejeita linhas incompatíveis com as colunas", async () => {
    await expect(exportarPdfAnalitico({
      titulo: "Teste", contexto, colunas: ["A", "B"], linhas: [["A"]], modo: "arquivo",
    })).rejects.toThrow("Coleção de exportação inconsistente");
  });

  it("rejeita valores numéricos não finitos", async () => {
    await expect(exportarPdfAnalitico({
      titulo: "Teste", contexto, colunas: ["A"], linhas: [[Infinity]], modo: "arquivo",
    })).rejects.toThrow("Coleção de exportação inconsistente");
  });
});
