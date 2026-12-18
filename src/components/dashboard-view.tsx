"use client";

import { useVendasInicial } from "@/hooks/use-vendas-inicial";

import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { indicadoresEficiencia360, linhasExecutivas360, COLUNAS_EXECUTIVAS_360, OBSERVACOES_EXECUTIVAS_360, type Dominio360Snapshot, type Alerta360 } from "@/lib/visao-360-export";
const Visao360Charts = dynamic(()=>import("@/components/analytics/visao-360-charts").then(m=>m.Visao360Charts),{ssr:false,loading:()=> <Skeleton className="h-40"/>});
import { Visao360Dominios, type Acessos360 } from "@/components/visao-360-dominios";
import { coberturaRentabilidade, indicadoresComerciais, rastrearIndicador } from "@/lib/analytics-contract";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import { useClientReady } from "@/hooks/use-client-ready";
import { useDashboardPreferences } from "@/hooks/use-dashboard-preferences";
import { PREFERENCIAS_DASHBOARD_PADRAO } from "@/lib/dashboard-preferences";
import Link from "next/link";
import {
  Building2Icon,
  DollarSignIcon,
  FileText,
  ShoppingCart,
  Settings2,
  UsersRound,
  Percent,
} from "lucide-react";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import {
  agregarMetricasDiarias,
  type MetricaDeVendas,
  consolidarProdutosVenda,
  rankearProdutosConsolidados,
  analiseEmpresas,
  resumoVendas,
  calcularVariacao,
  calcularDestaques,
  formatarDataInputParaBR,
} from "@/lib/vendas";
import { serieEvolucaoDashboard } from "@/lib/dashboard-series";
import { buscarVendasApi } from "@/lib/vendas-client";
import { reportQueryKeys } from "@/lib/query-key";
import { FileShareDialog } from "@/components/file-share-dialog";
import { exportarPdfDashboard, exportarPdfAnalitico } from "@/lib/pdf-export";
import { GraficoFaturamento, GraficoProdutos } from "@/components/sales-charts";
import {
  DateRangeFilter,
  periodoMesAtual,
  type Periodo,
} from "@/components/date-range-filter";
import { erroPeriodo } from "@/lib/periodo";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { KpiCard } from "@/components/kpi-card";
import { RankingCard } from "@/components/ranking-card";
import { PieChartCard } from "@/components/pie-chart-card";
import { ExportDropdown } from "@/components/export-dropdown";
import { FeedbackState } from "@/components/feedback-state";
import { toast } from "sonner";
import { escopoEmpresas } from "@/lib/report-company-scope";
import { resolverEmpresaSelecionada } from "@/lib/empresa-selecao";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Drawer } from "@/components/ui/drawer";
import { DetailDialog } from "@/components/ui/dialog";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ComparacaoPeriodo } from "@/components/relatorios/comparacao-periodo";
import { OportunidadesView } from "@/components/oportunidades-view";
import { FiltroRelatorio } from "@/components/relatorios/filtro-relatorio";
import { oportunidadeRecuperacao } from "@/lib/oportunidades-clientes";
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
  pagina?: "dashboard" | "oportunidades";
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
  initialConsultaEm?: string;
  acessos360?: Acessos360;
  podeVerVendas?: boolean;
  alvoDias360?: number;
  usuarioId360?: string;
  carregarComparacaoInicial?: boolean;
}

import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";

export function DashboardView(props: Props) {
  const empresaId = resolverEmpresaSelecionada(props.empresaInicial,props.empresas);
  const periodo = props.initialPeriod ?? periodoMesAtual();
  const inicial = useVendasInicial(empresaId,periodo,props.initialVendas === undefined);
  if (inicial.carregando) return <FeedbackState variant="loading" title="Consultando indicadores" />;
  return <DashboardViewContent {...props} empresaId={empresaId} initialVendas={props.initialVendas ?? inicial.vendas} initialError={props.initialError ?? inicial.erro} initialConsultaEm={props.initialConsultaEm ?? inicial.consultadoEm} carregarComparacaoInicial={props.carregarComparacaoInicial && !inicial.erro} />;
}

