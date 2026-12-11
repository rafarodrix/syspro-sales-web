import { describe, expect, it, vi } from "vitest";
import { limitarLargura, ordenarRegistros, reconciliarPreferencias } from "./table-engine";
import type { ConfiguracaoTabela } from "./preferencias-tabela";

const columns = [{ id: "nome", value: (row: { nome: string; valor: number | null }) => row.nome }, { id: "valor", value: (row: { nome: string; valor: number | null }) => row.valor }, { id: "novo" }];
const saved: ConfiguracaoTabela = { sort: { id: "removida", descending: false }, size: 25, density: "compacta", hiddenColumnIds: ["nome", "removida"], ordemColunas: ["valor", "removida", "valor"], larguras: { valor: 240, removida: 400 } };

describe("motor de tabela", () => {
  it("ordena números mantendo ausentes no final e sem alterar a origem", () => {
    const rows = [{ nome: "A", valor: null }, { nome: "B", valor: 10 }, { nome: "C", valor: 2 }];
    expect(ordenarRegistros(rows, columns, { id: "valor", descending: false }).map(r => r.nome)).toEqual(["C", "B", "A"]);
    expect(ordenarRegistros(rows, columns, { id: "valor", descending: true }).map(r => r.nome)).toEqual(["B", "C", "A"]);
    expect(rows.map(r => r.nome)).toEqual(["A", "B", "C"]);
  });
  it("extrai a chave uma vez por registro e usa ordenação textual natural", () => {
    const value = vi.fn((row: string) => row);
    expect(ordenarRegistros(["Item 10", "Item 2", "Item 1"], [{ id: "nome", value }], { id: "nome", descending: false })).toEqual(["Item 1", "Item 2", "Item 10"]);
    expect(value).toHaveBeenCalledTimes(3);
  });
  it("preserva a referência quando não existe ordenação", () => {
    const rows = ["A", "B"];
    expect(ordenarRegistros(rows, [], null)).toBe(rows);
  });
  it("remove IDs obsoletos e inclui novas colunas sem duplicação", () => {
    const estado = reconciliarPreferencias(columns, [], null, saved);
    expect(estado.ordemColunas).toEqual(["valor", "nome", "novo"]);
    expect(estado.visibleColumnIds).toEqual(["valor", "novo"]);
    expect(estado.larguras).toEqual({ valor: 240 });
    expect(estado.sort).toBeNull();
  });
  it("impede que todas as colunas fiquem invisíveis", () => {
    expect(reconciliarPreferencias(columns, [], null, { ...saved, hiddenColumnIds: ["nome", "valor", "novo"] }).visibleColumnIds).toEqual(["nome", "valor", "novo"]);
  });
  it("mantém limites de largura", () => {
    expect([limitarLargura(30), limitarLargura(120.4), limitarLargura(900)]).toEqual([80, 120, 720]);
  });
});
