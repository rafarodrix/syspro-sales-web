"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { erroPeriodo } from "@/lib/periodo";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { ExportDropdown } from "@/components/export-dropdown";
import { FeedbackState } from "@/components/feedback-state";
import { GlossarioRelatorio, GUIAS_RELATORIOS } from "@/components/relatorio-guia";
import { ReportTable } from "./relatorios/report-table";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { SecaoTitulo } from "./relatorios/ui/secao-titulo";
import {
  DateRangeFilter,
  periodoUltimos7Dias,
  salvarPeriodoCookie,
  type Periodo,
} from "@/components/date-range-filter";
import { Badge } from "@/components/ui/badge";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { exportarParaCSV } from "@/lib/exportar-csv";
import {
  FILTROS_ATENDIMENTO,
  FILTROS_DOCUMENTO,
  FILTROS_LEGENDA,
  FILTROS_STATUS,
  ROTULO_SITUACAO_PEDIDO,
  formatarDuracaoMinutos,
  montarLinhasPedido,
  passaFiltroAtendimento,
  passaFiltroDocumento,
  passaFiltroLegenda,
  passaFiltroStatus,
  resumirPedidos,
  rotuloLegenda,
  situacaoPedido,
  type Etapa,
  type FiltroAtendimento,
  type FiltroDocumento,
  type FiltroLegenda,
  type FiltroStatus,
  type LinhaPedido,
  type PedidoSyspro,
  type SituacaoPedido,
  emLancamento,
  tipoDocumento,
} from "@/lib/pedidos";

const COLUNAS_EXPORTACAO_PEDIDOS = [
  "Data venda",
  "DAV",
  "Cliente",
  "Hora venda",
  "Separado",
  "Alerta separação (min)",
  "Saída para entrega",
  "Alerta saída (min)",
  "Fechamento",
  "Alerta fechamento (min)",
  "Ciclo até expedição (min)",
  "Entregador",
  "Situação",
] as const;

function horaCurta(hora: string | null): string {
  return hora ? hora.slice(0, 5) : "—";
}

/** 27/10/2026 → 27/10 (o ano fica no tooltip e na exportação). */
function dataCurta(data: string): string {
  const [, mes, dia] = data.split("-");
  return dia && mes ? `${dia}/${mes}` : (data ?? "—");
}

function dataLocalIso(data = new Date()): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

/** Cor do badge seguindo a legenda do Syspro. */
function badgeLegenda(status2: string) {
  const legenda = String(status2 ?? "").trim().toUpperCase();
  if (legenda === "ENTREGUE") return "default" as const;
  if (legenda === "DESISTENCIA") return "destructive" as const;
  if (legenda === "EM ENTREGA" || legenda === "SEPARADO") return "outline" as const;
  return "secondary" as const;
}

/** Hora da etapa com o tempo decorrido logo abaixo, colorido pelo limite. */
function CelulaHoraEtapa({ hora, etapa }: { hora: string | null; etapa: Etapa }) {
  const cor = etapa.minutos === null
    ? "text-muted-foreground"
    : etapa.emAndamento
      ? "text-atencao"
      : etapa.estourou
        ? "text-destructive font-semibold"
        : "text-positivo";
  return (
    <span className="flex flex-col leading-tight">
      <span className="font-mono text-[length:var(--texto-xs)]">{horaCurta(hora)}</span>
      <span className={`text-[length:var(--texto-xs)] ${cor}`} title={`Limite de ${etapa.limite} min`}>
        {etapa.minutos === null ? "—" : `${formatarDuracaoMinutos(etapa.minutos)}${etapa.emAndamento ? "…" : ""}`}
      </span>
    </span>
  );
}

