import { tamanhoPaginaValido } from "./pagination";
import type { ConfiguracaoTabela } from "./preferencias-tabela";
import { compareReportValues, type ReportValueColumn } from "@/lib/report-table-model";

export const MIN_LARGURA = 80;
export const MAX_LARGURA = 720;
export function limitarLargura(valor: number) {
  return Number.isFinite(valor) ? Math.max(MIN_LARGURA, Math.min(MAX_LARGURA, Math.round(valor))) : MIN_LARGURA;
}

type Ordenacao = ConfiguracaoTabela["sort"];

export function ordenarRegistros<T>(data: T[], columns: readonly ReportValueColumn<T>[], sort: Ordenacao): T[] {
  const value = columns.find(column => column.id === sort?.id)?.value;
  if (!value || !sort) return data;
  return data.map(row => ({ row, valor: value(row) })).sort((a, b) => {
    const av = a.valor, bv = b.valor;
    return compareReportValues(av, bv, sort.descending);
  }).map(item => item.row);
}

export function reconciliarPreferencias<T>(
  columns: readonly ReportValueColumn<T>[],
  hiddenColumnIds: readonly string[],
  ordenacaoInicial: Ordenacao,
  saved: ConfiguracaoTabela | null,
) {
  const ids = columns.map(c => c.id);
  if (new Set(ids).size !== ids.length) throw new Error("Identificadores de colunas duplicados");
  const obrigatorias = new Set(columns.filter(c => c.required || c.fixed).map(c => c.id));
  const conhecidos = new Set(ids);
  const ordem = saved?.ordemColunas.filter(id => conhecidos.has(id)) ?? [];
  const escondidas = new Set(saved?.hiddenColumnIds ?? hiddenColumnIds);
  // Colunas recém-adicionadas respeitam o padrão sem sobrescrever escolhas existentes.
  if (saved) for (const id of hiddenColumnIds) if (!saved.ordemColunas.includes(id)) escondidas.add(id);
  const visiveis = ids.filter(id => obrigatorias.has(id) || !escondidas.has(id));
  const ordenacaoValida = (sort: Ordenacao) => sort && columns.some(c => c.id === sort.id && typeof c.value === "function") ? sort : null;
  return {
    sort: saved?.sort === null ? null : ordenacaoValida(saved?.sort ?? null) ?? ordenacaoValida(ordenacaoInicial),
    size: tamanhoPaginaValido(saved?.size),
    modoVisualizacao: saved?.modoVisualizacao ?? "tabela" as const,
    density: saved?.density ?? "confortavel" as const,
    ordemColunas: conciliarOrdemFixa(columns, [...new Set([...ordem, ...ids])]),
    visibleColumnIds: visiveis.length ? visiveis : (() => {
      const padrao = ids.filter(id => !hiddenColumnIds.includes(id));
      return padrao.length ? padrao : ids.slice(0, 1);
    })(),
    larguras: Object.fromEntries(ids.flatMap(id => {
      const largura = saved?.larguras && Object.hasOwn(saved.larguras, id) ? saved.larguras[id] : undefined;
      return typeof largura === "number" && Number.isFinite(largura) ? [[id, limitarLargura(largura)]] : [];
    })),
  };
}

/** Order by persistent IDs, retaining new columns in their declared order. */
export function ordenarColunas<T extends { id: string }>(columns: readonly T[], ordem: readonly string[]): T[] {
  const posicoes = new Map([...new Set(ordem)].map((id, index) => [id, index]));
  return [...columns].sort((a, b) => (posicoes.get(a.id) ?? Infinity) - (posicoes.get(b.id) ?? Infinity));
}

export function moverColuna(ordem: readonly string[], id: string, deslocamento: -1 | 1): string[] {
  const indice = ordem.indexOf(id);
  const destino = indice + deslocamento;
  if (indice < 0 || destino < 0 || destino >= ordem.length) return [...ordem];
  const proxima = [...ordem];
  [proxima[indice], proxima[destino]] = [proxima[destino], proxima[indice]];
  return proxima;
}

export function alternarColuna(ids: readonly string[], id: string, visivel: boolean): string[] {
  if (visivel) return [...new Set([...ids, id])];
  return ids.length <= 1 ? [...ids] : ids.filter(atual => atual !== id);
}

/** As colunas fixas mantêm a posição declarada; as demais ocupam os espaços livres. */
export function conciliarOrdemFixa<T extends { id: string; fixed?: boolean }>(columns: readonly T[], ordem: readonly string[]): string[] {
  const fixas = new Set(columns.filter(c => c.fixed).map(c => c.id));
  const moveis = ordenarColunas(columns.filter(c => !fixas.has(c.id)), ordem).map(c => c.id);
  return columns.map(c => c.fixed ? c.id : moveis.shift()!);
}
type EstadoTabela = ReturnType<typeof reconciliarPreferencias>;
export function restaurarVisualizacao(atual: EstadoTabela, padrao: EstadoTabela): EstadoTabela {
  return { ...atual, density: padrao.density, ordemColunas: padrao.ordemColunas, visibleColumnIds: padrao.visibleColumnIds, larguras: padrao.larguras };
}
