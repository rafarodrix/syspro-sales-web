export const OPCOES_PAGINACAO = [5, 15, 25, 50, 100] as const;
export const TAMANHO_PAGINA_PADRAO = 25;

export function tamanhoPaginaValido(value: unknown): number {
  return OPCOES_PAGINACAO.some(option => option === value) ? Number(value) : TAMANHO_PAGINA_PADRAO;
}

export function calcularPaginacao(total: number, pagina: number, tamanho: number) {
  const quantidade = Number.isSafeInteger(total) && total >= 0 ? total : 0;
  const size = Number.isSafeInteger(tamanho) && tamanho > 0 ? tamanho : TAMANHO_PAGINA_PADRAO;
  const totalPaginas = Math.max(1, Math.ceil(quantidade / size));
  const atual = Math.max(1, Math.min(Number.isSafeInteger(pagina) ? pagina : 1, totalPaginas));
  const inicio = (atual - 1) * size;
  const fim = Math.min(inicio + size, quantidade);
  return { pagina: atual, totalPaginas, tamanho: size, inicio, fim };
}

export function paginarRegistros<T>(registros: readonly T[], pagina: number, tamanho: number) {
  const info = calcularPaginacao(registros.length, pagina, tamanho);
  return { ...info, registros: registros.slice(info.inicio, info.fim) };
}

/** Exibe o seletor quando algum tamanho permitido altera o recorte visível. Não muda a preferência salva. */
export function seletorPaginaNecessario(total: number, opcoes: readonly number[]): boolean {
  return Number.isSafeInteger(total) && total > 0 && opcoes.some(opcao => Number.isSafeInteger(opcao) && opcao > 0 && opcao < total);
}
