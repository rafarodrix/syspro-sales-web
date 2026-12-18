"use client";

import { Fragment, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTable, type RowData, functionalUpdate } from "@tanstack/react-table";
import { reportFeatures, reportColumnDefs, type ReportValueColumn } from "@/lib/report-table-model";
import { createPortal } from "react-dom";
import { ChevronDown, ArrowUpRight, LayoutList, Table2 } from "lucide-react";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/table-pagination";
import { calcularPaginacao, tamanhoPaginaValido } from "@/lib/pagination";
import { FeedbackState } from "@/components/feedback-state";
import { TableEmptyState } from "@/components/table-empty-state";
import { authClient } from "@/lib/auth-client";
import { useTablePreferences } from "@/hooks/use-table-preferences";
import { chavesPreferenciaTabela } from "@/lib/table-preference-identity";
import { cn } from "@/lib/utils";
import { DetailDialog } from "@/components/ui/dialog";
import { ExportarVisao, type ContextoExportacao } from "./exportar-visao";
import { useReportContext } from "./report-context";
import { ReportToolbar } from "./report-toolbar";
import { useBarraRelatorio } from "./report-barra";
import { colunasPorEscopo } from "@/lib/report-company-scope";
import { linhasExportacaoRelatorio } from "@/lib/report-table-export";
import { Button } from "@/components/ui/button";
import { TableControls } from "./table-controls";

import { MIN_LARGURA, MAX_LARGURA, limitarLargura, reconciliarPreferencias, conciliarOrdemFixa } from "@/lib/table-engine";

const COLUNAS_VAZIAS: string[] = [];

function headerText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(headerText).join("");
  if (isValidElement<{ children?: ReactNode }>(node))
    return headerText(node.props.children);
  return "";
}

export function ReportTableFrame({
  children,
  label = "Tabela do relatório",
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={label}
      className="w-full min-w-0 max-w-full overflow-x-auto overscroll-x-contain border-b border-linha focus-visible:outline-2 focus-visible:outline-primary print:overflow-visible"
    >
      <table className="w-full border-separate border-spacing-0 text-xs">
        {children}
      </table>
    </div>
  );
}

export interface ReportColumn<T> extends ReportValueColumn<T> {
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  exportValue?: (row: T) => string | number;
  kind?: "name" | "number" | "currency" | "percent" | "date" | "month";
  className?: string;
}