export function EntregasView({
  empresaId,
  empresaNome,
  periodoInicial360,
}: {
  empresaId: string;
  empresaNome: string;
  periodoInicial360?: Periodo;
}) {
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoInicial360 ?? periodoUltimos7Dias());
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo | null>(null);
  const [linhas, setLinhas] = useState<LinhaPedido[]>([]);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [rotaNaoLiberada, setRotaNaoLiberada] = useState(false);
  const [busca, setBusca] = useState("");
  // Padrão operacional: a tela abre nos pedidos que ainda precisam de ação.
  const [status, setStatus] = useState<FiltroStatus>("aberto");
  const [legenda, setLegenda] = useState<FiltroLegenda>("todas");
  const [apenasEstourados, setApenasEstourados] = useState(false);
  // Padrão: só pedidos de venda (orçamento não é entrega).
  const [documento, setDocumento] = useState<FiltroDocumento>("pedido");
  const [atendimento, setAtendimento] = useState<FiltroAtendimento>("entrega");
  const [hoje, setHoje] = useState<string>(() => dataLocalIso());

  const consultaAtiva = useRef<AbortController | null>(null);
  const periodoInicial = useRef(periodo);

  const executarConsulta = useCallback(async (proximoPeriodo: Periodo, silenciosa = false) => {
    if (!empresaId) {
      toast.error("Selecione uma empresa.");
      return;
    }
    const erroDatas = erroPeriodo(proximoPeriodo);
    if (erroDatas) { toast.error(erroDatas); return; }
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setErro(null);
    setRotaNaoLiberada(false);
    try {
      const resposta = await fetch("/api/pedidos", {
        method: "POST",
        signal: controller.signal,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId,
          dtInicial: proximoPeriodo.inicial,
          dtFinal: proximoPeriodo.final,
          forcarAtualizacao: !silenciosa,
        }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        pedidos?: PedidoSyspro[];
        error?: string;
        rotaNaoLiberada?: boolean;
      };
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      if (!resposta.ok) {
        setRotaNaoLiberada(Boolean(dados.rotaNaoLiberada));
        throw new Error(dados.error || "Erro ao consultar os pedidos.");
      }
      if (!Array.isArray(dados.pedidos)) throw new Error("Resposta inválida dos pedidos.");
      const agora = new Date();
      const montadas = montarLinhasPedido(dados.pedidos, {
        agoraMinutos: agora.getHours() * 60 + agora.getMinutes(),
        hoje: dataLocalIso(agora),
      });
      setLinhas(montadas);
      setPeriodoConsultado({ ...proximoPeriodo });
      setHoje(dataLocalIso(agora));
      salvarPeriodoCookie(proximoPeriodo);
      if (!silenciosa) toast.success(`${montadas.length} pedido(s) no período.`);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setPeriodoConsultado(null);
      const mensagem = causa instanceof Error ? causa.message : "Erro ao consultar os pedidos.";
      setErro(mensagem);
      setLinhas([]);
      toast.error(mensagem);
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }, [empresaId]);

  useEffect(() => {
    // Schedule once per mounted company; Strict Mode cleanup cancels the initial scheduled call.
    const timer = setTimeout(() => { if (empresaId) void executarConsulta(periodoInicial.current, true); }, 0);
    return () => { clearTimeout(timer); consultaAtiva.current?.abort(); consultaAtiva.current = null; };
  }, [empresaId, executarConsulta]);

  function consultar(proximoPeriodo: Periodo = periodo) {
    return executarConsulta(proximoPeriodo);
  }

  const linhasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const prioridade: Record<SituacaoPedido, number> = {
      pendente: 0,
      "em-rota": 1,
      outro: 2,
      entregue: 3,
      cancelado: 4,
    };
    return linhas
      .filter((linha) => {
        if (!passaFiltroDocumento(linha, documento)) return false;
        if (!passaFiltroAtendimento(linha, atendimento)) return false;
        if (!passaFiltroStatus(linha, status)) return false;
        if (!passaFiltroLegenda(linha, legenda)) return false;
        if (
          apenasEstourados &&
          !linha.separacao.estourou &&
          !linha.saida.estourou &&
          !linha.fechamento.estourou
        ) {
          return false;
        }
        if (!termo) return true;
        return (
          linha.numero.toLowerCase().includes(termo) ||
          linha.cliente.toLowerCase().includes(termo) ||
          (linha.entregador ?? "").toLowerCase().includes(termo)
        );
      })
      .sort((a, b) => {
        const porSituacao = prioridade[situacaoPedido(a)] - prioridade[situacaoPedido(b)];
        if (porSituacao !== 0) return porSituacao;
        // Mais antigo primeiro: é quem está esperando há mais tempo.
        if (a.dataVenda !== b.dataVenda) return a.dataVenda < b.dataVenda ? -1 : 1;
        return (a.horaVenda ?? "").localeCompare(b.horaVenda ?? "");
      });
  }, [linhas, busca, status, legenda, apenasEstourados, documento, atendimento]);

  // Métricas do período não mudam com filtros operacionais da tabela.
  // Documento e atendimento definem o universo; status, busca e atrasos só refinam a lista.
  const linhasEscopo = useMemo(
    () =>
      linhas.filter(
        (linha) =>
          passaFiltroDocumento(linha, documento) &&
          passaFiltroAtendimento(linha, atendimento),
      ),
    [linhas, documento, atendimento],
  );
  const resumoPeriodo = useMemo(() => resumirPedidos(linhasEscopo, { hoje }), [linhasEscopo, hoje]);
  const totalLancamento = useMemo(
    () =>
      linhas.filter(
        (linha) =>
          passaFiltroDocumento(linha, documento) &&
          passaFiltroAtendimento(linha, atendimento) &&
          passaFiltroStatus(linha, "lancamento"),
      ).length,
    [linhas, documento, atendimento],
  );

  const filtrosAtivos =
    (busca.trim() ? 1 : 0) +
    (status !== "aberto" ? 1 : 0) +
    (legenda !== "todas" ? 1 : 0) +
    (apenasEstourados ? 1 : 0) +
    (documento !== "pedido" ? 1 : 0) +
    (atendimento !== "entrega" ? 1 : 0);

  function exportarCsv() {
    if (loading || erro || !periodoConsultado) return;
    if (linhasFiltradas.length === 0) {
      toast.error("Nada para exportar com os filtros atuais.");
      return;
    }
    const corpo = linhasFiltradas.map((linha) => [
      linha.dataVenda,
      linha.numero,
      linha.cliente,
      horaCurta(linha.horaVenda),
      horaCurta(linha.horaConferido),
      linha.separacao.minutos ?? "",
      horaCurta(linha.horaSaida),
      linha.saida.minutos ?? "",
      horaCurta(linha.horaFechamento),
      linha.fechamento.minutos ?? "",
      linha.totalExpedicao.minutos ?? "",
      linha.entregador ?? "",
      ROTULO_SITUACAO_PEDIDO[situacaoPedido(linha)],
    ]);
    const periodoTexto = `${periodoConsultado.inicial}_a_${periodoConsultado.final}`;
    exportarParaCSV(
      `entrega-${empresaNome.replace(/[^\w-]+/g, "-").toLowerCase()}-${periodoTexto}`,
      [...COLUNAS_EXPORTACAO_PEDIDOS],
      corpo,
    );
    toast.success(`${linhasFiltradas.length} pedido(s) exportado(s).`);
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3">
        <PageHeader
          titulo="Análise de Entrega"
          meta="Cada etapa do DAV: separação 15 min · saída 30 min · fechamento 50 min (provisório)"
        />
        <SearchToolbar filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading} />} />
      </div>

        {!loading && !erro && periodoConsultado && <p role="status" className="text-xs text-muted-foreground">{formatarNumero(linhasFiltradas.length, 0)} de {formatarNumero(linhas.length, 0)} registros recebidos · filtros locais</p>}
      {!loading && !erro && periodoConsultado && (periodo.inicial !== periodoConsultado.inicial || periodo.final !== periodoConsultado.final) && <p role="status" className="text-xs text-muted-foreground">Alterações pendentes. Dados da última consulta: {periodoConsultado.inicial} a {periodoConsultado.final}.</p>}
      {erro ? (
        <FeedbackState
          variant="error"
          title={rotaNaoLiberada ? "Rota ainda não liberada" : "Não foi possível consultar os pedidos"}
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {!loading && !erro && periodoConsultado ? (
        <section className="space-y-2">
          <SecaoTitulo eyebrow="Ação" titulo="O que precisa de decisão" />
          <MetricsStrip
            itens={[
              {
                rotulo: "Em aberto",
                valor: formatarNumero(resumoPeriodo.total - resumoPeriodo.entregues - resumoPeriodo.cancelados, 0),
                detalhe: "pendentes + em entrega",
                attention: resumoPeriodo.total - resumoPeriodo.entregues - resumoPeriodo.cancelados > 0,
                definicao: "Pedidos do recorte que ainda não foram entregues nem cancelados.",
              },
              {
                rotulo: "Atrasados",
                valor: formatarNumero(resumoPeriodo.atrasados, 0),
                detalhe: "fora do limite ou parados",
                attention: resumoPeriodo.atrasados > 0,
                definicao: "Pedidos em aberto que estouraram o limite em alguma etapa ou que continuam parados sendo de um dia anterior.",
              },
              {
                rotulo: "Entregas em aberto",
                valor: formatarMoeda(resumoPeriodo.valorEmAberto),
                detalhe: `${formatarNumero(resumoPeriodo.entregasEmAberto, 0)} pedidos`,
                attention: resumoPeriodo.entregasEmAberto > 0,
                definicao: "Valor dos pedidos de entrega que ainda não foram entregues nem cancelados.",
              },
              {
                rotulo: "Viagens perdidas",
                valor: formatarNumero(resumoPeriodo.desistenciasComSaida, 0),
                detalhe: formatarMoeda(resumoPeriodo.valorPerdido),
                attention: resumoPeriodo.desistenciasComSaida > 0,
                definicao: "Pedidos que saíram para entrega e voltaram como desistência: custo de entrega sem receita.",
              },
            ]}
          />
        </section>
      ) : null}

      {!loading && !erro && periodoConsultado ? (
        <section className="space-y-2">
          <SecaoTitulo eyebrow="Contexto" titulo="Desempenho do período" />
          <MetricsStrip
            itens={[
              {
                rotulo: "Separação",
                valor: formatarDuracaoMinutos(resumoPeriodo.separacao.media),
                detalhe: resumoPeriodo.separacao.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.separacao.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.separacao.fora > 0,
                definicao: "Fórmula: separado (H) − venda (D). Limite 15 min. Cobre separação + conferência, porque o Syspro não registra o início da separação.",
              },
              {
                rotulo: "Saída",
                valor: formatarDuracaoMinutos(resumoPeriodo.saida.media),
                detalhe: resumoPeriodo.saida.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.saida.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.saida.fora > 0,
                definicao: "Fórmula: saída para entrega (J) − separado (H). Limite 30 min.",
              },
              {
                rotulo: "Fechamento",
                valor: formatarDuracaoMinutos(resumoPeriodo.fechamento.media),
                detalhe: resumoPeriodo.fechamento.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.fechamento.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.fechamento.fora > 0,
                definicao: "Fórmula: fechamento (L) − saída (J). Limite provisório de 50 min.",
              },
              {
                rotulo: "Ciclo total",
                valor: formatarDuracaoMinutos(resumoPeriodo.totalExpedicao.media),
                detalhe: "venda → saída",
                definicao: "Fórmula: saída (J) − venda (D). Sem limite: mede o tempo total até a mercadoria sair.",
              },

            ]}
          />
        </section>
      ) : null}

      <section className="flex min-w-0 flex-col gap-3" aria-label="Resultados de entrega">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">

                {totalLancamento > 0 && status !== "lancamento" ? (
                  <button
                    type="button"
                    onClick={() => setStatus("lancamento")}
                    title="Documentos ainda sem número: não são pedido e ficam fora do fluxo até serem efetivados"
                    className="rounded-full bg-atencao/15 px-2 py-0.5 text-[length:var(--texto-xs)] font-semibold uppercase tracking-wide text-atencao transition-colors hover:bg-atencao/25"
                  >
                    {totalLancamento} em lançamento
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          <DataFilterBar
            busca={busca}
            onBuscaChange={setBusca}
            placeholder="Buscar por DAV, cliente ou entregador..."
            temFiltrosAtivos={filtrosAtivos > 0}
            onLimpar={() => {
              setBusca("");
              setStatus("aberto");
              setLegenda("todas");
              setApenasEstourados(false);
              setDocumento("pedido");
              setAtendimento("entrega");
            }}
          >
            <FiltroRelatorio
              rotulo="Filtrar por documento"
              valor={documento}
              opcoes={FILTROS_DOCUMENTO.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setDocumento(valor as FiltroDocumento)}
            />
            <FiltroRelatorio
              rotulo="Filtrar por atendimento"
              valor={atendimento}
              opcoes={FILTROS_ATENDIMENTO.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setAtendimento(valor as FiltroAtendimento)}
            />
            <FiltroRelatorio
              rotulo="Filtrar por status"
              valor={status}
              opcoes={FILTROS_STATUS.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setStatus(valor as FiltroStatus)}
            />
            <FiltroRelatorio
              rotulo="Filtrar por legenda"
              valor={legenda}
              opcoes={FILTROS_LEGENDA.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setLegenda(valor as FiltroLegenda)}
            />
            <FiltroRelatorio
              rotulo="Filtrar por limite de tempo"
              valor={apenasEstourados ? "estourados" : "todos"}
              opcoes={[
                { valor: "todos", rotulo: "Todos os pedidos" },
                { valor: "estourados", rotulo: "Somente atrasados" },
              ]}
              onChange={(valor) => setApenasEstourados(valor === "estourados")}
            />
          </DataFilterBar>

          {loading ? (
            <FeedbackState variant="loading" title="Consultando pedidos" description="Aguarde a conclusão da consulta." />
          ) : !erro && periodoConsultado && linhasFiltradas.length > 0 ? (
              <ReportTable<LinhaPedido>
                label="pedidos"
                caption="Pedidos e entregas"
                preferenceId={`entregas-pedidos:${empresaId}`}
                data={linhasFiltradas}
                rowKey={(linha) => `${linha.dataVenda}-${linha.numero}`}
                showExport={false}
                  controlesTabela
                acoesExtras={
                  <ExportDropdown
                    onExportarCsv={exportarCsv}
                    disabled={loading || linhasFiltradas.length === 0}
                    label="Exportar Excel"
                  />
                }
                columns={[
                  {
                    id: "data",
                    header: <>Data</>,
                    kind: "date",
                    className: "w-16 whitespace-nowrap",
                    value: (linha) => linha.dataVenda,
                    cell: (linha) => (
                      <span className="font-mono text-[length:var(--texto-xs)] text-muted-foreground" title={linha.dataVenda.split("-").reverse().join("/")}>
                        {dataCurta(linha.dataVenda)}
                      </span>
                    ),
                  },
                  {
                    id: "dav",
                    header: <>DAV</>,
                    kind: "name",
                    className: "w-20 whitespace-nowrap",
                    value: (linha) => linha.numero,
                    cell: (linha) => (
                      <span className="flex items-center gap-1">
                        <span className="font-mono text-[length:var(--texto-xs)] font-semibold">
                          {emLancamento(linha) ? "—" : linha.numero}
                        </span>
                        {emLancamento(linha) ? (
                          <span
                            className="rounded bg-atencao/15 px-1 text-[length:var(--texto-xs)] font-semibold uppercase text-atencao"
                            title="Número ainda não gerado: pedido em lançamento (ou cancelado antes de virar pedido)"
                          >
                            lanç
                          </span>
                        ) : tipoDocumento(linha) === "orcamento" ? (
                          <span className="rounded bg-muted px-1 text-[length:var(--texto-xs)] font-semibold uppercase text-muted-foreground">
                            orç
                          </span>
                        ) : null}
                      </span>
                    ),
                  },
                  {
                    id: "cliente",
                    header: <>Cliente</>,
                    kind: "name",
                    className: "min-w-[130px] max-w-[170px]",
                    value: (linha) => linha.cliente,
                    cell: (linha) => <span className="block truncate">{linha.cliente}</span>,
                  },
                  {
                    id: "horaVenda",
                    header: <span title="D — horário da venda (PEDIDO.HR_VENDA)">Venda</span>,
                    kind: "number",
                    className: "w-14 whitespace-nowrap",
                    value: (linha) => linha.horaVenda ?? "",
                    cell: (linha) => <span className="font-mono text-[length:var(--texto-xs)]">{horaCurta(linha.horaVenda)}</span>,
                  },
                  {
                    id: "separado",
                    header: <span title="H — fim da separação/conferência. Abaixo: tempo desde a venda (limite 15 min)">Separado</span>,
                    kind: "number",
                    className: "w-16 whitespace-nowrap",
                    value: (linha) => linha.horaConferido ?? "",
                    cell: (linha) => <CelulaHoraEtapa hora={linha.horaConferido} etapa={linha.separacao} />,
                  },
                  {
                    id: "saida",
                    header: <span title="J — saída para entrega. Abaixo: tempo desde o separado (limite 30 min)">Saída</span>,
                    kind: "number",
                    className: "w-16 whitespace-nowrap",
                    value: (linha) => linha.horaSaida ?? "",
                    cell: (linha) => <CelulaHoraEtapa hora={linha.horaSaida} etapa={linha.saida} />,
                  },
                  {
                    id: "fechamento",
                    header: <span title="L — fechamento da DAV. Abaixo: tempo desde a saída (limite provisório 50 min)">Fecham.</span>,
                    kind: "number",
                    className: "w-16 whitespace-nowrap",
                    value: (linha) => linha.horaFechamento ?? "",
                    cell: (linha) => <CelulaHoraEtapa hora={linha.horaFechamento} etapa={linha.fechamento} />,
                  },
                  {
                    id: "totalExpedicao",
                    header: <span title="J − D: da venda até sair para entrega">Ciclo</span>,
                    kind: "number",
                    className: "w-14 whitespace-nowrap",
                    value: (linha) => linha.totalExpedicao.minutos,
                    cell: (linha) => (
                      <span className="font-mono text-[length:var(--texto-xs)] text-muted-foreground">
                        {formatarDuracaoMinutos(linha.totalExpedicao.minutos)}
                      </span>
                    ),
                  },
                  {
                    id: "entregador",
                    header: <span title="Entregador vinculado à entrega do pedido">Entregador</span>,
                    kind: "name",
                    className: "min-w-[110px] max-w-[150px]",
                    value: (linha) => linha.entregador ?? "",
                    cell: (linha) => <span className="block truncate">{linha.entregador ?? "—"}</span>,
                  },
                  {
                    id: "legenda",
                    header: <span title="Legenda do pedido no Syspro (STATUS2)">Legenda</span>,
                    kind: "name",
                    className: "w-24 whitespace-nowrap",
                    value: (linha) => linha.status2,
                    cell: (linha) => (
                      <Badge variant={badgeLegenda(linha.status2)}>
                        {rotuloLegenda(linha)}
                      </Badge>
                    ),
                  },
                ]}
                resumo={(linhasRodape) => ({
                  label: `${formatarNumero(linhasRodape.length, 0)} pedido(s)`,
                  itens:
                    filtrosAtivos > 0
                      ? [{ rotulo: "Filtros ativos", valor: formatarNumero(filtrosAtivos, 0) }]
                      : undefined,
                })}
              />
          ) : erro ? null : periodoConsultado ? (
            <FeedbackState
              variant="empty"
              title="Nenhum pedido encontrado"
              description={linhas.length ? `${formatarNumero(linhas.length, 0)} registro(s) recebidos do Syspro, mas nenhum corresponde aos filtros atuais.` : "O Syspro não retornou pedidos para esta empresa e período."}
              action={linhas.length ? <button type="button" className="min-h-11 rounded-md px-3 text-sm font-medium text-primary underline underline-offset-4" onClick={() => { setBusca(""); setStatus("todos"); setLegenda("todas"); setApenasEstourados(false); setDocumento("todos"); setAtendimento("todos"); }}>Mostrar todos os registros consultados</button> : undefined}
            />
          ) : (
            <FeedbackState
              variant="empty"
              title="Pronto para consultar"
              description="Use Consultar para carregar os pedidos do Syspro."
            />
          )}
      </section>

      <GlossarioRelatorio
        itens={GUIAS_RELATORIOS.entregas.glossario ?? []}
        guia={GUIAS_RELATORIOS.entregas}
        relatorioLabel="Análise de Entrega"
      />
    </div>
  );
}
