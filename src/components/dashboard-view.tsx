"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Building2Icon,
  DollarSignIcon,
  FileText,
  RotateCwIcon,
  ShoppingCart,
  UsersRound,
  Package,
  Award,
  Layers,
  Percent,
} from "lucide-react";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import {
  dadosPorMetricaComparativa,
  dadosPorMetrica,
  type MetricaDeVendas,
  produtosMaisVendidos,
  analiseEmpresas,
  resumoVendas,
  calcularVariacao,
  calcularDestaques,
  formatarDataInputParaBR,
} from "@/lib/vendas";
import { buscarVendasApi } from "@/lib/vendas-client";
import { exportarPdfDashboard } from "@/lib/pdf-export";
import { GraficoFaturamento, GraficoProdutos } from "@/components/sales-charts";
import {
  DateRangeFilter,
  periodoMesAtual,
  type Periodo,
} from "@/components/date-range-filter";
import { erroPeriodo } from "@/lib/periodo";
import { KpiCard } from "@/components/kpi-card";
import { RankingCard } from "@/components/ranking-card";
import { PieChartCard } from "@/components/pie-chart-card";
import { ExportDropdown } from "@/components/export-dropdown";
import { FeedbackState } from "@/components/feedback-state";
import { toast } from "sonner";
import { resolverEmpresaSelecionada } from "@/lib/empresa-selecao";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Drawer } from "@/components/ui/drawer";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ComparacaoPeriodo } from "@/components/relatorios/comparacao-periodo";
import { DashboardAlerts } from "@/components/dashboard-alerts";
import { FiltroRelatorio } from "@/components/relatorios/filtro-relatorio";
import { gerarAlertasGerenciais } from "@/lib/alertas-gerenciais";
import {
  resolverComparacao,
  rotuloModoComparacao,
  type ModoComparacao,
} from "@/lib/periodo-comparacao";

interface EmpresaOption {
  id: string;
  cnpj: string;
  razaoSocial: string;
}

interface Props {
  empresas: EmpresaOption[];
  empresaInicial?: string;
  initialPeriod?: Periodo;
  initialVendas?: (VendaProduto | VendaComEmpresa)[];
  initialPeriodoAnterior?: Periodo;
  initialModoComparacao?: ModoComparacao;
  initialComparacaoPersonalizada?: Periodo;
  initialVendasAnteriores?: (VendaProduto | VendaComEmpresa)[];
  initialComparacaoDisponivel?: boolean;
  initialError?: string;
  carregarComparacaoInicial?: boolean;
}

import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";

