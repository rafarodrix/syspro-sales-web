import { tamanhoPaginaValido } from "./pagination";
import type { ConfiguracaoTabela } from "./preferencias-tabela";

export const MIN_LARGURA = 80;
export const MAX_LARGURA = 720;
export function limitarLargura(valor: number) {
  return Math.max(MIN_LARGURA, Math.min(MAX_LARGURA, Math.round(valor)));
}

type Coluna<T> = { id: string; value?: (row: T) => string | number | null | undefined };
type Ordenacao = ConfiguracaoTabela["sort"];
const comparador = new Intl.Collator("pt-BR", { numeric: true });

export function ordenarRegistros<T>(data: T[], columns: readonly Coluna<T>[], sort: Ordenacao): T[] {
  const value = columns.find(column => column.id === sort?.id)?.value;
  if (!value || !sort) return data;
  return data.map(row => ({ row, valor: value(row) })).sort((a, b) => {
    const av = a.valor, bv = b.valor;
    if (av == null) return bv == null ? 0 : 1;
    if (bv == null) return -1;
    const result = typeof av === "number" && typeof bv === "number"
      ? av - bv : comparador.compare(String(av), String(bv));
    return sort.descending ? -result : result;
  }).map(item => item.row);
}

export function reconciliarPreferencias<T>(
  columns: readonly Coluna<T>[],
  hiddenColumnIds: readonly string[],
  ordenacaoInicial: Ordenacao,
  saved: ConfiguracaoTabela | null,
) {
  const ids = columns.map(c => c.id);
  const conhecidos = new Set(ids);
  const ordem = saved?.ordemColunas.filter(id => conhecidos.has(id)) ?? [];
  const escondidas = new Set(saved?.hiddenColumnIds ?? hiddenColumnIds);
  const visiveis = ids.filter(id => !escondidas.has(id));
  return {
    sort: saved?.sort === null ? null : saved?.sort && columns.some(c => c.id === saved.sort?.id && typeof c.value === "function") ? saved.sort : ordenacaoInicial,
    size: tamanhoPaginaValido(saved?.size),
    density: saved?.density ?? "confortavel" as const,
    ordemColunas: [...new Set([...ordem, ...ids])],
    visibleColumnIds: visiveis.length ? visiveis : ids,
    larguras: Object.fromEntries(ids.flatMap(id => {
      const largura = saved?.larguras && Object.hasOwn(saved.larguras, id) ? saved.larguras[id] : undefined;
      return typeof largura === "number" && Number.isFinite(largura) ? [[id, limitarLargura(largura)]] : [];
    })),
  };
}
