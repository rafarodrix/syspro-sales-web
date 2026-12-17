import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { normalizarPesquisa, prepararPesquisa } from "./global-search";

describe("Global Search", () => {
  it("combina campos sem depender de acentos ou ordem", () => {
    const campos = [{ valor: "Maria Silva" }, { valor: "Ração premium" }];
    expect(prepararPesquisa("racao maria")(campos)).toBe(true);
    expect(prepararPesquisa('"maria silva" premium')(campos)).toBe(true);
    expect(prepararPesquisa('"silva racao"')(campos)).toBe(false);
  });
  it("normaliza identificadores formatados sem alterar códigos", () => {
    expect(prepararPesquisa("34999991234")([{valor:"(34) 99999-1234",tipo:"telefone"}])).toBe(true);
    expect(prepararPesquisa("12345678900")([{valor:"123.456.789-00",tipo:"cpf"}])).toBe(true);
    expect(prepararPesquisa("12345678000190")([{valor:"12.345.678/0001-90",tipo:"cnpj"}])).toBe(true);
    expect(prepararPesquisa("000123")([{valor:"123",tipo:"codigo"}])).toBe(false);
  });
  it("combina nomes com telefone e documento formatados sem alterar códigos", () => {
    const campos = [{valor:"Maria Silva"}, {valor:"34999991234",tipo:"telefone" as const}, {valor:"12345678900",tipo:"cpf" as const}];
    expect(prepararPesquisa("Maria (34) 99999-1234")(campos)).toBe(true);
    expect(prepararPesquisa("Maria 123.456.789-00")(campos)).toBe(true);
    expect(prepararPesquisa("João (34) 99999-1234")(campos)).toBe(false);
    expect(prepararPesquisa("000.123")([{valor:"000123",tipo:"codigo"}])).toBe(false);
  });
  it("normalização idempotente", () => {
    fc.assert(fc.property(fc.string(), texto => {
      expect(normalizarPesquisa(normalizarPesquisa(texto))).toBe(normalizarPesquisa(texto));
    }), { seed: 261216, numRuns: 300 });
  });
  it("busca vazia preserva a coleção", () => {
    fc.assert(fc.property(fc.array(fc.string()), textos => {
      expect(prepararPesquisa("  ")(textos.map(valor => ({valor})))).toBe(true);
    }), { seed: 261217, numRuns: 100 });
  });
  it("a ordem dos campos não altera o resultado", () => {
    fc.assert(fc.property(fc.array(fc.string()), fc.string(), (textos, busca) => {
      const campos = textos.map(valor => ({valor}));
      const corresponde = prepararPesquisa(busca);
      expect(corresponde(campos)).toBe(corresponde([...campos].reverse()));
    }), { seed: 261218, numRuns: 300 });
  });
});