export function DashboardView({
  empresas,
  empresaInicial,
  initialPeriod,
  initialVendas = [],
  initialPeriodoAnterior,
  initialModoComparacao = "mes-anterior",
  initialComparacaoPersonalizada,
  initialVendasAnteriores = [],
  initialComparacaoDisponivel = true,
  initialError,
  carregarComparacaoInicial = false,
}: Props) {
  const [empresaId, setEmpresaId] = useState(() => resolverEmpresaSelecionada(empresaInicial, empresas));

  useEffect(() => {
    if (!empresaInicial) return;
    const frame = requestAnimationFrame(() => setEmpresaId(resolverEmpresaSelecionada(empresaInicial, empresas)));
    return () => cancelAnimationFrame(frame);
  }, [empresaInicial, empresas]);

  const [periodo, setPeriodo] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo>(initialPeriod ?? periodoMesAtual());
  const [comparacaoDisponivel, setComparacaoDisponivel] = useState(initialComparacaoDisponivel);
  const [loading, setLoading] = useState(false);
  const [comparando, setComparando] = useState(carregarComparacaoInicial);
  const consultaAtiva = useRef<AbortController | null>(null);
  useEffect(() => () => consultaAtiva.current?.abort(), []);
  const [vendas, setVendas] = useState<(VendaProduto | VendaComEmpresa)[]>(initialVendas);
  const [vendasAnteriores, setVendasAnteriores] = useState<(VendaProduto | VendaComEmpresa)[]>(
    initialVendasAnteriores,
  );
  const [erro, setErro] = useState<string | null>(initialError ?? null);
  const [metrica, setMetrica] = useState<MetricaDeVendas>("faturamento");
  const [metricaTopProdutos, setMetricaTopProdutos] =
    useState<"faturamento" | "lucro">("faturamento");
  const [modoComparacao, setModoComparacao] =
    useState<ModoComparacao>(initialModoComparacao);
  const [modoConsultado, setModoConsultado] =
    useState<ModoComparacao>(initialModoComparacao);
  const [comparacaoPersonalizada, setComparacaoPersonalizada] =
    useState<Periodo>(
      initialComparacaoPersonalizada ??
        initialPeriodoAnterior ??
        resolverComparacao(initialPeriod ?? periodoMesAtual(), "mes-anterior"),
    );
  const [periodoAnterior, setPeriodoAnterior] = useState<Periodo>(
    initialPeriodoAnterior ??
      resolverComparacao(initialPeriod ?? periodoMesAtual(), "mes-anterior"),
  );
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<string | null>(null);

  useEffect(() => {
    if (!carregarComparacaoInicial || !empresaInicial || !initialPeriodoAnterior) return;
    const controller = new AbortController();
    consultaAtiva.current = controller;
    buscarVendasApi(empresaInicial, initialPeriodoAnterior, { signal: controller.signal })
      .then(dados => {
        if (controller.signal.aborted || consultaAtiva.current !== controller) return;
        setVendasAnteriores(dados);
        setComparacaoDisponivel(true);
      })
      .catch(() => {
        if (!controller.signal.aborted && consultaAtiva.current === controller) setComparacaoDisponivel(false);
      })
      .finally(() => {
        if (!controller.signal.aborted && consultaAtiva.current === controller) {
          consultaAtiva.current = null;
          setComparando(false);
        }
      });
    return () => controller.abort();
  }, [carregarComparacaoInicial, empresaInicial, initialPeriodoAnterior]);

  const resumo = useMemo(() => resumoVendas(vendas), [vendas]);
  const resumoAnterior = useMemo(
    () => (comparacaoDisponivel ? resumoVendas(vendasAnteriores) : null),
    [vendasAnteriores, comparacaoDisponivel],
  );

  const variacaoFaturamento = useMemo(
    () =>
      resumoAnterior
        ? calcularVariacao(resumo.faturamento, resumoAnterior.faturamento)
        : null,
    [resumo.faturamento, resumoAnterior],
  );

  const variacaoPedidos = useMemo(
    () =>
      resumoAnterior
        ? calcularVariacao(resumo.notas, resumoAnterior.notas)
        : null,
    [resumo.notas, resumoAnterior],
  );

  const variacaoTicket = useMemo(
    () =>
      resumoAnterior
        ? calcularVariacao(resumo.ticketMedio, resumoAnterior.ticketMedio)
        : null,
    [resumo.ticketMedio, resumoAnterior],
  );

  const variacaoClientes = useMemo(
    () =>
      resumoAnterior
        ? calcularVariacao(
            resumo.clientesIdentificados,
            resumoAnterior.clientesIdentificados,
          )
        : null,
    [resumo.clientesIdentificados, resumoAnterior],
  );

  const variacaoSkusPorNota = useMemo(
    () =>
      resumoAnterior
        ? calcularVariacao(resumo.skusPorNota, resumoAnterior.skusPorNota)
        : null,
    [resumo.skusPorNota, resumoAnterior],
  );

  const variacaoLucroBruto = useMemo(
    () =>
      resumoAnterior && resumo.faturamentoComCusto > 0 && resumoAnterior.faturamentoComCusto > 0
        ? calcularVariacao(resumo.lucroBruto, resumoAnterior.lucroBruto)
        : null,
    [resumo.lucroBruto, resumo.faturamentoComCusto, resumoAnterior],
  );

  const serieDaMetrica = useMemo(
    () =>
      comparacaoDisponivel
        ? dadosPorMetricaComparativa(
            vendas,
            vendasAnteriores,
            metrica,
            periodoConsultado,
            periodoAnterior,
          )
        : dadosPorMetricaComparativa(
            vendas,
            [],
            metrica,
            periodoConsultado,
            periodoAnterior,
          ),
    [
      metrica,
      vendas,
      vendasAnteriores,
      comparacaoDisponivel,
      periodoConsultado,
      periodoAnterior,
    ],
  );

  const topProdutos = useMemo(
    () => produtosMaisVendidos(vendas, 5, metricaTopProdutos),
    [vendas, metricaTopProdutos],
  );
  const destaques = useMemo(() => calcularDestaques(vendas, resumo), [vendas, resumo]);
  const sparklineFaturamento = useMemo(() => {
    return dadosPorMetrica(vendas, "faturamento").map((p) => p.total);
  }, [vendas]);

  const sparklineTicket = useMemo(() => dadosPorMetrica(vendas, "ticket").map((p) => p.total), [vendas]);

  const sparklinePedidos = useMemo(() => {
    return dadosPorMetrica(vendas, "notas").map((p) => p.total);
  }, [vendas]);

  const rankingPorEmpresa = useMemo(() => analiseEmpresas(vendas), [vendas]);

  const alertasGerenciais = useMemo(
    () => gerarAlertasGerenciais(
      vendas,
      comparacaoDisponivel ? vendasAnteriores : [],
    ),
    [vendas, vendasAnteriores, comparacaoDisponivel],
  );

  const periodoAnteriorFormatado = useMemo(() => {
    const ini = formatarDataInputParaBR(periodoAnterior.inicial);
    const fim = formatarDataInputParaBR(periodoAnterior.final);
    return ini === fim ? ini : `${ini} a ${fim}`;
  }, [periodoAnterior]);

  async function consultar(periodoDaConsulta = periodo) {
    const erroDatas = erroPeriodo(periodoDaConsulta);
    if (!empresaId || erroDatas) {
      toast.error(erroDatas ?? "Selecione uma empresa");
      return;
    }
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setComparando(false);
    setErro(null);

    try {
      const ant = resolverComparacao(
        periodoDaConsulta,
        modoComparacao,
        comparacaoPersonalizada,
      );
      const dadosAtual = await buscarVendasApi(empresaId, periodoDaConsulta, { signal: controller.signal });
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setVendas(dadosAtual);
      setVendasAnteriores([]);
      setComparacaoDisponivel(false);
      setComparando(true);
      setLoading(false);
      setPeriodoConsultado(periodoDaConsulta);
      setPeriodoAnterior(ant);
      setModoConsultado(modoComparacao);

      const params = new URLSearchParams(window.location.search);
      params.set("periodoInicial", periodoDaConsulta.inicial);
      params.set("periodoFinal", periodoDaConsulta.final);
      params.set("comparacao", modoComparacao);
      if (modoComparacao === "personalizado") {
        params.set("comparacaoInicial", comparacaoPersonalizada.inicial);
        params.set("comparacaoFinal", comparacaoPersonalizada.final);
      } else {
        params.delete("comparacaoInicial");
        params.delete("comparacaoFinal");
      }
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}?${params.toString()}`,
      );

      const agora = new Date();
      setUltimaAtualizacao(
        agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
      );
      try {
        const anterior = await buscarVendasApi(empresaId, ant, { signal: controller.signal });
        if (controller.signal.aborted || consultaAtiva.current !== controller) return;
        setVendasAnteriores(anterior);
        setComparacaoDisponivel(true);
      } catch {
        if (controller.signal.aborted || consultaAtiva.current !== controller) return;
        setComparacaoDisponivel(false);
      }
      toast.success("Dashboard atualizado!");
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      const mensagem =
        causa instanceof Error ? causa.message : "Erro ao carregar o dashboard.";
      setErro(mensagem);
      toast.error(mensagem);
    } finally {
      if (!controller.signal.aborted && consultaAtiva.current === controller) {
        consultaAtiva.current = null;
        setLoading(false);
        setComparando(false);
      }
    }
  }

  function handleExportarPdf(modo: "download" | "imprimir" = "download") {
    if (vendas.length === 0) {
      toast.error("Não há dados para exportar no período selecionado.");
      return;
    }
    exportarPdfDashboard({
      contexto: {
        empresaNome: empresaId === "todas" ? "Todas as Empresas (Consolidado)" : (empresaAtual?.razaoSocial ?? "Empresa Selecionada"),
        cnpj: empresaId === "todas" ? undefined : empresaAtual?.cnpj,
        periodo: periodoConsultado,
        periodoComparacao: periodoAnterior,
        modoComparacao: rotuloModoComparacao(modoConsultado),
      },
      resumo,
      topProdutos,
      metricaProdutos: metricaTopProdutos,
      modo,
    });
    if (modo === "download") {
      toast.success("Relatório PDF do Dashboard gerado com sucesso!");
    } else {
      toast.success("Preparando documento para impressão...");
    }
  }

  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const filtrosPendentes = periodo.inicial !== periodoConsultado.inicial ||
    periodo.final !== periodoConsultado.final || modoComparacao !== modoConsultado ||
    (modoComparacao === "personalizado" && (comparacaoPersonalizada.inicial !== periodoAnterior.inicial ||
      comparacaoPersonalizada.final !== periodoAnterior.final));
  function renderFiltros(mobile = false) {
    return (<div className="flex min-w-0 flex-wrap items-end gap-3">
            <section className="min-w-0" aria-label="Período">
              <div className="mb-1 text-xs font-medium">Período</div>
              <DateRangeFilter value={periodo} onChange={setPeriodo}
                onConsultar={mobile ? undefined : consultar} loading={loading} compact persistirCookie={false} />
            </section>
            <section className="min-w-0" aria-label="Comparação">
              <div className="mb-1 text-xs font-medium">Comparação</div>
              <ComparacaoPeriodo periodo={periodo} modo={modoComparacao}
                personalizado={comparacaoPersonalizada} onModo={setModoComparacao}
                onPersonalizado={setComparacaoPersonalizada} loading={loading} />
            </section>
          </div>);
  }

  const empresaAtual = empresas.find((e) => e.id === empresaId);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        titulo={empresaId === "todas" ? "Visão consolidada" : "Visão de vendas"}
        meta={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-foreground">
              {empresaId === "todas" ? `Todas as empresas (${empresas.length})` : (empresaAtual?.razaoSocial ?? "Empresa selecionada")}
            </span>
            <span>{formatarDataInputParaBR(periodoConsultado.inicial)} a {formatarDataInputParaBR(periodoConsultado.final)}</span>
            {ultimaAtualizacao ? <span>Atualizado às {ultimaAtualizacao}</span> : null}
          </span>
        }
        acoes={<ExportDropdown
          onExportarPdf={() => handleExportarPdf("download")}
          onImprimir={() => handleExportarPdf("imprimir")}
          disabled={loading || comparando || vendas.length === 0}
          label="Exportar"
        />}
      />

      <div className="hidden md:block">
        <SearchToolbar filtros={renderFiltros()} acoes={
          <Button size="sm" disabled={loading || !!erroPeriodo(periodo)} onClick={() => consultar()}>
            {loading ? "Consultando..." : "Consultar"}
          </Button>
        } aviso={filtrosPendentes ? <span role="status">Alterações pendentes. Clique em Consultar.</span> : null} />
      </div>
      <div className="flex items-center justify-between gap-2 md:hidden">
        <Button variant="outline" className="min-h-11" onClick={() => setFiltrosAbertos(true)} aria-haspopup="dialog">
          Filtros e período
        </Button>
        {filtrosPendentes && <span role="status" className="text-xs text-muted-foreground">Alterações pendentes</span>}
      </div>
      <Drawer aberto={filtrosAbertos} onOpenChange={setFiltrosAbertos} titulo="Filtros e período">
        <div className="space-y-4 p-4">
          {renderFiltros(true)}
          <Button className="min-h-11 w-full" disabled={loading || !!erroPeriodo(periodo)} onClick={() => {
            setFiltrosAbertos(false);
            void consultar();
          }}>{loading ? "Consultando..." : "Aplicar filtros"}</Button>
        </div>
      </Drawer>
      {comparando ? <p role="status" className="text-xs text-muted-foreground">Carregando comparação com o período anterior...</p> : null}
      {!comparando && !comparacaoDisponivel && (
        <p className="text-xs text-atencao" role="status">
          Comparação indisponível. Os indicadores atuais seguem disponíveis; tente consultar novamente.
        </p>
      )}

      {erro ? (
        <FeedbackState
          variant="error"
          title="Não foi possível atualizar o dashboard"
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {!loading && !erro && vendas.length === 0 ? (
        <FeedbackState
          variant="empty"
          title="Nenhuma venda encontrada neste período"
          description="Ajuste as datas ou selecione outra empresa para visualizar os indicadores e gráficos."
          onRetry={() => consultar()}
          retryLabel="Consultar novamente"
        />
      ) : null}

      {!loading && !comparando && !erro && comparacaoDisponivel && alertasGerenciais.length > 0 ? (
        <DashboardAlerts
          alertas={alertasGerenciais}
          empresaId={empresaId}
          periodo={periodoConsultado}
          periodoComparacao={periodoAnterior}
          modoComparacao={modoConsultado}
        />
      ) : null}

      {/* Linha de KPIs Executivos */}
      <section
        className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6"
        aria-label="Indicadores principais"
      >
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="border-t border-linha pt-3">
              <Skeleton className="h-2.5 w-20" />
              <Skeleton className="mt-2 h-6 w-28" />
              <Skeleton className="mt-3 h-2.5 w-24" />
            </div>
          ))
        ) : (
          <>
            <KpiCard
              titulo="Faturamento"
              unidade="R$"
              valor={formatarNumero(resumo.faturamento, 2)}
              subtitulo={resumo.descontos > 0 ? `Descontos: ${formatarMoeda(resumo.descontos)}` : undefined}
              variacao={variacaoFaturamento?.texto}
              valorAnterior={
                resumoAnterior ? formatarMoeda(resumoAnterior.faturamento) : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoFaturamento?.positivo}
              neutro={variacaoFaturamento?.neutro || variacaoFaturamento?.semBase}
              destaque={true}
              icone={DollarSignIcon}
              sparklineData={sparklineFaturamento}
            />

            <KpiCard
              titulo="Pedidos Faturados"
              valor={formatarNumero(resumo.notas, 0)}
              variacao={variacaoPedidos?.texto}
              valorAnterior={
                resumoAnterior ? formatarNumero(resumoAnterior.notas, 0) : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoPedidos?.positivo}
              neutro={variacaoPedidos?.neutro || variacaoPedidos?.semBase}
              icone={ShoppingCart}
              sparklineData={sparklinePedidos}
            />

            <KpiCard
              titulo="Ticket médio"
              unidade="R$"
              valor={formatarNumero(resumo.ticketMedio, 2)}
              variacao={variacaoTicket?.texto}
              valorAnterior={
                resumoAnterior ? formatarMoeda(resumoAnterior.ticketMedio) : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoTicket?.positivo}
              neutro={variacaoTicket?.neutro || variacaoTicket?.semBase}
              icone={FileText}
              sparklineData={sparklineTicket}
            />

            <KpiCard
              titulo="Clientes Identificados"
              valor={formatarNumero(resumo.clientesIdentificados, 0)}
              variacao={variacaoClientes?.texto}
              valorAnterior={
                resumoAnterior
                  ? formatarNumero(resumoAnterior.clientesIdentificados, 0)
                  : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoClientes?.positivo}
              neutro={variacaoClientes?.neutro || variacaoClientes?.semBase}
              icone={UsersRound}
            />

            <KpiCard
              titulo="Produtos por pedido"
              valor={formatarNumero(resumo.skusPorNota, 1)}
              subtitulo="Média de produtos distintos por NF"
              variacao={variacaoSkusPorNota?.texto}
              valorAnterior={
                resumoAnterior
                  ? formatarNumero(resumoAnterior.skusPorNota, 1)
                  : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoSkusPorNota?.positivo}
              neutro={variacaoSkusPorNota?.neutro || variacaoSkusPorNota?.semBase}
              icone={Package}
            />

            <KpiCard
              titulo="Lucro Bruto"
              valor={resumo.faturamentoComCusto > 0 ? formatarMoeda(resumo.lucroBruto) : "—"}
              subtitulo={resumo.faturamentoComCusto > 0
                ? `Margem ${formatarPercentual(resumo.margemBruta, 1)} · cobertura ${formatarPercentual(resumo.coberturaCusto, 1)}`
                : "Custos de reposição não informados"}
              variacao={variacaoLucroBruto?.texto}
              valorAnterior={resumoAnterior?.faturamentoComCusto
                ? formatarMoeda(resumoAnterior.lucroBruto)
                : undefined}
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoLucroBruto?.positivo}
              neutro={variacaoLucroBruto?.neutro || variacaoLucroBruto?.semBase}
              icone={Percent}
            />
          </>
        )}
      </section>

      {/* Mini-Indicadores de Eficiência Comercial & Operacional */}
      {!loading && vendas.length > 0 && (
        <section className="grid grid-cols-1 gap-3 border-t border-linha py-3 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Taxa Média Desconto
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-base font-extrabold text-foreground">
                {formatarPercentual(resumo.taxaDesconto, 1)}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                ({formatarMoeda(resumo.descontos)})
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Clientes Recorrentes
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-base font-extrabold text-primary">
                {formatarPercentual(resumo.percentualRecorrencia, 1)}
              </span>
              <span className="text-[11px] text-muted-foreground">
                ({resumo.clientesRecorrentes} de {resumo.clientesIdentificados})
              </span>
            </div>
          </div>

          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Impacto do Frete
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-base font-extrabold text-foreground">
                {formatarPercentual(resumo.taxaFrete, 1)}
              </span>
              <span className="text-[11px] text-muted-foreground font-mono">
                ({formatarMoeda(resumo.frete)})
              </span>
            </div>
          </div>
        </section>
      )}



      {/* Grid Analítico Principal: Gráfico Temporal (65%) + Insights/Top Produtos (35%) */}
      <section className="grid gap-4 xl:grid-cols-12">
        {/* Gráfico de Evolução Temporal (Bklit UI Gradient Area) */}
        <Card className="border-0 shadow-none xl:col-span-8 flex flex-col justify-between">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">
                Evolução diária
              </CardTitle>
              <CardDescription className="text-xs">
                {comparacaoDisponivel
                  ? `Comparando com ${periodoAnteriorFormatado}`
                  : "Comparação indisponível para este período"}
              </CardDescription>
            </div>

            {/* Seletor Segmentado de Métricas Bklit UI */}
            <div className="flex items-center gap-1 rounded-lg border border-border/80 bg-muted/40 p-1 self-start sm:self-auto">
              {[
                { id: "faturamento", label: "Faturamento (R$)" },
                { id: "notas", label: "Pedidos / NF" },
                { id: "ticket", label: "Ticket Médio" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetrica(m.id as MetricaDeVendas)}
                  aria-pressed={metrica === m.id}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                    metrica === m.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <GraficoFaturamento
              dados={serieDaMetrica}
              formato={
                metrica === "faturamento" || metrica === "ticket"
                  ? "moeda"
                  : "numero"
              }
              rotuloMetrica={
                metrica === "faturamento"
                  ? "Faturamento realizado"
                  : metrica === "ticket"
                    ? "Ticket médio"
                    : "Pedidos / NF"
              }
              temComparacao={comparacaoDisponivel}
            />
          </CardContent>
        </Card>

        {/* Destaques do Período & Performance */}
        <Card className="border-0 shadow-none xl:col-span-4 flex flex-col">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Award className="size-4 text-primary" />
              <CardTitle className="text-base font-bold text-foreground">
                Destaques do Período
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              O que mais contribuiu para as vendas.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col divide-y divide-linha p-0">
            {destaques.melhorDia ? (
              <div className="px-3 py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Melhor Dia de Vendas
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-mono font-bold text-foreground text-sm">
                    {destaques.melhorDia.data.split("-").reverse().join("/")}
                  </span>
                  <span className="font-mono font-extrabold text-primary text-base">
                    {formatarMoeda(destaques.melhorDia.total)}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {destaques.melhorDia.pedidos} pedidos faturados
                </span>
              </div>
            ) : null}

            {destaques.maiorVenda ? (
              <div className="px-3 py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Maior Pedido / NF
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-semibold text-foreground text-xs truncate max-w-[150px]" title={destaques.maiorVenda.cliente}>
                    {destaques.maiorVenda.cliente}
                  </span>
                  <span className="font-mono font-extrabold text-foreground text-sm">
                    {formatarMoeda(destaques.maiorVenda.total)}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground font-mono">
                  NF nº {destaques.maiorVenda.numero}
                </span>
              </div>
            ) : null}

            {destaques.topVendedor ? (
              <div className="px-3 py-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Melhor vendedor
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="font-semibold text-foreground text-xs truncate max-w-[150px]">
                    {destaques.topVendedor.nome}
                  </span>
                  <span className="font-mono font-extrabold text-foreground text-sm">
                    {formatarMoeda(destaques.topVendedor.total)}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {formatarPercentual(destaques.topVendedor.percentual, 1)} do faturamento
                </span>
              </div>
            ) : null}

            {!destaques.melhorDia && !destaques.maiorVenda && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Sem destaques para o período.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Quebra Executiva por Empresa (Modo Consolidado) */}
      {empresaId === "todas" && rankingPorEmpresa.length > 1 && (
        <Card className="border-0 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2Icon className="size-4 text-primary" />
                <CardTitle className="text-base font-bold text-foreground">
                  Participação por Empresa no Faturamento
                </CardTitle>
              </div>
              <Badge variant="outline" className="text-[11px] font-mono">
                {rankingPorEmpresa.length} unidades
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Volume financeiro e representatividade percentual de cada unidade no período.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rankingPorEmpresa.map((emp) => (
                <Link
                  key={emp.id}
                  href={`/vendas?empresa=${emp.id}`}
                  className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/20 p-3.5 hover:bg-muted/40 transition-colors group cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors truncate">
                      {emp.nome}
                    </span>
                    <Badge variant="secondary" className="font-mono text-[11px] shrink-0 font-bold">
                      {formatarPercentual(emp.percentual, 1)}
                    </Badge>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-mono text-base font-extrabold text-foreground">
                      {formatarMoeda(emp.faturamento)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {emp.pedidos} NF · margem {emp.coberturaCusto > 0 ? formatarPercentual(emp.margemBruta, 1) : "—"}
                    </span>
                  </div>
                  {/* Barra de Progresso Visual */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, emp.percentual))}%` }}
                    />
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Linha de Rankings e Top Produtos com Drill-Down Clicável */}
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Top Produtos */}
        <div className="lg:col-span-6 flex flex-col">
          <Card className="border-0 shadow-none h-full flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold text-foreground">
                  Top Produtos por {metricaTopProdutos === "lucro" ? "Lucro" : "Faturamento"}
                </CardTitle>
                <FiltroRelatorio
                  rotulo="Métrica dos produtos"
                  valor={metricaTopProdutos}
                  onChange={(valor) => setMetricaTopProdutos(valor as "faturamento" | "lucro")}
                  opcoes={[
                    { valor: "faturamento", rotulo: "Faturamento" },
                    { valor: "lucro", rotulo: "Lucro bruto" },
                  ]}
                />
              </div>
              <CardDescription className="text-xs">
                Produtos com maior {metricaTopProdutos === "lucro" ? "contribuição ao lucro" : "volume financeiro vendido"} no período.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <GraficoProdutos
                dados={topProdutos}
                empresaId={empresaId}
                rotuloMetrica={metricaTopProdutos === "lucro" ? "lucro bruto" : "faturamento"}
              />
            </CardContent>
          </Card>
        </div>

        {/* Departamentos */}
        <div className="lg:col-span-6 flex flex-col">
          <RankingCard
            descricao="Participação de cada departamento no faturamento."
            itens={resumo.porDepartamento}
            titulo="Departamentos"
            empresaId={empresaId}
            drilldownParam="departamento"
          />
        </div>

        {/* Vendedores */}
        <div className="lg:col-span-6 flex flex-col">
          <RankingCard
            descricao="Vendas por vendedor."
            itens={resumo.porVendedor}
            titulo="Vendedores"
            empresaId={empresaId}
            drilldownParam="vendedor"
          />
        </div>

        {/* Formas de Pagamento (Pie / Donut Chart Bklit Style) */}
        <div className="lg:col-span-6 flex flex-col">
          <PieChartCard
            descricao="Distribuição dos recebimentos declarados nas notas."
            itens={resumo.porFormaPagamento}
            titulo="Formas de Pagamento"
            empresaId={empresaId}
            drilldownParam="formaPagamento"
          />
        </div>
      </section>

      {/* Footer Executivo */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-primary" />
          <span>
            Dados consolidados via API Syspro ERP. Filtros e agregações processados localmente.
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => consultar()}
          disabled={loading}
          className="h-8 gap-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
        >
          <RotateCwIcon className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Atualizar Dashboard
        </Button>
      </div>
    </div>
  );
}
