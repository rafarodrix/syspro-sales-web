"use client";

import { Fragment, isValidElement, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Settings2, ArrowUp, ArrowDown } from "lucide-react";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TablePagination } from "@/components/table-pagination";
import { paginarRegistros, tamanhoPaginaValido, TAMANHO_PAGINA_PADRAO } from "@/lib/pagination";
import { TableEmptyState } from "@/components/table-empty-state";
import { authClient } from "@/lib/auth-client";
import { carregarPreferenciaTabela, salvarPreferenciaTabela } from "@/app/actions/table-preferences";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Drawer } from "@/components/ui/drawer";
import { ExportarVisao } from "./exportar-visao";
import { useReportContext } from "./report-context";
import { ReportToolbar } from "./report-toolbar";
import { useBarraRelatorio } from "./report-barra";
import { formatarMoeda, formatarPercentual } from "@/lib/formatters";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

const MIN_LARGURA = 80;
const MAX_LARGURA = 720;
function limitarLargura(valor: number) {
  return Math.max(MIN_LARGURA, Math.min(MAX_LARGURA, Math.round(valor)));
}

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
      className="w-full min-w-0 overflow-x-auto overscroll-x-contain border-b border-linha focus-visible:outline-2 focus-visible:outline-primary print:overflow-visible"
    >
      <table className="w-full border-separate border-spacing-0 text-xs">
        {children}
      </table>
    </div>
  );
}

export interface ReportColumn<T> {
  id: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  value?: (row: T) => string | number | null | undefined;
  exportValue?: (row: T) => string | number;
  kind?: "name" | "number" | "currency" | "percent" | "date" | "month";
  className?: string;
}

