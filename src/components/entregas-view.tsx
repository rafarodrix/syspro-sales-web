"use client";

import { prepararPesquisa } from "@/lib/global-search";

import { FileText, LayoutList } from "lucide-react";
import { ReportViewSelector } from "./relatorios/report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { useMemo, useState } from "react";
import { useConsultaPedidos } from "@/hooks/use-consulta-pedidos";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip, type MetricsStripItem } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { GlossarioRelatorio, GUIAS_RELATORIOS } from "@/components/relatorio-guia";
import { ReportContext } from "./relatorios/report-context";
import { ReportTable } from "./relatorios/report-table";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { ReportDiagnostics } from "./relatorios/report-diagnostics";
import {
  DateRangeFilter,
  type Periodo,
} from "@/components/date-range-filter";
import { Badge } from "@/components/ui/badge";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import {
  FILTROS_ATENDIMENTO,
  FILTROS_DOCUMENTO,
  FILTROS_LEGENDA,
  FILTROS_STATUS,
  formatarDuracaoMinutos,
  passaFiltroAtendimento,
  passaFiltroDocumento,
  passaFiltroLegenda,
  passaFiltroStatus,
  resumirPedidos,
  resumirEntregadores,
  chaveResponsavelPedido,
  rotuloLegenda,
  situacaoPedido,
  type Etapa,
  type FiltroAtendimento,
  type FiltroDocumento,
  type FiltroLegenda,
  type FiltroStatus,
  type LinhaPedido,
  type SituacaoPedido,
  emLancamento,
  tipoDocumento,
} from "@/lib/pedidos";

function horaCurta(hora: string | null): string {
  return hora ? hora.slice(0, 5) : "—";
}

