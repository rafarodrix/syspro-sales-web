import { describe, expect, it } from "vitest";
import { calcularPaginacao, seletorPaginaNecessario, OPCOES_PAGINACAO, paginarRegistros, tamanhoPaginaValido } from "./pagination";

describe("paginação compartilhada", () => {
  const dados = Array.from({ length: 123 }, (_, i) => i + 1);
  it.each(OPCOES_PAGINACAO)("renderiza %i registros sem modificar a coleção de exportação", tamanho => {
    const resultado = paginarRegistros(dados, 1, tamanho);
    expect(resultado.registros).toEqual(dados.slice(0, tamanho));
    expect(resultado.fim).toBe(tamanho);
    expect(resultado.totalPaginas).toBe(Math.ceil(123 / tamanho));
    expect(dados).toHaveLength(123);
    expect(tamanhoPaginaValido(tamanho)).toBe(tamanho);
  });
  it("limita a última página e mantém intervalo correto após filtro", () => {
    expect(paginarRegistros(dados, 99, 50).registros).toEqual(dados.slice(100));
    expect(paginarRegistros(dados.slice(0, 6), 3, 5)).toMatchObject({ pagina: 2, inicio: 5, fim: 6, registros: [6] });
  });
  it("trata recorte vazio e preferências inválidas", () => {
    expect(calcularPaginacao(0, 9, 0)).toMatchObject({ pagina: 1, totalPaginas: 1, inicio: 0, fim: 0, tamanho: 25 });
    for (const value of [null, undefined, 0, -1, 999, "50", NaN]) expect(tamanhoPaginaValido(value)).toBe(25);
  });
});

describe("limites do motor compartilhado", () => {
  it.each([0, -1, NaN, Infinity, 1.5])("normaliza página inválida %s", pagina => {
    expect(paginarRegistros([1, 2, 3], pagina, 2).registros).toEqual([1, 2]);
  });
  it.each([0, -1, NaN, Infinity, 1.5])("normaliza tamanho inválido %s", tamanho => {
    expect(calcularPaginacao(123, 1, tamanho).tamanho).toBe(25);
  });
  it("preserva tamanhos positivos personalizados", () => {
    expect(paginarRegistros([1, 2, 3, 4], 2, 3)).toMatchObject({ pagina: 2, tamanho: 3, inicio: 3, fim: 4, registros: [4] });
  });
});


describe("controles de paginação", () => {
  it("não oferece tamanhos que jamais mudariam o recorte", () => {
    expect(seletorPaginaNecessario(0, [5, 15, 25])).toBe(false);
    expect(seletorPaginaNecessario(3, [5, 15, 25])).toBe(false);
    expect(seletorPaginaNecessario(5, [5, 15, 25])).toBe(false);
    expect(seletorPaginaNecessario(6, [5, 15, 25])).toBe(true);
    expect(seletorPaginaNecessario(26, [5, 15, 25])).toBe(true);
    expect(seletorPaginaNecessario(3, [1, 5, 25])).toBe(true);
    expect(seletorPaginaNecessario(3, [0, -1, NaN, 5])).toBe(false);
  });
});