/** Sorting uses source values, never formatted currency or rendered markup. */
export function ReportTable<T extends RowData>({
  data,
  columns: colunasRecebidas,
  rowKey,
  label = "registros",
  caption,
  preferenceId,
  legacyPreferenceId,
  stickyFirst = false,
  pagination = true,
  preencherAltura = false,
  showExport = true,
  controlesTabela = false,
  hiddenColumnIds = COLUNAS_VAZIAS,
  unavailableColumnIds = COLUNAS_VAZIAS,
  ordenacaoInicial = null,
  exportObservacoes,
  exportacao,
  exportExtras,
  acoes,
  acoesExtras,
  resumo,
  renderDetalhe,
  modoDetalhe = "fechado",
  detalhePrimeiraColuna = false,
  detalheEm = "linha",
  tituloDetalhe,
  metaDetalhe,
  listaDisponivel = false,
}: {
  data: T[];
  columns: ReportColumn<T>[];
  rowKey: (row: T, index: number) => string;
  label?: string;
  caption?: string;
  /** Identidade persistente, independente do título e obrigatória para toda tabela. */
  preferenceId: string;
  /** Chave histórica congelada, usada somente para migração de tabelas do relatório. */
  legacyPreferenceId?: string;
  stickyFirst?: boolean;
  pagination?: boolean;
  /** Apenas tabela principal em layout flexível: ancora a paginação no fim no desktop, sem esticar linhas. */
  preencherAltura?: boolean;
  showExport?: boolean;
  controlesTabela?: boolean;
  /** Colunas secundárias inicialmente ocultas; preferências explícitas prevalecem. */
  hiddenColumnIds?: string[];
  /** Colunas indisponíveis no recorte: excluídas também de preferências e exportações. */
  unavailableColumnIds?: string[];
  ordenacaoInicial?: { id: string; descending: boolean } | null;
  exportObservacoes?: string;
  /** Tabelas autônomas usam contexto explícito de saída sem alterar a chave das preferências. */
  exportacao?: { titulo: string; contexto: ContextoExportacao };
  /** Saídas extras no mesmo dropdown de exportação da tabela. */
  exportExtras?: import("@/components/export-dropdown").ExportExtra[];
  /** Controles renderizados à esquerda da barra da tabela (ex.: seletor de visão). */
  acoes?: ReactNode;
  /** Ações extras à direita (ex.: exportação com formato próprio). */
  acoesExtras?: ReactNode;
  /**
   * Rodapé padrão da tabela: contagem do recorte e totais, sempre no mesmo
   * formato em todas as telas (Total · N registros · somas).
   */
  resumo?: (linhas: T[]) => { label: string; itens?: { rotulo: string; valor: string }[] };
  /** Conteúdo de detalhe exibido ao expandir a linha. */
  renderDetalhe?: (row: T) => ReactNode;
  /** Estado inicial de todas as linhas de detalhe (use junto de `key` para alternar). */
  modoDetalhe?: "aberto" | "fechado";
  /** Coloca o botão de detalhe na primeira coluna (sempre visível) em vez da última. */
  detalhePrimeiraColuna?: boolean;
  /** Onde o detalhe aparece: expansão da linha (padrão) ou diálogo central adaptativo. */
  detalheEm?: "linha" | "dialog";
  /** Título do diálogo de detalhe. */
  tituloDetalhe?: (row: T) => React.ReactNode;
  /** Linha de contexto sob o título do diálogo. */
  metaDetalhe?: (row: T) => React.ReactNode;
  /** Opt-in: células da tabela devem ser adequadas à leitura em lista. */
  listaDisponivel?: boolean;
}) {
  const report = useReportContext();
  const contextoSaida = exportacao?.contexto ?? report?.contexto;
  const quantidadeEmpresas = report?.contexto.quantidadeEmpresas;
  const columns = useMemo(() => colunasPorEscopo(colunasRecebidas, quantidadeEmpresas).filter(c => !unavailableColumnIds.includes(c.id)).map((c, index) => stickyFirst && index === 0 ? { ...c, required: true, fixed: true } : c), [colunasRecebidas, quantidadeEmpresas, unavailableColumnIds, stickyFirst]);
  const barra = useBarraRelatorio();
  const { data: session, isPending: sessaoPendente } = authClient.useSession();
  const usuarioId = session?.user.id;
  const [detalhesAbertos, setDetalhesAbertos] = useState<Record<string, boolean>>({});
  const [selecaoDetalhe, setSelecaoDetalhe] = useState<{chave:string;identidade:string} | null>(null);
  const [page, setPage] = useState(1);
  const [arraste, setArraste] = useState<{ identidade: string; id: string; largura: number } | null>(null);
  const gesto = useRef<{ identidade: string; id: string; ponteiro: number; x: number; largura: number } | null>(null);
  const { preferenceKey, legacyPreferenceKey } = chavesPreferenciaTabela({ usuarioId, preferenceId, legacyPreferenceId, reportScope: report?.preferenceScope, unidade: quantidadeEmpresas === 1 });
  const identidadePreferencia = JSON.stringify([usuarioId, preferenceKey, legacyPreferenceKey, preferenceId, columns.map(c => [c.id, !!c.required, !!c.fixed]), [...hiddenColumnIds].sort(), ordenacaoInicial]);
  const padraoVisual = reconciliarPreferencias(columns, hiddenColumnIds, ordenacaoInicial, null);
  const visibilidadePadrao = padraoVisual.visibleColumnIds;
  const preferencias = useTablePreferences({ usuarioId, preferenceKey, legacyPreferenceKey, identidade: identidadePreferencia, columns, hiddenColumnIds, ordenacaoInicial });
  const { sort, size, density, visibleColumnIds, ordemColunas, larguras } = preferencias.estado;
  const { chaveCarregada } = preferencias;
  const modoLista = listaDisponivel && preferencias.pronto && preferencias.estado.modoVisualizacao === "lista";
  const setSort = (valor: typeof sort) => {
    preferencias.atualizar("sort", valor);
    setPage(1);
  };
  const setSize = (valor: number) => {
    preferencias.atualizar("size", tamanhoPaginaValido(valor));
    setPage(1);
  };
  const setLarguras = (valor: Record<string, number> | ((v: Record<string, number>) => Record<string, number>)) => preferencias.atualizar("larguras", valor);
  useEffect(() => {
    let vigente = true;
    queueMicrotask(() => {
      if (vigente) { setPage(1); setDetalhesAbertos({}); }
    });
    return () => { vigente = false; };
  }, [identidadePreferencia, chaveCarregada]);

  const idsAtuais = chaveCarregada === identidadePreferencia ? visibleColumnIds : visibilidadePadrao;
  const ordemAtual = chaveCarregada === identidadePreferencia ? ordemColunas : columns.map(c => c.id);
  const definicoes = useMemo(() => reportColumnDefs(columns, sort?.descending), [columns, sort?.descending]);
  const recorte = calcularPaginacao(data.length, page, size);
  const sorting = useMemo(() => sort ? [{ id: sort.id, desc: sort.descending }] : [], [sort]);
  const paginationState = useMemo(() => ({ pageIndex: recorte.pagina - 1, pageSize: recorte.tamanho }), [recorte.pagina, recorte.tamanho]);
  const columnVisibility = useMemo(() => Object.fromEntries(columns.map(c => [c.id, idsAtuais.includes(c.id)])), [columns, idsAtuais]);
  const table = useTable<typeof reportFeatures, T>({
    features: reportFeatures,
    data,
    columns: definicoes,
    state: {
      sorting,
      pagination: paginationState,
      columnOrder: ordemAtual,
      columnVisibility,
    },
    onSortingChange: updater => {
      const next = functionalUpdate(updater, sorting);
      setSort(next[0] ? { id: next[0].id, descending: next[0].desc } : null);
    },
    onPaginationChange: updater => {
      const next = functionalUpdate(updater, paginationState);
      if (next.pageSize !== recorte.tamanho) setSize(next.pageSize);
      else setPage(next.pageIndex + 1);
    },
    onColumnOrderChange: updater => {
      preferencias.atualizar("ordemColunas", conciliarOrdemFixa(columns, functionalUpdate(updater, ordemAtual)));
    },
    onColumnVisibilityChange: updater => {
      const next = functionalUpdate(updater, columnVisibility);
      const ids = columns.filter(c => c.required || c.fixed || next[c.id] !== false).map(c => c.id);
      if (ids.length) preferencias.atualizar("visibleColumnIds", ids);
    },
    autoResetPageIndex: false,
    manualPagination: !pagination,
  });
  const porId = new Map(columns.map(c => [c.id, c]));
  const selecionadas = table.getVisibleLeafColumns().flatMap(c => {
    const coluna = porId.get(c.id);
    return coluna ? [coluna] : [];
  });
  const visibleColumns = selecionadas.length ? selecionadas : columns;
  const preferenciasProntas = preferencias.pronto && !sessaoPendente;
  const colunaOrdenacao = sort ? columns.find(c => c.id === sort.id && c.value) : undefined;
  const ordenacaoOculta = colunaOrdenacao && !visibleColumns.some(c => c.id === colunaOrdenacao.id);
  function larguraColuna(id: string) {
    if (!preferenciasProntas) return undefined;
    return arraste?.identidade === identidadePreferencia && arraste.id === id ? arraste.largura : larguras[id];
  }
  function estiloColuna(id: string) {
    const width = larguraColuna(id);
    return width === undefined ? undefined : { width, minWidth: width, maxWidth: width };
  }
  const podeExportar = preferenciasProntas && showExport && Boolean(contextoSaida) && visibleColumns.length > 0 && visibleColumns.every(column => column.value);
  const temControles = Boolean(report) || controlesTabela;
  const temBarra = Boolean(acoes || acoesExtras || podeExportar || temControles || listaDisponivel);
  const modeloOrdenado = table.getSortedRowModel();
  const sorted = useMemo(() => modeloOrdenado.rows.map(row => row.original), [modeloOrdenado]);
  const totais = useMemo(() => resumo && sorted.length ? resumo(sorted) : { label: `${sorted.length.toLocaleString("pt-BR")} ${label}`, itens: [] }, [sorted, resumo, label]);
  useEffect(() => {
    if (page === recorte.pagina) return;
    let ativo = true;
    queueMicrotask(() => { if (ativo) setPage(atual => atual === page ? recorte.pagina : atual); });
    return () => { ativo = false; };
  }, [page, recorte.pagina]);
  const safePage = recorte.pagina;
  const modeloPagina = table.getRowModel();
  const rows = modeloPagina.rows;
  const identidadeDetalhe = JSON.stringify([identidadePreferencia, contextoSaida?.empresaNome, contextoSaida?.cnpj, contextoSaida?.periodo, contextoSaida?.periodoComparacao, modoLista]);
  const linhaDetalhe = selecaoDetalhe && selecaoDetalhe.identidade === identidadeDetalhe
    ? rows.find(row => rowKey(row.original,row.index) === selecaoDetalhe.chave)?.original
    : undefined;
  useEffect(() => {
    if (!selecaoDetalhe || linhaDetalhe !== undefined) return;
    let vigente = true;
    queueMicrotask(() => { if (vigente) setSelecaoDetalhe(atual => atual === selecaoDetalhe ? null : atual); });
    return () => { vigente = false; };
  }, [linhaDetalhe, selecaoDetalhe]);
  function abrirDetalhe(chave:string, acionador?:HTMLElement|null) {
    if (!preferenciasProntas) return;
    acionador?.focus({preventScroll:true});
    setSelecaoDetalhe({chave,identidade:identidadeDetalhe});
  }
  function classes(
    column: ReportColumn<T>,
    index: number,
    header = false,
  ) {
    return cn(
      "px-2 tabular-nums sm:px-2.5",
      density === "compacta" ? "py-1" : "py-2",
      column.kind === "name"
        ? "min-w-32 max-w-56 sm:min-w-40 sm:max-w-64 whitespace-normal break-words text-left"
        : column.kind === "month"
          ? "min-w-14 text-center"
          : column.kind === "currency"
            ? "min-w-28 text-right whitespace-nowrap"
            : column.kind === "percent"
              ? "min-w-20 text-right whitespace-nowrap"
              : column.kind === "date"
              ? "min-w-28 whitespace-nowrap"
              : "min-w-20 text-right",
      column.className,
      stickyFirst &&
        index === 0 &&
        (header
          ? `sm:sticky ${renderDetalhe && detalhePrimeiraColuna ? "sm:left-8 sm:any-pointer-coarse:left-[3.25rem]" : "sm:left-0"} z-20 bg-superficie-baixa border-r border-linha`
          : `sm:sticky ${renderDetalhe && detalhePrimeiraColuna ? "sm:left-8 sm:any-pointer-coarse:left-[3.25rem]" : "sm:left-0"} z-10 bg-background border-r border-linha`),
    );
  }
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", preencherAltura && "lg:flex-1")}>
      {caption && !barra && <h3 className="min-w-0 break-words text-sm font-semibold text-foreground">{caption}</h3>}
      {temBarra && (() => { const conteudo = (
        <ReportToolbar acoes={acoes} compactarAcoes>
          {listaDisponivel && <Button type="button" variant="outline" size="sm" className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9" aria-label={modoLista ? "Visualizar tabela" : "Visualizar lista"} title={modoLista ? "Visualizar tabela" : "Visualizar lista"} disabled={!preferenciasProntas} onClick={() => { preferencias.atualizar("modoVisualizacao", modoLista ? "tabela" : "lista"); setSelecaoDetalhe(null); }}>
            {modoLista ? <Table2 className="size-4" aria-hidden /> : <LayoutList className="size-4" aria-hidden />}
            <span className="hidden sm:inline">{modoLista ? "Tabela" : "Lista"}</span>
          </Button>}
          {podeExportar && contextoSaida ? <ExportarVisao
              extras={exportExtras}
            titulo={`${exportacao?.titulo ?? report?.titulo ?? "Relatório"} - ${caption ?? headerText(columns[0]?.header)}`}
            rotulo="Exportar"
            contexto={contextoSaida}
            colunas={visibleColumns.map((column) => headerText(column.header))}
            observacoes={[exportObservacoes, resumo ? [totais.label,...(totais.itens??[]).map(item=>`${item.rotulo}: ${item.valor}`)].join(" · ") : undefined].filter(Boolean).join("\n")}
            snapshotExportacao={sorted}
            quantidade={sorted.length}
            obterLinhasExcel={() => linhasExportacaoRelatorio(sorted, visibleColumns, true)}
            obterLinhas={() => linhasExportacaoRelatorio(sorted, visibleColumns)}
          /> : null}
          {temControles && <TableControls key={identidadePreferencia}
            pronto={preferenciasProntas}
            atual={{ density, ordemColunas, visibleColumnIds, larguras }}
            padrao={{ density: padraoVisual.density, ordemColunas: padraoVisual.ordemColunas, visibleColumnIds: padraoVisual.visibleColumnIds, larguras: padraoVisual.larguras }}
            columns={columns.map(column => ({ id: column.id, label: headerText(column.header), required: column.required, fixed: column.fixed }))}
            onApply={preferencias.aplicarVisualizacao}
          />}
          {acoesExtras}
        </ReportToolbar>
        ); return barra?.slot ? createPortal(conteudo, barra.slot) : conteudo; })()}
      {(preferencias.status === "erro-leitura" || preferencias.status === "erro-gravacao" || preferencias.status === "conflito" || preferencias.status === "salvando") && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{preferencias.status === "erro-leitura" ? "Preferências indisponíveis. Alterações não serão salvas nesta sessão." : preferencias.status === "conflito" ? "Preferências alteradas em outra sessão. Suas alterações locais não foram salvas." : preferencias.status === "salvando" ? "Salvando preferências…" : "Preferências não salvas."}</span>
          {preferencias.status !== "salvando" && <Button type="button" variant="ghost" size="sm" onClick={preferencias.tentarNovamente}>{preferencias.status === "conflito" ? "Recarregar e descartar alterações locais" : "Tentar novamente"}</Button>}
        </div>
      )}
      {sort && ordenacaoOculta && <div className="no-print flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span role="status">Ordenado por coluna oculta: {headerText(colunaOrdenacao?.header)} · {sort.descending ? "decrescente" : "crescente"}</span><Button type="button" variant="ghost" size="sm" disabled={!preferenciasProntas} onClick={()=>setSort(null)}>Limpar ordenação</Button></div>}
      {listaDisponivel && modoLista && <section aria-label={caption ?? `Lista de ${label}`} className="min-w-0">
        <div className="no-print flex flex-wrap items-center gap-2 pb-2">
          <select disabled={!preferenciasProntas} aria-label="Ordenar lista por" className="min-h-11 min-w-0 max-w-full rounded-md border bg-background px-2 text-base sm:text-sm" value={colunaOrdenacao?.id ?? ""} onChange={e => {setSort(e.target.value ? {id:e.target.value,descending:false} : null);}}>
            <option value="">Ordem padrão</option>
            {ordenacaoOculta && colunaOrdenacao && <option value={colunaOrdenacao.id}>{headerText(colunaOrdenacao.header)} (oculta)</option>}
            {visibleColumns.filter(c => c.value).map(c => <option key={c.id} value={c.id}>{headerText(c.header)}</option>)}
          </select>
          {sort && colunaOrdenacao && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => {setSort({...sort,descending:!sort.descending});}}>{sort.descending ? "Decrescente" : "Crescente"}</Button>}
        </div>
        {rows.length ? <ul className="divide-y divide-linha">{rows.map((registro,rowIndex) => {
          const row = registro.original;
          const chave = rowKey(row,registro.index);
          return <li key={chave} className="min-w-0 py-2">
            <dl className="grid min-w-0 gap-x-3 gap-y-1.5 sm:grid-cols-2">
              {visibleColumns.map(column => <div key={column.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-baseline gap-2 text-xs">
                <dt className="text-muted-foreground [overflow-wrap:anywhere]">{headerText(column.header)}</dt>
                <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{column.cell(row,rowIndex)}</dd>
              </div>)}
            </dl>
            {renderDetalhe && <Button type="button" variant="ghost" size="sm" className="no-print mt-1 min-h-11" aria-haspopup="dialog" disabled={!preferenciasProntas} data-detail-trigger="" onClick={evento => abrirDetalhe(chave,evento.currentTarget)}>Abrir detalhe</Button>}
          </li>;
        })}</ul> : <FeedbackState variant="empty" title="Nenhum resultado" description="Ajuste os filtros." compact />}
      </section>}
      {!modoLista && <div className="min-w-0">
      <ReportTableFrame label={caption ?? `Tabela de ${label}`}>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <TableHeader className="bg-superficie-baixa">
          <TableRow className="hover:bg-superficie-baixa">
            {renderDetalhe && detalhePrimeiraColuna ? (
              <TableHead
                scope="col"
                className={cn("w-12 px-1 sm:w-8 sm:any-pointer-coarse:w-[3.25rem]", stickyFirst && "sticky left-0 z-20 bg-superficie-baixa")}
                aria-label="Detalhe"
              />
            ) : null}
            {visibleColumns.map((column, index) => (
              <TableHead
                key={column.id}
                scope="col"
                className={cn(classes(column, index, true), "relative", temControles && "pr-7")}
                style={estiloColuna(column.id)}
                aria-sort={
                  sort?.id === column.id
                    ? sort.descending
                      ? "descending"
                      : "ascending"
                    : column.value
                      ? "none"
                      : undefined
                }
              >
                {column.value ? (
                  <button
                    type="button"
                    disabled={!preferenciasProntas}
                    className="group report-table-sort min-h-11 w-full cursor-pointer text-inherit sm:min-h-6 any-pointer-coarse:min-h-11 [text-align:inherit] focus-visible:outline-2 focus-visible:outline-primary"
                    onClick={() => {
                      setSort({
                        id: column.id,
                        descending:
                          sort?.id === column.id ? !sort.descending : false,
                      });
                    }}
                  >
                    {column.header}
                    <span
                      aria-hidden="true"
                      className={cn("report-table-sort-icon ml-1", sort?.id === column.id ? "text-foreground" : "text-muted-foreground")}
                    >
                      {sort?.id === column.id
                        ? sort.descending
                          ? "↓"
                          : "↑"
                        : "↕"}
                    </span>
                  </button>
                ) : (
                  column.header
                )}
                {temControles && preferenciasProntas && (
                  <span
                    role="separator"
                    aria-orientation="vertical"
                    aria-label={`Largura de ${headerText(column.header)}`}
                    aria-valuemin={MIN_LARGURA}
                    aria-valuemax={MAX_LARGURA}
                    aria-valuenow={larguraColuna(column.id)}
                    aria-valuetext={larguraColuna(column.id) === undefined ? "Largura automática" : `${larguraColuna(column.id)} pixels`}
                    tabIndex={0}
                    title="Arraste ou use as setas para ajustar a largura"
                    className="no-print absolute inset-y-0 right-0 z-30 flex w-6 cursor-col-resize touch-none select-none items-center justify-center rounded-sm after:h-4 after:w-px after:bg-muted-foreground hover:bg-primary/15 hover:after:bg-primary focus-visible:bg-primary/15 focus-visible:outline-2 focus-visible:outline-ring"
                    onPointerDown={event => {
                      if (event.button !== 0 || !event.isPrimary) return;
                      event.preventDefault();
                      const largura = event.currentTarget.parentElement!.getBoundingClientRect().width;
                      gesto.current = { identidade: identidadePreferencia, id: column.id, ponteiro: event.pointerId, x: event.clientX, largura };
                      event.currentTarget.setPointerCapture(event.pointerId);
                      setArraste({ identidade: identidadePreferencia, id: column.id, largura: limitarLargura(largura) });
                    }}
                    onPointerMove={event => {
                      const g = gesto.current;
                      if (!g || g.ponteiro !== event.pointerId || g.identidade !== identidadePreferencia || g.id !== column.id) return;
                      setArraste({ identidade: g.identidade, id: g.id, largura: limitarLargura(g.largura + event.clientX - g.x) });
                    }}
                    onPointerUp={event => {
                      const g = gesto.current;
                      if (!g || g.ponteiro !== event.pointerId || g.id !== column.id) return;
                      gesto.current = null;
                      setArraste(null);
                      if (g.identidade === identidadePreferencia) setLarguras(atual => ({ ...atual, [g.id]: limitarLargura(g.largura + event.clientX - g.x) }));
                    }}
                    onLostPointerCapture={event => {
                      if (gesto.current?.ponteiro === event.pointerId) { gesto.current = null; setArraste(null); }
                    }}
                    onPointerCancel={event => {
                      if (gesto.current?.ponteiro === event.pointerId) { gesto.current = null; setArraste(null); }
                    }}
                    onKeyDown={event => {
                      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                      event.preventDefault();
                      const largura = larguras[column.id] ?? event.currentTarget.parentElement!.getBoundingClientRect().width;
                      const passo = event.shiftKey ? 32 : 16;
                      const proxima = event.key === "Home" ? MIN_LARGURA : event.key === "End" ? MAX_LARGURA : largura + (event.key === "ArrowRight" ? passo : -passo);
                      setLarguras(atual => ({ ...atual, [column.id]: limitarLargura(proxima) }));
                    }}
                  />
                )}
              </TableHead>
            ))}
            {renderDetalhe && !detalhePrimeiraColuna ? <TableHead scope="col" aria-label="Detalhe" className="w-12 px-1 sm:w-8 sm:any-pointer-coarse:w-[3.25rem]" /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((registro, rowIndex) => {
              const row = registro.original;
              const chave = rowKey(row, registro.index);
              const aberta = Object.hasOwn(detalhesAbertos, chave) ? detalhesAbertos[chave] : modoDetalhe === "aberto";
              const emDialog = detalheEm === "dialog";
              const abrir = (acionador?:HTMLElement|null) => (emDialog ? abrirDetalhe(chave,acionador) : setDetalhesAbertos((atual) => ({ ...atual, [chave]: !(Object.hasOwn(atual, chave) ? atual[chave] : modoDetalhe === "aberto") })));
              return (
              <Fragment key={chave}>
              <TableRow
                className={emDialog && renderDetalhe ? "cursor-pointer transition-colors duration-150" : undefined}
                onClick={emDialog && renderDetalhe ? (evento) => {
                  if (evento.target instanceof Element && evento.target.closest("button, a, input, select, textarea, summary, label, [role=button], [role=link], [contenteditable=true]")) return;
                  abrir(evento.currentTarget.querySelector<HTMLButtonElement>("[data-detail-trigger]"));
                } : undefined}

              >
                {renderDetalhe && detalhePrimeiraColuna ? (
                  <TableCell className={cn("w-12 px-1 sm:w-8 sm:any-pointer-coarse:w-[3.25rem]", stickyFirst && "sticky left-0 z-10 bg-background")}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-11 p-0 sm:size-6 any-pointer-coarse:size-11"
                      data-detail-trigger=""
                      disabled={emDialog && !preferenciasProntas}
                      aria-expanded={emDialog ? undefined : aberta}
                      aria-haspopup={emDialog ? "dialog" : undefined}
                      aria-label={emDialog ? "Abrir detalhe" : aberta ? "Recolher itens" : "Ver itens"}
                      title={emDialog ? "Abrir detalhe" : aberta ? "Recolher itens" : "Ver itens"}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrir(evento.currentTarget);
                      }}
                    >
                      {emDialog ? <ArrowUpRight className="size-4" aria-hidden/> : <ChevronDown className={cn("size-3.5 motion-safe:transition-transform", aberta && "rotate-180")} aria-hidden/>}
                    </Button>
                  </TableCell>
                ) : null}
                {visibleColumns.map((column, index) => (
                  <TableCell key={column.id} style={estiloColuna(column.id)} className={cn(classes(column, index), larguraColuna(column.id) !== undefined && "overflow-hidden whitespace-normal [overflow-wrap:anywhere]")}>
                    {column.cell(row, rowIndex)}
                  </TableCell>
                ))}
                {renderDetalhe && !detalhePrimeiraColuna ? (
                  <TableCell className="w-12 px-1 sm:w-8 sm:any-pointer-coarse:w-[3.25rem]">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-11 p-0 sm:size-6 any-pointer-coarse:size-11"
                      data-detail-trigger=""
                      disabled={emDialog && !preferenciasProntas}
                      aria-expanded={emDialog ? undefined : aberta}
                      aria-haspopup={emDialog ? "dialog" : undefined}
                      aria-label={emDialog ? "Abrir detalhe" : aberta ? "Recolher detalhe" : "Expandir detalhe"}
                      title={emDialog ? "Abrir detalhe" : aberta ? "Recolher detalhe" : "Expandir detalhe"}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrir(evento.currentTarget);
                      }}
                    >
                      {emDialog ? <ArrowUpRight className="size-4" aria-hidden/> : <ChevronDown className={cn("size-3.5 motion-safe:transition-transform", aberta && "rotate-180")} aria-hidden/>}
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
              {renderDetalhe && !emDialog && aberta ? (
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableCell colSpan={visibleColumns.length + 1} className="p-0">
                    {renderDetalhe(row)}
                  </TableCell>
                </TableRow>
              ) : null}
              </Fragment>
              );
            })
          ) : <TableEmptyState
            colSpan={visibleColumns.length + (renderDetalhe ? 1 : 0)}
            title="Nenhum resultado"
            description="Ajuste os filtros."
          />}
        </TableBody>
      </ReportTableFrame>
      </div>}
      {totais && (!pagination || (totais.itens?.length ?? 0) > 0) ? (
        (() => {
          const r = totais;
          return (
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-2 px-2 py-2 text-xs">
              <span className="text-xs font-medium text-muted-foreground">
                Total do recorte
              </span>
              {!pagination && <span className="num font-medium text-foreground">{r.label}</span>}
              {(r.itens ?? []).map((item) => (
                <span key={item.rotulo} className="flex min-w-0 flex-wrap items-baseline gap-1">
                  <span className="text-muted-foreground">{item.rotulo}</span>
                  <strong className="num font-semibold text-foreground">{item.valor}</strong>
                </span>
              ))}
            </div>
          );
        })()
      ) : null}
      {renderDetalhe && (detalheEm === "dialog" || (listaDisponivel && modoLista)) ? (
        <DetailDialog
          aberto={linhaDetalhe !== undefined}
          onOpenChange={(aberto) => {
            if (!aberto) setSelecaoDetalhe(null);
          }}
          titulo={linhaDetalhe ? (tituloDetalhe?.(linhaDetalhe) ?? "Detalhe") : "Detalhe"}
          meta={linhaDetalhe ? metaDetalhe?.(linhaDetalhe) : null}
        >
          <div className="p-3">{linhaDetalhe ? renderDetalhe(linhaDetalhe) : null}</div>
        </DetailDialog>
      ) : null}
      {pagination ? (
        <TablePagination
          paginaAtual={safePage}
          totalItens={data.length}
          itensPorPagina={size}
          onPaginaChange={setPage}
          disabled={chaveCarregada !== identidadePreferencia}
          onItensPorPaginaChange={setSize}
          labelItens={label}
          className={preencherAltura ? "lg:mt-auto lg:border-t lg:border-linha" : undefined}
        />
      ) : null}
    </div>
  );
}