function DashboardViewContent({
  pagina = "dashboard",
  empresas,
  empresaId,
  initialPeriod,
  initialVendas = [],
  initialPeriodoAnterior,
  initialModoComparacao = "mes-anterior",
  initialComparacaoPersonalizada,
  initialVendasAnteriores = [],
  initialComparacaoDisponivel = true,
  initialError,
  initialConsultaEm,
  acessos360 = {compras:false,entregas:false,financeiro:false,relatorios:false},
  podeVerVendas = false,
  alvoDias360 = 30,
  usuarioId360,
  carregarComparacaoInicial = false,
}: Props & { empresaId: string }) {
  const central = pagina === "oportunidades";
  const pronto = useClientReady();
  const queryClient = useQueryClient();

  const [periodo, setPeriodo] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
  const [revisao360,setRevisao360]=useState(0);
  const [integradaSolicitada,setIntegradaSolicitada]=useState(false);
  const [snapshot360,setSnapshot360]=useState<Dominio360Snapshot[]>([]);
  const [preferencias,atualizarPreferencias]=useDashboardPreferences(usuarioId360);
  const [preferenciasAbertas,setPreferenciasAbertas]=useState(false);
  const [exportando360,setExportando360]=useState(false);
  const [arquivo360,setArquivo360]=useState<File|null>(null);
  const geracao360=useRef(0);
  const receberSnapshot360=useCallback((s:Dominio360Snapshot[])=>{geracao360.current++;setArquivo360(null);setSnapshot360(s);},[setArquivo360,setSnapshot360]);
  useEffect(()=>()=>{geracao360.current++;},[]);
  const avancadoEfetivo=preferencias.diagnosticoAberto;
  function alternarAvancado(){atualizarPreferencias({diagnosticoAberto:!avancadoEfetivo});}

  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo>(initialPeriod ?? periodoMesAtual());
  const [comparacaoDisponivel, setComparacaoDisponivel] = useState(initialComparacaoDisponivel);
  const [loading, setLoading] = useState(false);
  const [revalidando,setRevalidando]=useState(false);
  const [falhaAtualizacao,setFalhaAtualizacao]=useState<string|null>(null);
  const consultando=loading||revalidando;
  const [comparando, setComparando] = useState(carregarComparacaoInicial);
  const consultaAtiva = useRef<AbortController | null>(null);
  useEffect(() => () => consultaAtiva.current?.abort(), []);
  const [vendas, setVendas] = useState<(VendaProduto | VendaComEmpresa)[]>(initialVendas);
  const [vendasAnteriores, setVendasAnteriores] = useState<(VendaProduto | VendaComEmpresa)[]>(
    initialVendasAnteriores,
  );
  const [erro, setErro] = useState<string | null>(initialError ?? null);
  const metrica=preferencias.metrica;
  const metricaTopProdutos=preferencias.metricaProdutos;
  const setMetrica=(valor:MetricaDeVendas)=>atualizarPreferencias({metrica:valor});
  const setMetricaTopProdutos=(valor:"faturamento"|"lucro")=>atualizarPreferencias({metricaProdutos:valor});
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
  const [ultimaConsulta, setUltimaConsulta] = useState<string | null>(initialConsultaEm ?? null);

  useEffect(() => {
    if (!carregarComparacaoInicial || !empresaId || !initialPeriodoAnterior) return;
    const controller = new AbortController();
    consultaAtiva.current = controller;
    buscarVendasApi(empresaId, initialPeriodoAnterior, { signal: controller.signal, queryClient })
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
  }, [carregarComparacaoInicial, empresaId, initialPeriodoAnterior, queryClient]);

  const resumo = useMemo(() => resumoVendas(vendas), [vendas]);
  const resumoAnterior = useMemo(
    () => (comparacaoDisponivel && !erro ? resumoVendas(vendasAnteriores) : null),
    [vendasAnteriores, comparacaoDisponivel, erro],
  );

  const indicadores = useMemo(() => indicadoresComerciais(resumo), [resumo]);
  const indicadoresAnteriores = useMemo(() => resumoAnterior ? indicadoresComerciais(resumoAnterior) : null, [resumoAnterior]);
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
      indicadores.ticket.status === "observed" && indicadoresAnteriores?.ticket.status === "observed"
        ? calcularVariacao(indicadores.ticket.value, indicadoresAnteriores.ticket.value)
        : null,
    [indicadores, indicadoresAnteriores],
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

  const variacaoLucroBruto = useMemo(
    () =>
      resumoAnterior && coberturaRentabilidade(resumo.coberturaCusto, resumo.faturamentoComCusto) === "complete" && coberturaRentabilidade(resumoAnterior.coberturaCusto, resumoAnterior.faturamentoComCusto) === "complete"
        ? calcularVariacao(resumo.lucroBruto, resumoAnterior.lucroBruto)
        : null,
    [resumo.lucroBruto, resumo.faturamentoComCusto, resumo.coberturaCusto, resumoAnterior],
  );

  const metricasDiarias = useMemo(() => central ? [] : agregarMetricasDiarias(vendas), [central,vendas]);
  const metricasDiariasAnteriores = useMemo(
    () => !central && comparacaoDisponivel ? agregarMetricasDiarias(vendasAnteriores) : [],
    [central,vendasAnteriores, comparacaoDisponivel],
  );
  const serieDaMetrica = useMemo(
    () => central ? [] : serieEvolucaoDashboard(
      metricasDiarias, metricasDiariasAnteriores, metrica,
      periodoConsultado, comparacaoDisponivel ? periodoAnterior : undefined,
    ),
    [central,metricasDiarias, metricasDiariasAnteriores, metrica, periodoConsultado, periodoAnterior, comparacaoDisponivel],
  );

  const produtosConsolidados = useMemo(() => consolidarProdutosVenda(vendas), [vendas]);
  const rankingProdutosCompleto=useMemo(()=>central||!preferencias.mostrarRankings?[]:rankearProdutosConsolidados(metricaTopProdutos==="lucro"?produtosConsolidados.filter(p=>p.faturamentoComCusto>0):produtosConsolidados,Number.MAX_SAFE_INTEGER,metricaTopProdutos),[central,preferencias.mostrarRankings,produtosConsolidados,metricaTopProdutos]);
  const topProdutos=useMemo(()=>rankingProdutosCompleto.slice(0,5),[rankingProdutosCompleto]);
  const destaques = useMemo<ReturnType<typeof calcularDestaques>>(() => central ? {} : calcularDestaques(vendas, resumo), [central,vendas, resumo]);
  const sparklines = useMemo(() => {
    const serie = (m:MetricaDeVendas) => central ? [] : serieEvolucaoDashboard(metricasDiarias,[],m,periodoConsultado).map(p=>p.total);
    return {faturamento:serie("faturamento"),ticket:serie("ticket"),pedidos:serie("notas")};
  }, [central,metricasDiarias,periodoConsultado]);
  const sparklineFaturamento = sparklines.faturamento;
  const sparklineTicket = sparklines.ticket;
  const sparklinePedidos = sparklines.pedidos;

  const rankingPorEmpresa = useMemo(() => central ? [] : analiseEmpresas(vendas), [central,vendas]);

  const alertasGerenciais = useMemo(
    () => central && !loading && !erro && acessos360.relatorios ? gerarAlertasGerenciais(
      vendas,
      comparacaoDisponivel ? vendasAnteriores : [],
      Number.POSITIVE_INFINITY,
      comparacaoDisponivel,
      { produtos: produtosConsolidados, resumo, faturamentoAtual: resumo.faturamento, faturamentoAnterior: comparacaoDisponivel ? resumoAnterior?.faturamento : undefined },
    ) : [],
    [central, loading, erro, acessos360.relatorios, vendas, vendasAnteriores, comparacaoDisponivel, produtosConsolidados, resumo, resumoAnterior],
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
    let ant:Periodo;
    try { ant=resolverComparacao(periodoDaConsulta,modoComparacao,comparacaoPersonalizada); }
    catch(causa){toast.error(causa instanceof Error?causa.message:"Comparação inválida.");return;}
    const mesmoRecorte=Boolean(ultimaConsulta&&!erro)&&periodoDaConsulta.inicial===periodoConsultado.inicial&&periodoDaConsulta.final===periodoConsultado.final&&modoComparacao===modoConsultado&&ant.inicial===periodoAnterior.inicial&&ant.final===periodoAnterior.final;
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(!mesmoRecorte);
    setRevalidando(mesmoRecorte);
    setFalhaAtualizacao(null);
    geracao360.current++;
    setArquivo360(null);
    setComparando(false);
    setErro(null);

    try {
      const dadosAtual = await buscarVendasApi(empresaId, periodoDaConsulta, { signal: controller.signal, queryClient, forcarAtualizacao: mesmoRecorte });
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setVendas(dadosAtual);
      if(!mesmoRecorte){setVendasAnteriores([]);setComparacaoDisponivel(false);}
      setSnapshot360(anteriores=>mesmoRecorte?anteriores.map(d=>d.estado==="not-applicable"?d:{...d,estado:"loading"}):[]);
      setComparando(true);
      setLoading(false);
      setRevalidando(false);
      setPeriodoConsultado(periodoDaConsulta);
      setRevisao360(v=>mesmoRecorte&&(central||integradaSolicitada)?v+1:0);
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

      const consultado=queryClient.getQueryState(reportQueryKeys.vendas(empresaId,periodoDaConsulta))?.dataUpdatedAt;
      setUltimaConsulta(consultado?new Date(consultado).toISOString():null);
      try {
        const anterior = await buscarVendasApi(empresaId, ant, { signal: controller.signal, queryClient, forcarAtualizacao: mesmoRecorte });
        if (controller.signal.aborted || consultaAtiva.current !== controller) return;
        setVendasAnteriores(anterior);
        setComparacaoDisponivel(true);
      } catch {
        if (controller.signal.aborted || consultaAtiva.current !== controller) return;
        setComparacaoDisponivel(false);
      }
      if (!controller.signal.aborted && consultaAtiva.current === controller) toast.success("Consulta concluída.");
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      const mensagem =
        causa instanceof Error ? causa.message : "Erro ao carregar o dashboard.";
      if(ultimaConsulta&&!erro)setFalhaAtualizacao(mensagem);
      else setErro(mensagem);
      toast.error(mensagem);
    } finally {
      if (!controller.signal.aborted && consultaAtiva.current === controller) {
        consultaAtiva.current = null;
        setLoading(false);
        setRevalidando(false);
        setComparando(false);
      }
    }
  }

  async function repetirComparacao(){
    if(consultando||comparando||erro||!empresaId)return;
    consultaAtiva.current?.abort();
    const controller=new AbortController();
    consultaAtiva.current=controller;
    setComparando(true);
    geracao360.current++;setArquivo360(null);
    try{
      const dados=await buscarVendasApi(empresaId,periodoAnterior,{signal:controller.signal,queryClient,forcarAtualizacao:true});
      if(!controller.signal.aborted&&consultaAtiva.current===controller){setVendasAnteriores(dados);setComparacaoDisponivel(true);}
    }catch{
      if(!controller.signal.aborted&&consultaAtiva.current===controller)setComparacaoDisponivel(false);
    }finally{
      if(!controller.signal.aborted&&consultaAtiva.current===controller){consultaAtiva.current=null;setComparando(false);}
    }
  }

  async function handleExportarPdf(modo: "download" | "imprimir" | "arquivo" = "download") {
    if (vendas.length === 0) {
      toast.error("Não há dados para exportar no período selecionado.");
      return;
    }
    try {
    const arquivo=await exportarPdfDashboard({
      contexto: {
        empresaNome: nomeEmpresa,
        cnpj: empresaId === "todas" ? undefined : empresaAtual?.cnpj,
        periodo: periodoConsultado,
        periodoComparacao: comparacaoDisponivel ? periodoAnterior : undefined,
        modoComparacao: comparacaoDisponivel ? rotuloModoComparacao(modoConsultado) : undefined,
      },
      resumo,
      topProdutos,
      metricaProdutos: metricaTopProdutos,
      modo,
    });
    if(modo==="arquivo")return arquivo;
    if (modo === "download") {
      toast.success("Relatório PDF do Dashboard gerado com sucesso!");
    } else {
      toast.success("Documento preparado para impressão.");
    }
    } catch {
      toast.error("Não foi possível gerar o PDF do dashboard. Tente novamente.");
    }
  }

  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const acionadorFiltros = useRef<HTMLButtonElement>(null);
  const filtrosPendentes = periodo.inicial !== periodoConsultado.inicial ||
    periodo.final !== periodoConsultado.final || modoComparacao !== modoConsultado ||
    (modoComparacao === "personalizado" && (comparacaoPersonalizada.inicial !== periodoAnterior.inicial ||
      comparacaoPersonalizada.final !== periodoAnterior.final));
  function renderFiltros(mobile = false) {
    return (<div className="flex min-w-0 flex-wrap items-end gap-3">
            <section className="min-w-0" aria-label="Período">
              <div className="mb-1 text-xs font-medium">Período</div>
              <DateRangeFilter value={periodo} onChange={setPeriodo}
                onConsultar={mobile ? undefined : consultar} loading={consultando} compact persistirCookie={false} />
            </section>
            <section className="min-w-0" aria-label="Comparação">
              <div className="mb-1 text-xs font-medium">Comparação</div>
              <ComparacaoPeriodo periodo={periodo} modo={modoComparacao}
                personalizado={comparacaoPersonalizada} onModo={setModoComparacao}
                onPersonalizado={setComparacaoPersonalizada} loading={consultando} />
            </section>
          </div>);
  }

  const empresaAtual = empresas.find((e) => e.id === empresaId);
  const quantidadeEmpresas=empresaId==="todas"?empresas.length:empresaId.includes(",")?empresaId.split(",").length:empresaId?1:0;
  const nomeEmpresa=empresaId==="todas"?`Todas as empresas (${empresas.length})`:empresaId.includes(",")?`Consolidado (${quantidadeEmpresas} empresas)`:empresaAtual?.razaoSocial??"Empresa selecionada";
  const contextoKpi = {empresaId, empresaNome: nomeEmpresa, periodo: periodoConsultado};
  const recuperacao=useMemo(()=>central&&!loading&&!erro&&acessos360.relatorios&&empresaId!=="todas"&&!empresaId.includes(",")?oportunidadeRecuperacao(vendas,vendasAnteriores,periodoConsultado,periodoAnterior,comparacaoDisponivel):null,[central,loading,erro,acessos360.relatorios,empresaId,vendas,vendasAnteriores,periodoConsultado,periodoAnterior,comparacaoDisponivel]);
  const alertas360=useMemo<Alerta360[]>(()=>central?[
    ...(recuperacao ? [{...recuperacao,dominio:"Comercial",href:"/relatorios?"+new URLSearchParams({empresa:empresaId,aba:"clientes",periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final,comparacao:modoConsultado,...(modoConsultado==="personalizado"?{comparacaoInicial:periodoAnterior.inicial,comparacaoFinal:periodoAnterior.final}:{})})}] : []),
    ...(!loading&&!erro&&acessos360.relatorios?alertasGerenciais.map(a=>({id:"comercial-"+a.id,titulo:a.titulo,detalhe:a.detalhe,nivel:a.nivel,natureza:a.natureza,prioridade:a.prioridade,score:a.score,impacto:a.impacto,tipoImpacto:a.tipoImpacto,evidencias:a.evidencias,totalEvidencias:a.totalEvidencias,acao:a.acao,dominio:"Comercial",href:"/relatorios?"+new URLSearchParams({empresa:empresaId,aba:a.relatorio,periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final,comparacao:modoConsultado,...(modoConsultado==="personalizado"?{comparacaoInicial:periodoAnterior.inicial,comparacaoFinal:periodoAnterior.final}:{})})})):[]),
    ...(!loading?snapshot360.flatMap(d=>d.alertas):[])
  ]:[],[central,recuperacao,loading,erro,acessos360.relatorios,alertasGerenciais,empresaId,periodoConsultado,modoConsultado,periodoAnterior,snapshot360]);
  const dominiosEsperados=Number(acessos360.compras)+Number(acessos360.entregas)+2*Number(acessos360.financeiro);
  const integradaAplicavel=dominiosEsperados>0&&Boolean(empresaId)&&empresaId!=="todas"&&!empresaId.includes(",");
  const diferida=!central&&integradaAplicavel&&!integradaSolicitada;
  const pendentes360=Math.max(0,dominiosEsperados-snapshot360.length)+snapshot360.filter(d=>d.estado==="loading").length;
  const indisponiveis360=snapshot360.filter(d=>d.estado==="error").length+(erro?1:0);
  const escopoOportunidades=useMemo(()=>({empresaId,periodo:periodoConsultado,anterior:comparacaoDisponivel?periodoAnterior:undefined}),[empresaId,periodoConsultado,comparacaoDisponivel,periodoAnterior]);
  const comercialPendente=consultando||comparando||!!falhaAtualizacao||!empresaId;
  const executivoPendente=comercialPendente||pendentes360>0||diferida;
  const snapshotExportacao=useMemo(()=>({vendas,vendasAnteriores,snapshot360,comparacaoDisponivel}),[vendas,vendasAnteriores,snapshot360,comparacaoDisponivel]);
  function linhasExecutivas(){return linhasExecutivas360({empresa:nomeEmpresa,periodo:periodoConsultado,comparacao:periodoAnterior,resumo:erro?null:resumo,anterior:resumoAnterior,dominios:snapshot360});}
  async function prepararExecutivo(formato:"csv"|"xlsx"){
    if(executivoPendente)return;
    const linhas=linhasExecutivas();
    if(formato==="csv"){
      const {prepararArquivoCsv}=await import("@/lib/exportar-csv");
      return prepararArquivoCsv("visao-360-executiva",[...COLUNAS_EXECUTIVAS_360],linhas);
    }
    const {prepararArquivoXlsx}=await import("@/lib/exportar-xlsx");
    return prepararArquivoXlsx("visao-360-executiva",[...COLUNAS_EXECUTIVAS_360],linhas);
  }
  async function prepararDetalhes(formato:"csv"|"xlsx"|"pdf"){
    if(comercialPendente||erro||!vendas.length)return;
    const {linhasDetalhes360,celulasDetalhes360,COLUNAS_DETALHES_360}=await import("@/lib/visao-360-detalhes");
    const linhas=celulasDetalhes360(linhasDetalhes360({empresa:nomeEmpresa,periodo:periodoConsultado,comparacao:periodoAnterior,vendas,anteriores:comparacaoDisponivel?vendasAnteriores:null,produtos:produtosConsolidados,resumo,resumoAnterior}),formato);
    const colunas=[...COLUNAS_DETALHES_360];
    const nome="visao-360-analises-"+periodoConsultado.inicial+"-"+periodoConsultado.final;
    if(formato==="csv"){const {prepararArquivoCsv}=await import("@/lib/exportar-csv");return prepararArquivoCsv(nome,colunas,linhas);}
    if(formato==="xlsx"){const {prepararArquivoXlsx}=await import("@/lib/exportar-xlsx");return prepararArquivoXlsx(nome,colunas,linhas);}
    return exportarPdfAnalitico({modo:"arquivo",titulo:"Visão 360 - Séries e análises comerciais",contexto:{empresaNome:nomeEmpresa,periodo:periodoConsultado,periodoComparacao:comparacaoDisponivel?periodoAnterior:undefined},colunas,linhas,orientacao:"landscape",observacoes:"Coleção integral das análises comerciais do dashboard, inclusive categorias elegíveis além do top visual. Não contém documentos brutos. Indicadores de naturezas distintas não são somáveis. O detalhamento de domínios operacionais permanece nos relatórios de origem."});
  }
  async function exportar360(){
    if(executivoPendente||exportando360)return;
    setExportando360(true);
    const geracao=++geracao360.current;
    try{
      const arquivo=await exportarPdfAnalitico({modo:"arquivo",titulo:"Visão 360 - Resumo executivo",contexto:{empresaNome:nomeEmpresa,periodo:periodoConsultado,periodoComparacao:comparacaoDisponivel?periodoAnterior:undefined},colunas:[...COLUNAS_EXECUTIVAS_360],linhas:linhasExecutivas(),orientacao:"landscape",observacoes:OBSERVACOES_EXECUTIVAS_360});
      if(arquivo&&geracao===geracao360.current)setArquivo360(arquivo);
    }catch{toast.error("Não foi possível gerar a Visão 360.");}finally{setExportando360(false);}
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
      {arquivo360&&!consultando&&!falhaAtualizacao&&!comparando&&pendentes360===0&&<FileShareDialog arquivo={arquivo360} onClose={()=>setArquivo360(null)}/>}
      <PageHeader
        titulo={central?"Central de oportunidades":"Visão 360°"}
        meta={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-medium text-foreground">
              {nomeEmpresa}
            </span>
            <span>{formatarDataInputParaBR(periodoConsultado.inicial)} a {formatarDataInputParaBR(periodoConsultado.final)}</span>
            {ultimaConsulta ? <span>Consulta concluída às {new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"}).format(new Date(ultimaConsulta))}</span> : null}
          </span>
        }
        acoes={<>
          <div className="md:hidden">
            <Button ref={acionadorFiltros} disabled={!pronto} variant="outline" size="sm" className="min-h-11" onClick={() => setFiltrosAbertos(true)} aria-haspopup="dialog" aria-expanded={filtrosAbertos}>
              Filtros e período
            </Button>
          </div>
          {!central&&<Button variant="outline" size="sm" className="min-h-11 min-w-11 sm:min-h-9 sm:min-w-9" aria-label="Preferências do dashboard" title="Preferências do dashboard" onClick={()=>setPreferenciasAbertas(true)} aria-haspopup="dialog"><Settings2 className="size-4" aria-hidden/></Button>}
          {!central&&<ExportDropdown
            extras={[{id:"pdf-executivo",titulo:"PDF executivo",descricao:diferida?"Carregue a visão integrada antes de exportar":"Resumo completo da Visão 360°",onSelect:()=>void exportar360(),disabled:executivoPendente||exportando360},...(["xlsx","csv","pdf"] as const).map(formato=>({id:"detalhes-"+formato,titulo:formato==="xlsx"?"Excel de análises (.xlsx)":formato==="csv"?"CSV de análises":"PDF de análises",descricao:"Séries e categorias comerciais completas",prepararArquivo:()=>prepararDetalhes(formato),disabled:comercialPendente||!!erro||vendas.length===0}))]}
            prepararPdf={()=>handleExportarPdf("arquivo")}
            prepararCsv={()=>prepararExecutivo("csv")}
            prepararExcel={()=>prepararExecutivo("xlsx")}
            csvLabel="CSV executivo"
            excelLabel="Excel executivo (.xlsx)"
            tabularDisabled={executivoPendente}
            snapshotExportacao={snapshotExportacao}
            chaveExportacao={JSON.stringify([empresaId,periodoConsultado,periodoAnterior,comparacaoDisponivel,revisao360,metricaTopProdutos])}
            onImprimir={() => handleExportarPdf("imprimir")}
            pdfDisabled={consultando || comparando || !!falhaAtualizacao || !!erro || vendas.length === 0}
            printDisabled={consultando || comparando || !!falhaAtualizacao || !!erro || vendas.length === 0}
            disabled={consultando || comparando || !!falhaAtualizacao}
            loading={exportando360}
            pdfLabel="PDF de vendas"
            label="Exportar dashboard"
            iconOnly
          />}
        </>}
      />

      <div className="hidden md:block">
        <SearchToolbar filtros={renderFiltros()} acoes={
          <Button size="sm" disabled={!pronto || consultando || !!erroPeriodo(periodo)} onClick={() => consultar()}>
            {consultando ? "Consultando..." : "Consultar"}
          </Button>
        } aviso={filtrosPendentes ? <span role="status">Alterações pendentes. Clique em Consultar.</span> : null} />
      </div>
      {filtrosPendentes && <span role="status" className="text-xs text-muted-foreground md:hidden">Alterações pendentes</span>}
      <Drawer aberto={filtrosAbertos} onOpenChange={setFiltrosAbertos} titulo="Filtros e período" retornoFoco={acionadorFiltros}>
        <div className="space-y-4 p-4">
          {renderFiltros(true)}
          <Button className="min-h-11 w-full" disabled={!pronto || consultando || !!erroPeriodo(periodo)} onClick={() => {
            setFiltrosAbertos(false);
            void consultar();
          }}>{consultando ? "Consultando..." : "Aplicar filtros"}</Button>
        </div>
      </Drawer>
      {!central&&<DetailDialog largura="compacta" aberto={preferenciasAbertas} onOpenChange={setPreferenciasAbertas} titulo="Preferências do dashboard"><div className="space-y-4 p-4">
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={preferencias.mostrarRankings} onChange={e=>atualizarPreferencias({mostrarRankings:e.target.checked})}/> Exibir rankings e distribuições comerciais</label>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={avancadoEfetivo} onChange={e=>atualizarPreferencias({diagnosticoAberto:e.target.checked})}/> Expandir diagnóstico avançado</label>
        <div className="flex flex-wrap justify-between gap-2"><Button variant="outline" onClick={()=>atualizarPreferencias(PREFERENCIAS_DASHBOARD_PADRAO)}>Restaurar padrão</Button><Button onClick={()=>setPreferenciasAbertas(false)}>Concluir</Button></div>
      </div></DetailDialog>}
      {revalidando&&<p role="status" className="text-xs text-muted-foreground">Atualizando o recorte aplicado. Os resultados anteriores permanecem visíveis até a nova consulta.</p>}
      {falhaAtualizacao&&<div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-atencao">Não foi possível atualizar: {falhaAtualizacao}. Exibindo a última consulta concluída.<Button variant="outline" size="sm" onClick={()=>void consultar()}>Tentar novamente</Button></div>}
      {comparando ? <p role="status" className="text-xs text-muted-foreground">Carregando comparativo…</p> : null}
      {!erro && !comparando && !comparacaoDisponivel && (
        <p className="text-xs text-atencao" role="status">
          Comparativo indisponível. Os dados atuais permanecem válidos. <Button type="button" variant="ghost" size="sm" onClick={()=>void repetirComparacao()}>Repetir comparação</Button>
        </p>
      )}

      {erro ? (
        <FeedbackState
          variant="error"
          title="Falha na atualização"
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {!central && !loading && !erro && vendas.length === 0 ? (
        <FeedbackState
          variant="empty"
          title="Nenhuma venda no período"
          description="Altere os filtros."
          onRetry={() => consultar()}
          retryLabel="Consultar novamente"
        />
      ) : null}



      {central ? <>
        {!loading&&<Visao360Dominios key={JSON.stringify([empresaId,periodoConsultado])} revisao={revisao360} empresaId={empresaId} periodo={periodoConsultado} acessos={acessos360} alvoDias={alvoDias360} onSnapshot={receberSnapshot360} somenteSinais/>}
        {loading?<Skeleton className="h-32"/>:<OportunidadesView key={JSON.stringify([empresaId,periodoConsultado,modoConsultado,periodoAnterior])} alertas={alertas360} escopo={escopoOportunidades} contexto={{empresaNome:nomeEmpresa,cnpj:empresaAtual?.cnpj,quantidadeEmpresas,periodo:periodoConsultado,periodoComparacao:comparacaoDisponivel?periodoAnterior:undefined,modoComparacao:comparacaoDisponivel?rotuloModoComparacao(modoConsultado):undefined}} pendentes={pendentes360} indisponiveis={indisponiveis360} empresasConsolidadas={empresaId==="todas"||empresaId.includes(",")?escopoEmpresas(empresaId,empresas).map(e=>e.id):[]} revisao={revisao360} comparando={comparando} atualizando={revalidando||!!falhaAtualizacao} podeAcompanhar={Boolean(dominiosEsperados||acessos360.relatorios)&&!!empresaId&&empresaId!=="todas"&&!empresaId.includes(",")} temDominios={Boolean(dominiosEsperados||acessos360.relatorios)}/>}
      </> : <>
            {/* Linha de KPIs Executivos */}
      {!erro && (loading || vendas.length > 0) && <section
        aria-busy={loading}
        className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2 sm:gap-y-4 md:grid-cols-3 2xl:grid-cols-6"
        aria-label="Indicadores principais"
      >
        {loading ? (
          Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="min-w-0 border-t border-linha pt-2 sm:pt-3">
              <Skeleton className="h-2.5 w-20 max-w-full" />
              <Skeleton className="mt-2 h-6 w-28 max-w-full" />
              <Skeleton className="mt-3 h-2.5 w-24 max-w-full" />
            </div>
          ))
        ) : (
          <>
            <KpiCard
              titulo="Faturamento"
              rastreabilidade={rastrearIndicador("faturamento", resumo, contextoKpi, podeVerVendas)}
              unidade="R$"
              valor={indicadores.faturamento.status === "observed" ? formatarNumero(indicadores.faturamento.value, 2) : "—"}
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
              titulo="Lucro bruto coberto"
              rastreabilidade={rastrearIndicador("lucroBruto", resumo, contextoKpi, podeVerVendas)}
              valor={indicadores.lucroBruto.status === "observed" ? formatarMoeda(indicadores.lucroBruto.value) : "—"}
              subtitulo={resumo.faturamentoComCusto > 0
                ? `${coberturaRentabilidade(resumo.coberturaCusto, resumo.faturamentoComCusto) === "complete" ? "" : "Base parcial ou não confirmada · "}Cobertura ${formatarPercentual(resumo.coberturaCusto, 1)}`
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
            <KpiCard
              titulo="Margem bruta coberta"
              rastreabilidade={rastrearIndicador("margemBruta", resumo, contextoKpi, podeVerVendas)}
              valor={indicadores.margemBruta.status==="observed"?formatarPercentual(indicadores.margemBruta.value,1):"—"}
              subtitulo={indicadores.coberturaCusto.status==="observed"?"Cobertura de custo "+formatarPercentual(indicadores.coberturaCusto.value,1):"Custo de reposição indisponível"}
              valorAnterior={indicadoresAnteriores?.margemBruta.status==="observed"&&resumoAnterior&&coberturaRentabilidade(resumoAnterior.coberturaCusto,resumoAnterior.faturamentoComCusto)==="complete"?formatarPercentual(indicadoresAnteriores.margemBruta.value,1):undefined}
              periodoComparado={periodoAnteriorFormatado}
              icone={Percent}
            />

            <KpiCard
              titulo="Documentos faturados"
              rastreabilidade={rastrearIndicador("notas", resumo, contextoKpi, podeVerVendas)}
              valor={indicadores.notas.status === "observed" ? formatarNumero(indicadores.notas.value, 0) : "—"}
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
              rastreabilidade={rastrearIndicador("ticket", resumo, contextoKpi, podeVerVendas)}
              unidade="R$"
              valor={indicadores.ticket.status === "observed" ? formatarNumero(indicadores.ticket.value, 2) : "—"}
              variacao={variacaoTicket?.texto}
              valorAnterior={
                indicadoresAnteriores?.ticket.status === "observed" ? formatarMoeda(indicadoresAnteriores.ticket.value) : undefined
              }
              periodoComparado={periodoAnteriorFormatado}
              tendenciaPositiva={variacaoTicket?.positivo}
              neutro={variacaoTicket?.neutro || variacaoTicket?.semBase}
              icone={FileText}
              sparklineData={sparklineTicket}
            />

            <KpiCard
              titulo="Clientes Identificados"
              rastreabilidade={rastrearIndicador("clientesIdentificados", resumo, contextoKpi, podeVerVendas)}
              valor={indicadores.clientesIdentificados.status === "observed" ? formatarNumero(indicadores.clientesIdentificados.value, 0) : "—"}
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


          </>
        )}
      </section>}


      {!loading && !erro && vendas.length > 0 && <>
      <section className="grid min-w-0 gap-3 sm:gap-4 xl:grid-cols-12">
        {/* Série temporal */}
        <Card className="min-w-0 border-0 shadow-none xl:col-span-8 flex flex-col justify-between">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-2">
            <div>
              <CardTitle className="text-base font-semibold text-foreground">
                Evolução diária
              </CardTitle>
              <CardDescription className="text-xs">
                {comparando ? "Atualizando período de comparação..." : comparacaoDisponivel
                  ? `Comparando com ${periodoAnteriorFormatado}`
                  : "Somente o período atual"}
              </CardDescription>
            </div>


            <div role="group" aria-label="Métrica da evolução diária" className="flex w-full min-w-0 flex-wrap items-center gap-1 rounded-lg bg-muted/40 p-1 sm:w-auto sm:self-auto">
              {[
                { id: "faturamento", label: "Faturamento" },
                { id: "notas", label: "Documentos faturados" },
                { id: "ticket", label: "Ticket médio" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetrica(m.id as MetricaDeVendas)}
                  aria-pressed={metrica === m.id}
                  className={`min-h-11 flex-1 rounded-md px-2 py-1 text-xs font-medium motion-safe:transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-ring sm:min-h-8 any-pointer-coarse:min-h-11 ${
                    metrica === m.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="min-w-0 pt-2 sm:pt-4">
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
        <Card className="min-w-0 border-0 shadow-none xl:col-span-4 flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-foreground">Destaques do período</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col divide-y divide-linha p-0">
            {destaques.melhorDia ? (
              <div className="px-3 py-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Melhor dia de vendas
                </span>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                  <span className="tabular-nums font-semibold text-foreground text-sm">
                    {formatarDataInputParaBR(destaques.melhorDia.data)}
                  </span>
                  <span className="num font-semibold text-foreground text-base">
                    {formatarMoeda(destaques.melhorDia.total)}
                  </span>
                </div>
                <span className="text-[length:var(--texto-xs)] text-muted-foreground">
                  {destaques.melhorDia.pedidos} documentos faturados
                </span>
              </div>
            ) : null}

            {destaques.maiorVenda ? (
              <div className="px-3 py-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Maior documento faturado
                </span>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                  <span className="min-w-0 flex-1 break-words font-medium text-foreground text-xs" title={destaques.maiorVenda.cliente}>
                    {destaques.maiorVenda.cliente}
                  </span>
                  <span className="num font-semibold text-foreground text-sm">
                    {formatarMoeda(destaques.maiorVenda.total)}
                  </span>
                </div>
                <span className="text-[length:var(--texto-xs)] text-muted-foreground font-mono">
                  NF nº {destaques.maiorVenda.numero}
                </span>
              </div>
            ) : null}

            {([
              ["Vendedor com maior faturamento", destaques.topVendedor],
              ["Departamento líder", destaques.topDepartamento],
              ["Forma de pagamento predominante", destaques.topPagamento],
            ] as const).map(([rotulo, item]) => item && <div key={rotulo} className="px-3 py-2.5">
              <span className="text-xs font-medium text-muted-foreground">{rotulo}</span>
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                <span className="min-w-0 flex-1 break-words text-sm font-medium">{item.nome}</span>
                <span className="num text-sm font-semibold">{formatarMoeda(item.total)}</span>
              </div>
              {resumo.faturamento>0&&<span className="text-xs text-muted-foreground">{formatarPercentual(item.percentual,1)} do faturamento</span>}
            </div>)}

            {!destaques.melhorDia && !destaques.maiorVenda && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Sem destaques para o período.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      </>}
      {!loading && (diferida?<section className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-linha pt-3" aria-label="Visão integrada"><div className="min-w-0"><h2 className="titulo-secao">Visão integrada da empresa</h2><p className="text-xs text-muted-foreground">Consulte estoque, entregas e financeiro quando necessário. O resumo executivo depende dessas bases.</p></div><Button type="button" variant="outline" size="sm" className="min-h-11 sm:min-h-9 any-pointer-coarse:min-h-11" disabled={!pronto} onClick={()=>setIntegradaSolicitada(true)}>Carregar visão integrada</Button></section>:<Visao360Dominios key={JSON.stringify([empresaId,periodoConsultado])} revisao={revisao360} empresaId={empresaId} periodo={periodoConsultado} acessos={acessos360} alvoDias={alvoDias360} onSnapshot={receberSnapshot360}/>)}
      {!loading&&!erro&&vendas.length>0&&<>
      {/* Quebra Executiva por Empresa (Modo Consolidado) */}
      {quantidadeEmpresas > 1 && rankingPorEmpresa.length > 1 && (
        <Card className="border-0 shadow-none">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2Icon className="size-4 text-primary" />
                <CardTitle className="text-base font-bold text-foreground">
                  Participação por empresa
                </CardTitle>
              </div>
              <Badge variant="outline" className="text-[length:var(--texto-xs)] font-mono">
                {rankingPorEmpresa.length} unidades
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-linha">
              {rankingPorEmpresa.map((emp) => {
                const conteudo=<div className="group flex min-w-0 flex-col gap-2 px-1 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-foreground group-hover:text-primary transition-colors break-words min-w-0">
                      {emp.nome}
                    </span>
                    <Badge variant="secondary" className="font-mono text-[length:var(--texto-xs)] shrink-0 font-bold">
                      {formatarPercentual(emp.percentual, 1)}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-1">
                    <span className="num text-base font-semibold text-foreground">
                      {formatarMoeda(emp.faturamento)}
                    </span>
                    <span className="text-[length:var(--texto-xs)] text-muted-foreground">
                      {emp.pedidos} NF · margem coberta {emp.coberturaCusto > 0 ? formatarPercentual(emp.margemBruta, 1) : "—"}
                    </span>
                  </div>
                  {/* Barra de Progresso Visual */}
                  {emp.percentual >= 0 && emp.percentual <= 100 && rankingPorEmpresa.every(item => item.percentual >= 0 && item.percentual <= 100) && <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary motion-safe:transition-[width] duration-150"
                      style={{ width: `${Math.min(100, Math.max(0, emp.percentual))}%` }}
                    />
                  </div>}
                </div>;
                return podeVerVendas?<Link key={emp.id} prefetch={false} href={"/vendas?"+new URLSearchParams({empresa:emp.id,periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final})} className="block rounded-md hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-ring">{conteudo}</Link>:<div key={emp.id}>{conteudo}</div>;
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Linha de Rankings e Top Produtos com Drill-Down Clicável */}
      {preferencias.mostrarRankings&&<section className="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-12">
        {/* Top Produtos */}
        <div className="min-w-0 lg:col-span-6 flex flex-col">
          <Card className="border-0 shadow-none h-full flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base font-bold text-foreground">
                  Produtos em destaque
                </CardTitle>
                <FiltroRelatorio
                  rotulo="Métrica dos produtos"
                  largura="w-36"
                  valor={metricaTopProdutos}
                  onChange={(valor) => setMetricaTopProdutos(valor as "faturamento" | "lucro")}
                  opcoes={[
                    { valor: "faturamento", rotulo: "Faturamento" },
                    { valor: "lucro", rotulo: "Lucro bruto coberto" },
                  ]}
                />
              </div>
            </CardHeader>
            <CardContent>
              {metricaTopProdutos==="lucro"&&<p className="mb-2 text-xs text-muted-foreground">Somente produtos com receita coberta por custo de reposição. Base parcial é identificada no detalhe.</p>}
              <GraficoProdutos
                dados={topProdutos}
                dadosDetalhe={rankingProdutosCompleto}
                detalharItens
                empresaId={podeVerVendas?empresaId:undefined}
                periodo={periodoConsultado}
                rotuloMetrica={metricaTopProdutos === "lucro" ? "lucro bruto coberto" : "faturamento"}
              />
            </CardContent>
          </Card>
        </div>

        {/* Departamentos */}
        <div className="min-w-0 lg:col-span-6 flex flex-col">
          <RankingCard
            descricao="Participação de cada departamento no faturamento."
            itens={resumo.porDepartamento}
            titulo="Departamentos"
            detalharItens
            empresaId={podeVerVendas?empresaId:undefined}
            periodo={periodoConsultado}
            drilldownParam="departamento"
          />
        </div>

        {/* Vendedores */}
        <div className="min-w-0 lg:col-span-6 flex flex-col">
          <RankingCard
            descricao="Participação no faturamento."
            itens={resumo.porVendedor}
            titulo="Vendedores"
            detalharItens
            empresaId={podeVerVendas?empresaId:undefined}
            periodo={periodoConsultado}
            drilldownParam="vendedor"
          />
        </div>

        {/* Formas de Pagamento (Pie / Donut Chart Bklit Style) */}
        <div className="min-w-0 lg:col-span-6 flex flex-col">
          <PieChartCard
            descricao="Faturamento por forma de pagamento declarada nas notas."
            itens={resumo.porFormaPagamento}
            titulo="Formas de Pagamento"
            detalharItens
            empresaId={podeVerVendas?empresaId:undefined}
            periodo={periodoConsultado}
            drilldownParam="formaPagamento"
          />
        </div>
      </section>}

      </>}
      {!loading && !erro && vendas.length>0&&<section className="space-y-3 border-t border-linha pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="titulo-secao">Diagnóstico avançado</h2></div><Button variant="outline" aria-expanded={Boolean(avancadoEfetivo)} onClick={alternarAvancado}>{avancadoEfetivo?"Recolher":"Expandir"}</Button></div>{avancadoEfetivo&&<>
        <MetricsStrip layout="relatorio" itens={[
          { rotulo: "Produtos por documento", valor: indicadores.produtosPorPedido.status==="observed"?formatarNumero(indicadores.produtosPorPedido.value,1):"—",definicao:"Média de produtos distintos por documento faturado." },
          ...indicadoresEficiencia360(resumo),
        ]}/>
        <Visao360Charts vendas={vendas} anteriores={comparacaoDisponivel?vendasAnteriores:null} periodo={periodoConsultado} produtos={produtosConsolidados} faturamentoAtual={resumo.faturamento} faturamentoAnterior={resumoAnterior?.faturamento} metrica={preferencias.metricaRentabilidade} onMetricaChange={valor=>atualizarPreferencias({metricaRentabilidade:valor})}/></>}</section>}
      </>}
    </div>
  );
}