/** Sorting uses source values, never formatted currency or rendered markup. */
export function ReportTable<T>({
  data,
  columns,
  rowKey,
  label = "registros",
  caption,
  preferenceId,
  stickyFirst = false,
  pagination = true,
  showExport = true,
  controlesTabela = false,
  hiddenColumnIds = [],
  ordenacaoInicial = null,
  exportObservacoes,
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
}: {
  data: T[];
  columns: ReportColumn<T>[];
  rowKey: (row: T, index: number) => string;
  label?: string;
  caption?: string;
  /** Identidade estável para tabelas fora de ReportContext. */
  preferenceId?: string;
  stickyFirst?: boolean;
  pagination?: boolean;
  showExport?: boolean;
  controlesTabela?: boolean;
  /** Colunas secundárias inicialmente ocultas; preferências explícitas prevalecem. */
  hiddenColumnIds?: string[];
  ordenacaoInicial?: { id: string; descending: boolean } | null;
  exportObservacoes?: string;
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
  /** Onde o detalhe aparece: expandindo a linha (padrão) ou em drawer lateral. */
  detalheEm?: "linha" | "drawer";
  /** Título do drawer de detalhe. */
  tituloDetalhe?: (row: T) => React.ReactNode;
  /** Linha de contexto sob o título do drawer. */
  metaDetalhe?: (row: T) => React.ReactNode;
}) {
  const report = useReportContext();
  const barra = useBarraRelatorio();
  const { data: session } = authClient.useSession();
  const usuarioId = session?.user.id;
  const [detalhesAbertos, setDetalhesAbertos] = useState<Record<string, boolean>>({});
  const [chaveDrawer, setChaveDrawer] = useState<string | null>(null);
  const [sort, setSort] = useState<{ id: string; descending: boolean } | null>(
    ordenacaoInicial,
  );
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(TAMANHO_PAGINA_PADRAO);
  const [density, setDensity] = useState<"compacta" | "confortavel">("confortavel");
  const [visibleColumnIds, setVisibleColumnIds] = useState<string[]>(() => columns.filter(column => !hiddenColumnIds.includes(column.id)).map(column => column.id));
  const [ordemColunas, setOrdemColunas] = useState<string[]>(() => columns.map(c => c.id));
  const [larguras, setLarguras] = useState<Record<string, number>>({});
  const [arraste, setArraste] = useState<{ identidade: string; id: string; largura: number } | null>(null);
  const gesto = useRef<{ identidade: string; id: string; ponteiro: number; x: number; largura: number } | null>(null);
  const [chaveCarregada, setChaveCarregada] = useState<string | null>(null);
  const preferenceKey = report
    ? `syspro:report-table:v3:${report.preferenceScope}:${preferenceId ?? caption ?? label}`
    : preferenceId && usuarioId ? `syspro:report-table:v4:${JSON.stringify([usuarioId, preferenceId])}` : null;
  const columnIdsKey = JSON.stringify(columns.map((column) => column.id));
  const identidadePreferencia = JSON.stringify([usuarioId, preferenceKey, caption ?? label, columnIdsKey, [...hiddenColumnIds].sort()]);
  const idsPadrao = columns.filter(column => !hiddenColumnIds.includes(column.id)).map(column => column.id);
  const visibilidadePadrao = idsPadrao.length ? idsPadrao : columns.map(column => column.id);

  const [persistenciaAtiva, setPersistenciaAtiva] = useState(false);
  const ultimoEstado = useRef<{ identidade: string; json: string | null } | null>(null);
  const filaGravacao = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let ativo = true;
    async function carregar() {
      let persistir = false;
      try {
        // Aguarda as gravações iniciadas nesta instância antes de reler a tabela.
        await filaGravacao.current;
        const resposta = preferenceKey && usuarioId
          ? await carregarPreferenciaTabela(usuarioId, preferenceKey)
          : { ok: false as const };
        if (!ativo) return;
        persistir = resposta.ok;
        const saved = resposta.ok ? resposta.configuracao : null;
        setSort(saved?.sort === null ? null : saved?.sort && typeof saved.sort.descending === "boolean" && columns.some(column => column.id === saved.sort?.id && typeof column.value === "function") ? saved.sort : ordenacaoInicial);
        setSize(tamanhoPaginaValido(saved?.size));
        setDensity(saved?.density === "compacta" ? "compacta" : "confortavel");
        setPage(1);
        setChaveDrawer(null);
        setDetalhesAbertos({});
        const ids = columns.map(c => c.id);
        const ordem = Array.isArray(saved?.ordemColunas) ? saved.ordemColunas.filter(id => ids.includes(id)) : [];
        setOrdemColunas([...new Set([...ordem, ...ids])]);
        setLarguras(Object.fromEntries(ids.flatMap(id => {
          const largura = saved?.larguras && Object.hasOwn(saved.larguras, id) ? saved.larguras[id] : undefined;
          return typeof largura === "number" && Number.isFinite(largura) ? [[id, limitarLargura(largura)]] : [];
        })));
        const escondidas = Array.isArray(saved?.hiddenColumnIds) ? saved.hiddenColumnIds.filter((id) =>
          columns.some((column) => column.id === id),
        ) : hiddenColumnIds;
        const visiveis = columns.filter(column => !escondidas.includes(column.id)).map(column => column.id);
        setVisibleColumnIds(visiveis.length ? visiveis : columns.map(column => column.id));
      } catch {
        if (!ativo) return;
        setSort(ordenacaoInicial);
        setSize(TAMANHO_PAGINA_PADRAO);
        setDensity("confortavel");
        setPage(1);
        setChaveDrawer(null);
        setDetalhesAbertos({});
        setVisibleColumnIds(visibilidadePadrao);
        setOrdemColunas(columns.map(c => c.id));
        setLarguras({});
      } finally {
        if (ativo) {
          ultimoEstado.current = { identidade: identidadePreferencia, json: null };
          setPersistenciaAtiva(persistir);
          setChaveCarregada(identidadePreferencia);
        }
      }
    }
    void carregar();
    return () => { ativo = false; };
  // A identidade das colunas controla a leitura, não o array recriado pelo React.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferenceKey, identidadePreferencia, usuarioId]);

  useEffect(() => {
    if (!preferenceKey || !usuarioId || !persistenciaAtiva || chaveCarregada !== identidadePreferencia) return;
    const configuracao = {
      sort, size, density, ordemColunas, larguras,
      hiddenColumnIds: (JSON.parse(columnIdsKey) as string[]).filter(id => !visibleColumnIds.includes(id)),
    };
    const json = JSON.stringify(configuracao);
    const anterior = ultimoEstado.current;
    if (anterior?.identidade !== identidadePreferencia || anterior.json === null) {
      ultimoEstado.current = { identidade: identidadePreferencia, json };
      return;
    }
    if (anterior.json === json) return;
    ultimoEstado.current = { identidade: identidadePreferencia, json };
    filaGravacao.current = filaGravacao.current.then(async () => {
      try {
        if (!await salvarPreferenciaTabela(usuarioId, preferenceKey, configuracao)) throw new Error("Preferência não salva");
      } catch {
        toast.error("Não foi possível salvar as preferências da tabela.");
      }
    });
  }, [chaveCarregada, density, preferenceKey, identidadePreferencia, size, sort, visibleColumnIds, columnIdsKey, ordemColunas, larguras, usuarioId, persistenciaAtiva]);

  const idsAtuais = chaveCarregada === identidadePreferencia ? visibleColumnIds : visibilidadePadrao;
  const ordemAtual = chaveCarregada === identidadePreferencia ? ordemColunas : columns.map(c => c.id);
  const colunasOrdenadas = [...columns].sort((a, b) => ordemAtual.indexOf(a.id) - ordemAtual.indexOf(b.id));
  const selecionadas = colunasOrdenadas.filter(column => idsAtuais.includes(column.id));
  const visibleColumns = selecionadas.length ? selecionadas : columns;
  const preferenciasProntas = chaveCarregada === identidadePreferencia;
  function larguraColuna(id: string) {
    if (!preferenciasProntas) return undefined;
    return arraste?.identidade === identidadePreferencia && arraste.id === id ? arraste.largura : larguras[id];
  }
  function estiloColuna(id: string) {
    const width = larguraColuna(id);
    return width === undefined ? undefined : { width, minWidth: width, maxWidth: width };
  }
  const podeExportar = preferenciasProntas && showExport && Boolean(report) && visibleColumns.every(column => column.value);
  const temControles = Boolean(report) || controlesTabela;
  const temBarra = Boolean(acoes || acoesExtras || podeExportar || temControles);
  const sorted = useMemo(() => {
    const value = columns.find((column) => column.id === sort?.id)?.value;
    if (!value || !sort) return data;
    return [...data].sort((a, b) => {
      const av = value(a),
        bv = value(b);
      if (av == null) return bv == null ? 0 : 1;
      if (bv == null) return -1;
      const result =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), "pt-BR", { numeric: true });
      return sort.descending ? -result : result;
    });
  }, [data, columns, sort]);
  const recorte = useMemo(() => paginarRegistros(sorted, page, size), [sorted, page, size]);
  const totais = useMemo(() => sorted.length && resumo ? resumo(sorted) : null, [sorted, resumo]);
  useEffect(() => {
    if (page === recorte.pagina) return;
    let ativo = true;
    queueMicrotask(() => { if (ativo) setPage(atual => atual === page ? recorte.pagina : atual); });
    return () => { ativo = false; };
  }, [page, recorte.pagina]);
  const safePage = recorte.pagina;
  const rows = pagination ? recorte.registros : sorted;
  const linhaDrawer = chaveDrawer === null ? undefined : rows.find((row,index) => rowKey(row,index) === chaveDrawer);
  function classes(
    column: ReportColumn<T>,
    index: number,
    header = false,
  ) {
    return cn(
      "px-2 py-2 tabular-nums sm:px-2.5",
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
          ? `sm:sticky ${renderDetalhe && detalhePrimeiraColuna ? "sm:left-8" : "sm:left-0"} z-20 bg-background border-r border-linha`
          : `sm:sticky ${renderDetalhe && detalhePrimeiraColuna ? "sm:left-8" : "sm:left-0"} z-10 bg-background border-r border-linha`),
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {caption && <h3 className="min-w-0 break-words text-sm font-semibold text-foreground">{caption}</h3>}
      {temBarra && (() => { const conteudo = (
        <ReportToolbar acoes={acoes}>
          {podeExportar && report ? <ExportarVisao
              extras={exportExtras}
            titulo={`${report.titulo} - ${caption ?? headerText(columns[0]?.header)}`}
            rotulo="Exportar"
            contexto={report.contexto}
            colunas={visibleColumns.map((column) => headerText(column.header))}
            observacoes={exportObservacoes}
            quantidade={sorted.length}
            obterLinhas={() => sorted.map((row) =>
              visibleColumns.map((column) => {
                if (column.exportValue) return column.exportValue(row);
                const value = column.value!(row);
                return value == null
                  ? "—"
                  : column.kind === "currency" && typeof value === "number"
                    ? formatarMoeda(value)
                    : column.kind === "percent" && typeof value === "number"
                      ? formatarPercentual(value, 2)
                      : column.kind === "date" &&
                          typeof value === "string" &&
                          /^\d{4}-\d{2}-\d{2}$/.test(value)
                        ? formatarDataInputParaBR(value)
                        : value;
              }),
            )}
          /> : null}
          {temControles ? <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9 text-xs" aria-label="Preferências da tabela" disabled={!preferenciasProntas}>
                  <Settings2 className="size-3.5" aria-hidden /> <span>Visualização</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw_-_2rem)]">
                <DropdownMenuLabel>Densidade</DropdownMenuLabel>
                <DropdownMenuCheckboxItem checked={density === "compacta"} onCheckedChange={checked => setDensity(checked ? "compacta" : "confortavel")} onSelect={evento => evento.preventDefault()}>Compacta</DropdownMenuCheckboxItem>
                <DropdownMenuCheckboxItem checked={density === "confortavel"} onCheckedChange={checked => setDensity(checked ? "confortavel" : "compacta")} onSelect={evento => evento.preventDefault()}>Confortável</DropdownMenuCheckboxItem>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Colunas · {visibleColumns.length} de {columns.length}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={evento => { evento.preventDefault(); setVisibleColumnIds(visibilidadePadrao); setOrdemColunas(columns.map(c => c.id)); setLarguras({}); setSort(ordenacaoInicial); setSize(TAMANHO_PAGINA_PADRAO); setDensity("confortavel"); setPage(1); }}>
                  Restaurar padrão da tabela
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {colunasOrdenadas.map(column => {
                  const checked = visibleColumns.some(item => item.id === column.id);
                  return <DropdownMenuCheckboxItem key={column.id} checked={checked} disabled={checked && visibleColumns.length === 1}
                    onSelect={evento => evento.preventDefault()}
                    onCheckedChange={marcado => setVisibleColumnIds(current => {
                      const idsValidos = (chaveCarregada === identidadePreferencia ? current : visibilidadePadrao).filter(id => columns.some(item => item.id === id));
                      const base = idsValidos.length ? idsValidos : columns.map(item => item.id);
                      if (marcado) return [...new Set([...base, column.id])];
                      return base.length <= 1 ? base : base.filter(id => id !== column.id);
                    })}>
                    {headerText(column.header)}
                  </DropdownMenuCheckboxItem>;
                })}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Ordem das colunas</DropdownMenuLabel>
                {colunasOrdenadas.map((column, index) => (
                  <Fragment key={column.id}>
                    <DropdownMenuItem disabled={index === 0} onSelect={evento => { evento.preventDefault(); setOrdemColunas(atual => { const ordem = [...atual]; const i = ordem.indexOf(column.id); if (i > 0) [ordem[i-1], ordem[i]] = [ordem[i], ordem[i-1]]; return ordem; }); }}>
                      <ArrowUp aria-hidden className="size-3.5" /> Antecipar {headerText(column.header)}
                    </DropdownMenuItem>
                    <DropdownMenuItem disabled={index === colunasOrdenadas.length - 1} onSelect={evento => { evento.preventDefault(); setOrdemColunas(atual => { const ordem = [...atual]; const i = ordem.indexOf(column.id); if (i >= 0 && i < ordem.length - 1) [ordem[i], ordem[i+1]] = [ordem[i+1], ordem[i]]; return ordem; }); }}>
                      <ArrowDown aria-hidden className="size-3.5" /> Adiar {headerText(column.header)}
                    </DropdownMenuItem>
                  </Fragment>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </> : null}
          {acoesExtras}
        </ReportToolbar>
        ); return barra?.slot ? createPortal(conteudo, barra.slot) : conteudo; })()}
      <ReportTableFrame label={caption ?? `Tabela de ${label}`}>
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <TableHeader className="bg-[var(--superficie-baixa)]">
          <TableRow>
            {renderDetalhe && detalhePrimeiraColuna ? (
              <TableHead
                scope="col"
                className={cn("w-12 px-1 sm:w-8", stickyFirst && "sticky left-0 z-20 bg-background")}
                aria-label="Detalhe"
              />
            ) : null}
            {visibleColumns.map((column, index) => (
              <TableHead
                key={column.id}
                scope="col"
                className={cn(classes(column, index, true), "relative", temControles && "pr-4")}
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
                    className="group report-table-sort min-h-11 w-full cursor-pointer text-inherit sm:min-h-6 [text-align:inherit] focus-visible:outline-2 focus-visible:outline-primary"
                    onClick={() => {
                      setSort({
                        id: column.id,
                        descending:
                          sort?.id === column.id ? !sort.descending : false,
                      });
                      setPage(1);
                    }}
                  >
                    {column.header}
                    <span
                      aria-hidden="true"
                      className={cn("report-table-sort-icon ml-1", sort?.id === column.id ? "text-foreground" : "text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-within:opacity-100")}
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
                    tabIndex={0}
                    title="Arraste ou use as setas para ajustar a largura"
                    className="no-print absolute inset-y-0 right-0 z-30 w-3 cursor-col-resize touch-none select-none hover:bg-primary/15 focus-visible:bg-primary/15 focus-visible:outline-2 focus-visible:outline-primary"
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
                      const largura = event.currentTarget.parentElement!.getBoundingClientRect().width;
                      const proxima = event.key === "Home" ? MIN_LARGURA : event.key === "End" ? MAX_LARGURA : largura + (event.key === "ArrowRight" ? 16 : -16);
                      setLarguras(atual => ({ ...atual, [column.id]: limitarLargura(proxima) }));
                    }}
                  />
                )}
              </TableHead>
            ))}
            {renderDetalhe && !detalhePrimeiraColuna ? <TableHead scope="col" aria-label="Detalhe" className="w-12 px-1 sm:w-8" /> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((row, rowIndex) => {
              const chave = rowKey(row, rowIndex);
              const aberta = Object.hasOwn(detalhesAbertos, chave) ? detalhesAbertos[chave] : modoDetalhe === "aberto";
              const emDrawer = detalheEm === "drawer";
              const abrir = () => (emDrawer ? setChaveDrawer(chave) : setDetalhesAbertos((atual) => ({ ...atual, [chave]: !(Object.hasOwn(atual, chave) ? atual[chave] : modoDetalhe === "aberto") })));
              return (
              <Fragment key={chave}>
              <TableRow
                className={emDrawer && renderDetalhe ? "cursor-pointer transition-colors duration-150" : undefined}
                onClick={emDrawer && renderDetalhe ? (evento) => {
                  if (evento.target instanceof Element && evento.target.closest("button, a, input, select, textarea, [role=button]")) return;
                  abrir();
                } : undefined}

              >
                {renderDetalhe && detalhePrimeiraColuna ? (
                  <TableCell className={cn("w-12 px-1 sm:w-8", stickyFirst && "sticky left-0 z-10 bg-background")}>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-11 p-0 sm:size-6"
                      aria-expanded={emDrawer ? undefined : aberta}
                      aria-haspopup={emDrawer ? "dialog" : undefined}
                      aria-label={emDrawer ? "Abrir detalhe" : aberta ? "Recolher itens" : "Ver itens"}
                      title={emDrawer ? "Abrir detalhe" : aberta ? "Recolher itens" : "Ver itens"}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrir();
                      }}
                    >
                      <ChevronDown className={cn("size-3.5 motion-safe:transition-transform", aberta && "rotate-180")} />
                    </Button>
                  </TableCell>
                ) : null}
                {visibleColumns.map((column, index) => (
                  <TableCell key={column.id} style={estiloColuna(column.id)} className={cn(classes(column, index), density === "compacta" && "py-1", larguraColuna(column.id) !== undefined && "overflow-hidden whitespace-normal [overflow-wrap:anywhere]")}>
                    {column.cell(row, rowIndex)}
                  </TableCell>
                ))}
                {renderDetalhe && !detalhePrimeiraColuna ? (
                  <TableCell className="w-12 px-1 sm:w-8">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="size-11 p-0 sm:size-6"
                      aria-expanded={emDrawer ? undefined : aberta}
                      aria-haspopup={emDrawer ? "dialog" : undefined}
                      aria-label={emDrawer ? "Abrir detalhe" : aberta ? "Recolher detalhe" : "Expandir detalhe"}
                      title={emDrawer ? "Abrir detalhe" : aberta ? "Recolher detalhe" : "Expandir detalhe"}
                      onClick={(evento) => {
                        evento.stopPropagation();
                        abrir();
                      }}
                    >
                      <ChevronDown className={cn("size-3.5 transition-transform", aberta && "rotate-180")} />
                    </Button>
                  </TableCell>
                ) : null}
              </TableRow>
              {renderDetalhe && !emDrawer && aberta ? (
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
            title="Nenhum registro neste recorte"
            description="Ajuste a busca ou os filtros aplicados nesta visão."
          />}
        </TableBody>
      </ReportTableFrame>
      {totais ? (
        (() => {
          const r = totais;
          return (
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-4 gap-y-2 px-2 py-2 text-xs">
              <span className="text-xs font-medium text-muted-foreground">
                Total do recorte
              </span>
              <span className="num font-medium text-foreground">
                {r.label}
              </span>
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
      {renderDetalhe && detalheEm === "drawer" ? (
        <Drawer
          aberto={linhaDrawer !== undefined}
          onOpenChange={(aberto) => {
            if (!aberto) setChaveDrawer(null);
          }}
          titulo={linhaDrawer ? (tituloDetalhe?.(linhaDrawer) ?? "Detalhe") : "Detalhe"}
          meta={linhaDrawer ? metaDetalhe?.(linhaDrawer) : null}
        >
          <div className="p-3">{linhaDrawer ? renderDetalhe(linhaDrawer) : null}</div>
        </Drawer>
      ) : null}
      {pagination ? (
        <TablePagination
          paginaAtual={safePage}
          totalItens={data.length}
          itensPorPagina={size}
          onPaginaChange={setPage}
          disabled={chaveCarregada !== identidadePreferencia}
          onItensPorPaginaChange={(value) => {
            setSize(tamanhoPaginaValido(value));
            setPage(1);
          }}
          labelItens={label}
        />
      ) : null}
    </div>
  );
}