/** 27/10/2026 → 27/10 (o ano fica no tooltip e na exportação). */
function dataCurta(data: string): string {
  const [, mes, dia] = data.split("-");
  return dia && mes ? `${dia}/${mes}` : (data ?? "—");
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
  const {periodo,setPeriodo,periodoConsultado,linhas,loading,erro,rotaNaoLiberada,hoje,consultar} = useConsultaPedidos(empresaId,"entregas",periodoInicial360);
  const [visao,setVisao] = useState<"analitico"|"sintetico">("analitico");
  const [responsavel,setResponsavel] = useState<string|null>(null);
  const [busca, setBusca] = useState("");
  // Padrão operacional: a tela abre nos pedidos que ainda precisam de ação.
  const [status, setStatus] = useState<FiltroStatus>("aberto");
  const [legenda, setLegenda] = useState<FiltroLegenda>("todas");
  const [apenasEstourados, setApenasEstourados] = useState(false);
  // Padrão: só pedidos de venda (orçamento não é entrega).
  const [documento, setDocumento] = useState<FiltroDocumento>("pedido");
  const [atendimento, setAtendimento] = useState<FiltroAtendimento>("entrega");

  const linhasFiltradas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    const prioridade: Record<SituacaoPedido, number> = {
      pendente: 0,
      "em-rota": 1,
      outro: 2,
      entregue: 3,
      cancelado: 4,
    };
    return linhas
      .filter((linha) => {
        if (responsavel && chaveResponsavelPedido(linha,"entregas") !== responsavel) return false;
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
        return corresponde([{valor:linha.numero,tipo:"codigo"},{valor:linha.cliente},{valor:linha.entregador}]);
      })
      .sort((a, b) => {
        const porSituacao = prioridade[situacaoPedido(a)] - prioridade[situacaoPedido(b)];
        if (porSituacao !== 0) return porSituacao;
        // Mais antigo primeiro: é quem está esperando há mais tempo.
        if (a.dataVenda !== b.dataVenda) return a.dataVenda < b.dataVenda ? -1 : 1;
        return (a.horaVenda ?? "").localeCompare(b.horaVenda ?? "");
      });
  }, [linhas, busca, status, legenda, apenasEstourados, documento, atendimento, responsavel]);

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
  const entregadores = useMemo(()=>visao==="sintetico"?resumirEntregadores(linhasEscopo):[],[linhasEscopo,visao]);
  const ranking = useMemo(()=>{ const corresponde = prepararPesquisa(busca); return entregadores.filter(p=>corresponde([{valor:p.entregador}])); },[entregadores,busca]);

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
    (busca.trim() ? 1 : 0) + (responsavel ? 1 : 0) +
    (status !== (visao==="sintetico"?"todos":"aberto") ? 1 : 0) +
    (legenda !== "todas" ? 1 : 0) +
    (apenasEstourados ? 1 : 0) +
    (documento !== "pedido" ? 1 : 0) +
    (atendimento !== "entrega" ? 1 : 0);

  return (
    <ReportContext.Provider value={{titulo:"Entregas",preferenceScope:`entregas:${empresaId}`,contexto:{empresaNome,quantidadeEmpresas:1,periodo:periodoConsultado??periodo}}}>
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-col gap-3">
        <PageHeader
          titulo="Entregas"
          meta={periodoConsultado ? `${empresaNome} · ${periodoConsultado.inicial} a ${periodoConsultado.final}` : empresaNome}
        />
        <SearchToolbar recolherMobile filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading} />} />
      </div>

      {!loading && !erro && periodoConsultado && (periodo.inicial !== periodoConsultado.inicial || periodo.final !== periodoConsultado.final) && <p role="status" className="text-xs text-muted-foreground">Período consultado: {periodoConsultado.inicial} a {periodoConsultado.final}.</p>}
      {erro ? (
        <FeedbackState
          variant="error"
          title={rotaNaoLiberada ? "Rota ainda não liberada" : "Falha na consulta"}
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {!loading && !erro && periodoConsultado && <MetricsStrip layout="relatorio" itens={visao==="analitico" ? [
              {
                rotulo: "Em aberto",
                valor: formatarNumero(resumoPeriodo.total - resumoPeriodo.entregues - resumoPeriodo.cancelados, 0),
                attention: resumoPeriodo.total - resumoPeriodo.entregues - resumoPeriodo.cancelados > 0,
                definicao: "Pedidos do recorte que ainda não foram entregues nem cancelados.",
              },
              {
                rotulo: "Atrasados",
                valor: formatarNumero(resumoPeriodo.atrasados, 0),
                attention: resumoPeriodo.atrasados > 0,
                definicao: "Pedidos em aberto que estouraram o limite em alguma etapa ou que continuam parados sendo de um dia anterior.",
              },
              {
                rotulo: "Valor em aberto",
                valor: formatarMoeda(resumoPeriodo.valorEmAberto),
                detalhe: `${formatarNumero(resumoPeriodo.entregasEmAberto, 0)} pedidos`,
                attention: resumoPeriodo.entregasEmAberto > 0,
                definicao: "Valor dos pedidos de entrega que ainda não foram entregues nem cancelados.",
              },
              {
                rotulo: "Desistências após saída",
                valor: formatarNumero(resumoPeriodo.desistenciasComSaida, 0),
                detalhe: formatarMoeda(resumoPeriodo.valorPerdido),
                attention: resumoPeriodo.desistenciasComSaida > 0,
                definicao: "Pedidos cancelados após saída; não representa quantidade de viagens únicas.",
              },
            ] : [
        {rotulo:"Pedidos",valor:formatarNumero(ranking.reduce((s,i)=>s+i.pedidos,0),0),definicao:"Pedidos do ranking de entregadores, após pesquisa."},
        {rotulo:"Entregues",valor:formatarNumero(ranking.reduce((s,i)=>s+i.entregues,0),0)},
        {rotulo:"Em rota",valor:formatarNumero(ranking.reduce((s,i)=>s+i.emRota,0),0)},
        {rotulo:"Desistências após saída",valor:formatarNumero(ranking.reduce((s,i)=>s+i.desistencias,0),0)},
      ]}/>}
      <section className="flex min-w-0 flex-col gap-2" aria-label="Resultados de entrega">
        <ReportBarraVisao><ReportViewSelector view={visao} onViewChange={v=>{setVisao(v);setResponsavel(null);setBusca("");if(v==="sintetico"){setDocumento("pedido");setAtendimento("entrega");}setStatus(v==="sintetico"?"todos":"aberto");setLegenda("todas");setApenasEstourados(false);}} options={[{value:"analitico",label:"Analítico",icon:FileText},{value:"sintetico",label:"Sintético",icon:LayoutList}]}/></ReportBarraVisao>
        {responsavel && <button type="button" className="self-start text-xs text-primary underline" onClick={()=>setResponsavel(null)}>Limpar entregador ×</button>}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">

                {visao==="analitico" && totalLancamento > 0 && status !== "lancamento" ? (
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
            placeholder={visao==="analitico"?"DAV, cliente ou entregador":"Entregador"}
            temFiltrosAtivos={filtrosAtivos > 0}
            onLimpar={() => {
              setBusca("");
              setStatus(visao==="sintetico"?"todos":"aberto");
              setResponsavel(null);
              setLegenda("todas");
              setApenasEstourados(false);
              setDocumento("pedido");
              setAtendimento("entrega");
            }}
          >
            {visao==="analitico" && <>
            <FiltroRelatorio
              rotulo="Documento"
              valor={documento}
              opcoes={FILTROS_DOCUMENTO.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setDocumento(valor as FiltroDocumento)}
            />
            <FiltroRelatorio
              rotulo="Atendimento"
              valor={atendimento}
              opcoes={FILTROS_ATENDIMENTO.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setAtendimento(valor as FiltroAtendimento)}
            />
            <FiltroRelatorio
              rotulo="Status"
              valor={status}
              opcoes={FILTROS_STATUS.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setStatus(valor as FiltroStatus)}
            />
            <FiltroRelatorio
              rotulo="Legenda"
              valor={legenda}
              opcoes={FILTROS_LEGENDA.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo }))}
              onChange={(valor) => setLegenda(valor as FiltroLegenda)}
            />
            <FiltroRelatorio
              rotulo="Prazo"
              valor={apenasEstourados ? "estourados" : "todos"}
              opcoes={[
                { valor: "todos", rotulo: "Todos os pedidos" },
                { valor: "estourados", rotulo: "Somente atrasados" },
              ]}
              onChange={(valor) => setApenasEstourados(valor === "estourados")}
            />
            </>}
          </DataFilterBar>

          {!loading && !erro && periodoConsultado && visao==="sintetico" ? <>
            <ReportTable listaDisponivel caption="Entregadores — Sintético" exportObservacoes="Tempo saída → fechamento por pedido entregue com horários válidos. Não mede duração de viagens nem jornada do entregador." preferenceId={`entregadores-sintetico:${empresaId}`} data={ranking} rowKey={p=>p.chave} columns={[
              {id:"entregador",header:"Entregador",kind:"name",value:p=>p.entregador,cell:p=><button type="button" className="hover:underline" onClick={()=>{setResponsavel(p.chave);setVisao("analitico");setBusca("");setStatus("todos");setLegenda("todas");setApenasEstourados(false);}}>{p.entregador}</button>},
              {id:"pedidos",header:"Pedidos",kind:"number",value:p=>p.pedidos,cell:p=>p.pedidos},
              {id:"entregues",header:"Entregues",kind:"number",value:p=>p.entregues,cell:p=>p.entregues},
              {id:"emRota",header:"Em rota",kind:"number",value:p=>p.emRota,cell:p=>p.emRota},
              {id:"desistencias",header:"Desistências",kind:"number",value:p=>p.desistencias,cell:p=>p.desistencias},
              {id:"medidos",header:"Medidos",kind:"number",value:p=>p.medidos,cell:p=>p.medidos},
              {id:"tempo",header:"Saída → fechamento",kind:"number",value:p=>p.mediaSaidaFechamento,cell:p=>formatarDuracaoMinutos(p.mediaSaidaFechamento)},
              {id:"cobertura",header:"Cobertura",kind:"percent",value:p=>p.cobertura,cell:p=>p.cobertura===null?"—":formatarPercentual(p.cobertura,1)}
            ]}/>
          </> : loading ? (
            <FeedbackState variant="loading" title="Consultando pedidos" />
          ) : !erro && periodoConsultado && linhasFiltradas.length > 0 ? (
              <ReportTable<LinhaPedido>
                label="pedidos"
                caption="Entregas — Analítico"
                exportObservacoes="Uma linha por pedido identificado. Tempos de etapa são intervalos registrados, não tempo efetivo de trabalho. Limites operacionais provisórios: 15/30/50 minutos."
                preferenceId={`entregas-pedidos:${empresaId}`}
                data={linhasFiltradas}
                rowKey={(linha,indice) => linha.idPedido ? JSON.stringify([linha.empresaCodigo,linha.idPedido]) : JSON.stringify([linha.empresaCodigo,linha.dataVenda,linha.numero,indice])}
                controlesTabela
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
                    exportValue: (linha) => rotuloLegenda(linha),
                    cell: (linha) => (
                      <Badge variant={badgeLegenda(linha.status2)}>
                        {rotuloLegenda(linha)}
                      </Badge>
                    ),
                  },
                ]}
              />
          ) : erro ? null : periodoConsultado ? (
            <FeedbackState
              variant="empty"
              title="Nenhum pedido encontrado"
              description={linhas.length ? "Ajuste os filtros." : "Sem pedidos no período."}
              action={linhas.length ? <button type="button" className="min-h-11 rounded-md px-3 text-sm font-medium text-primary underline underline-offset-4" onClick={() => { setBusca(""); setResponsavel(null); setStatus("todos"); setLegenda("todas"); setApenasEstourados(false); setDocumento("todos"); setAtendimento("todos"); }}>Limpar filtros</button> : undefined}
            />
          ) : (
            <FeedbackState
              variant="empty"
              title="Pronto para consultar"
              description="Selecione o período e consulte."
            />
          )}
      </section>

      {!loading && !erro && periodoConsultado && <ReportDiagnostics tema="Tempos médios da operação · universo de documento e atendimento antes dos filtros locais" metricas={([
              {
                rotulo: "Venda → separado",
                valor: formatarDuracaoMinutos(resumoPeriodo.separacao.media),
                detalhe: resumoPeriodo.separacao.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.separacao.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.separacao.fora > 0,
                definicao: "Fórmula: separado (H) − venda (D). Limite 15 min. Cobre separação + conferência, porque o Syspro não registra o início da separação.",
              },
              {
                rotulo: "Separado → saída",
                valor: formatarDuracaoMinutos(resumoPeriodo.saida.media),
                detalhe: resumoPeriodo.saida.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.saida.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.saida.fora > 0,
                definicao: "Fórmula: saída para entrega (J) − separado (H). Limite 30 min.",
              },
              {
                rotulo: "Saída → fechamento",
                valor: formatarDuracaoMinutos(resumoPeriodo.fechamento.media),
                detalhe: resumoPeriodo.fechamento.percentualNoPrazo === null
                  ? "sem dado"
                  : `${formatarPercentual(resumoPeriodo.fechamento.percentualNoPrazo, 0)} no prazo`,
                attention: resumoPeriodo.fechamento.fora > 0,
                definicao: "Fórmula: fechamento (L) − saída (J). Limite provisório de 50 min.",
              },
              {
                rotulo: "Venda → saída",
                valor: formatarDuracaoMinutos(resumoPeriodo.totalExpedicao.media),
                definicao: "Fórmula: saída (J) − venda (D). Sem limite: mede o tempo total até a mercadoria sair.",
              },

            ] as MetricsStripItem[]).map(i=>({label:i.rotulo,value:i.valor,detail:i.detalhe,definicao:i.definicao,attention:i.attention}))}/>}
      <GlossarioRelatorio
        itens={GUIAS_RELATORIOS.entregas.glossario ?? []}
        guia={GUIAS_RELATORIOS.entregas}
        relatorioLabel="Análise de Entrega"
      />
    </div>
    </ReportVisaoProvider>
    </ReportContext.Provider>
  );
}
