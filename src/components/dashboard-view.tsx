"use client";

import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import { linhasComerciais360, linhasDominios360, type Dominio360Snapshot, type Alerta360 } from "@/lib/visao-360-export";
const Visao360Charts = dynamic(()=>import("@/components/analytics/visao-360-charts").then(m=>m.Visao360Charts),{ssr:false,loading:()=> <Skeleton className="h-40"/>});
import { Visao360Dominios, type Acessos360 } from "@/components/visao-360-dominios";
import { coberturaRentabilidade, indicadoresComerciais, rastrearIndicador } from "@/lib/analytics-contract";
import { useMemo, useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Building2Icon,
  DollarSignIcon,
  FileText,
  ShoppingCart,
  UsersRound,
  Package,
  Percent,
} from "lucide-react";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import {
  agregarMetricasDiarias,
  compararMetricasDiarias,
  type MetricaDeVendas,
  consolidarProdutosVenda,
  rankearProdutosConsolidados,
  analiseEmpresas,
  resumoVendas,
  calcularVariacao,
  calcularDestaques,
  formatarDataInputParaBR,
} from "@/lib/vendas";
import { buscarVendasApi } from "@/lib/vendas-client";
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

export function DashboardView({
  pagina = "dashboard",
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
  initialConsultaEm,
  acessos360 = {compras:false,entregas:false,financeiro:false,relatorios:false},
  podeVerVendas = false,
  alvoDias360 = 30,
  usuarioId360,
  carregarComparacaoInicial = false,
}: Props) {
  const queryClient = useQueryClient();
  const empresaId = resolverEmpresaSelecionada(empresaInicial, empresas);

  const [periodo, setPeriodo] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
  const [revisao360,setRevisao360]=useState(0);
  const [snapshot360,setSnapshot360]=useState<Dominio360Snapshot[]>([]);
  const [avancado,setAvancado]=useState(false);
  const [exportando360,setExportando360]=useState(false);
  const [arquivo360,setArquivo360]=useState<File|null>(null);
  const geracao360=useRef(0);
  const receberSnapshot360=useCallback((s:Dominio360Snapshot[])=>{geracao360.current++;setArquivo360(null);setSnapshot360(s);},[setArquivo360,setSnapshot360]);
  useEffect(()=>()=>{geracao360.current++;},[]);
  const [preferencia360,setPreferencia360]=useState<{chave:string;aberto:boolean}|null>(null);
  const chave360=usuarioId360?"syspro:visao360:v1:"+usuarioId360:null;
  useEffect(() => {
    if (!chave360) return;
    const carregar = () => {
      let aberto = false;
      try { aberto = localStorage.getItem(chave360) === "advanced"; } catch { /* armazenamento indisponível */ }
      setPreferencia360({ chave: chave360, aberto });
    };
    const frame = requestAnimationFrame(carregar);
    const sincronizar = (event: StorageEvent) => {
      if (event.key === chave360 || event.key === null) carregar();
    };
    window.addEventListener("storage", sincronizar);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", sincronizar);
    };
  }, [chave360]);
  const avancadoEfetivo=chave360?preferencia360?.chave===chave360&&preferencia360.aberto:avancado;
  function alternarAvancado(){const aberto=!avancadoEfetivo;setAvancado(aberto);if(chave360){setPreferencia360({chave:chave360,aberto});try{localStorage.setItem(chave360,aberto?"advanced":"summary");}catch{}}}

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
  const [ultimaConsulta, setUltimaConsulta] = useState<string | null>(initialConsultaEm ?? null);

  useEffect(() => {
    if (!carregarComparacaoInicial || !empresaInicial || !initialPeriodoAnterior) return;
    const controller = new AbortController();
    consultaAtiva.current = controller;
    buscarVendasApi(empresaInicial, initialPeriodoAnterior, { signal: controller.signal, queryClient })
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
  }, [carregarComparacaoInicial, empresaInicial, initialPeriodoAnterior, queryClient]);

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

  const metricasDiarias = useMemo(() => agregarMetricasDiarias(vendas), [vendas]);
  const metricasDiariasAnteriores = useMemo(
    () => comparacaoDisponivel ? agregarMetricasDiarias(vendasAnteriores) : [],
    [vendasAnteriores, comparacaoDisponivel],
  );
  const serieDaMetrica = useMemo(
    () => compararMetricasDiarias(
      metricasDiarias, metricasDiariasAnteriores, metrica,
      periodoConsultado, comparacaoDisponivel ? periodoAnterior : undefined,
    ),
    [metricasDiarias, metricasDiariasAnteriores, metrica, periodoConsultado, periodoAnterior, comparacaoDisponivel],
  );

  const produtosConsolidados = useMemo(() => consolidarProdutosVenda(vendas), [vendas]);
  const topProdutos = useMemo(
    () => rankearProdutosConsolidados(produtosConsolidados, 5, metricaTopProdutos),
    [produtosConsolidados, metricaTopProdutos],
  );
  const destaques = useMemo(() => calcularDestaques(vendas, resumo), [vendas, resumo]);
  const sparklines = useMemo(() => ({
    faturamento: metricasDiarias.map(p => p.faturamento),
    ticket: metricasDiarias.map(p => p.ticket),
    pedidos: metricasDiarias.map(p => p.notas),
  }), [metricasDiarias]);
  const sparklineFaturamento = sparklines.faturamento;
  const sparklineTicket = sparklines.ticket;
  const sparklinePedidos = sparklines.pedidos;

  const rankingPorEmpresa = useMemo(() => analiseEmpresas(vendas), [vendas]);

  const alertasGerenciais = useMemo(
    () => gerarAlertasGerenciais(
      vendas,
      comparacaoDisponivel ? vendasAnteriores : [],
      Number.POSITIVE_INFINITY,
      comparacaoDisponivel,
      { produtos: produtosConsolidados, resumo, faturamentoAtual: resumo.faturamento, faturamentoAnterior: comparacaoDisponivel ? resumoAnterior?.faturamento : undefined },
    ),
    [vendas, vendasAnteriores, comparacaoDisponivel, produtosConsolidados, resumo, resumoAnterior],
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
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    setLoading(true);
    setSnapshot360([]);
    geracao360.current++;
    setArquivo360(null);
    setComparando(false);
    setComparacaoDisponivel(false);
    setErro(null);

    try {
      const dadosAtual = await buscarVendasApi(empresaId, periodoDaConsulta, { signal: controller.signal, queryClient });
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setVendas(dadosAtual);
      setVendasAnteriores([]);
      setComparacaoDisponivel(false);
      setComparando(true);
      setLoading(false);
      setPeriodoConsultado(periodoDaConsulta);
      setRevisao360(v=>v+1);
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
      setUltimaConsulta(
        agora.toISOString(),
      );
      try {
        const anterior = await buscarVendasApi(empresaId, ant, { signal: controller.signal, queryClient });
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

  async function repetirComparacao(){
    if(loading||comparando||erro||!empresaId)return;
    consultaAtiva.current?.abort();
    const controller=new AbortController();
    consultaAtiva.current=controller;
    setComparando(true);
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
  const quantidadeEmpresas=empresaId==="todas"?empresas.length:empresaId.includes(",")?empresaId.split(",").length:empresaId?1:0;
  const nomeEmpresa=empresaId==="todas"?`Todas as empresas (${empresas.length})`:empresaId.includes(",")?`Consolidado (${quantidadeEmpresas} empresas)`:empresaAtual?.razaoSocial??"Empresa selecionada";
  const contextoKpi = {empresaId, empresaNome: nomeEmpresa, periodo: periodoConsultado};
  const recuperacao = !loading && !erro && acessos360.relatorios && empresaId !== "todas" && !empresaId.includes(",") ? oportunidadeRecuperacao(vendas,vendasAnteriores,periodoConsultado,periodoAnterior,comparacaoDisponivel) : null;
  const alertas360:Alerta360[]=[
    ...(recuperacao ? [{...recuperacao,dominio:"Comercial",href:"/relatorios?"+new URLSearchParams({empresa:empresaId,aba:"clientes",periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final,comparacao:modoConsultado,...(modoConsultado==="personalizado"?{comparacaoInicial:periodoAnterior.inicial,comparacaoFinal:periodoAnterior.final}:{})})}] : []),
    ...(!loading&&!erro&&acessos360.relatorios?alertasGerenciais.map(a=>({id:"comercial-"+a.id,titulo:a.titulo,detalhe:a.detalhe,nivel:a.nivel,natureza:a.natureza,prioridade:a.prioridade,score:a.score,impacto:a.impacto,tipoImpacto:a.tipoImpacto,evidencias:a.evidencias,totalEvidencias:a.totalEvidencias,acao:a.acao,dominio:"Comercial",href:"/relatorios?"+new URLSearchParams({empresa:empresaId,aba:a.relatorio,periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final,comparacao:modoConsultado,...(modoConsultado==="personalizado"?{comparacaoInicial:periodoAnterior.inicial,comparacaoFinal:periodoAnterior.final}:{})})})):[]),
    ...(!loading?snapshot360.flatMap(d=>d.alertas):[])
  ];
  const dominiosEsperados=Number(acessos360.compras)+Number(acessos360.entregas)+2*Number(acessos360.financeiro);
  const pendentes360=Math.max(0,dominiosEsperados-snapshot360.length)+snapshot360.filter(d=>d.estado==="loading").length;
  const indisponiveis360=snapshot360.filter(d=>d.estado==="error").length+(erro?1:0);
  const central=pagina==="oportunidades";
  const escopoOportunidades={empresaId,periodo:periodoConsultado,anterior:comparacaoDisponivel?periodoAnterior:undefined};
  const hrefOportunidades="/oportunidades?"+new URLSearchParams({empresa:empresaId,periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final,comparacao:modoConsultado,...(modoConsultado==="personalizado"?{comparacaoInicial:periodoAnterior.inicial,comparacaoFinal:periodoAnterior.final}:{})});
  async function exportar360(){
    if(loading||comparando||pendentes360||exportando360)return;
    setExportando360(true);
    const geracao=++geracao360.current;
    try{const arquivo=await exportarPdfAnalitico({modo:"arquivo",titulo:"Visão 360 - Resumo executivo",contexto:{empresaNome:empresaId==="todas"?`Todas as empresas (${empresas.length})`:empresaId.includes(",")?`Consolidado (${empresaId.split(",").length} empresas)`:empresaAtual?.razaoSocial??empresaId,periodo:periodoConsultado,periodoComparacao:comparacaoDisponivel?periodoAnterior:undefined},colunas:["Domínio","Indicador","Valor","Contexto"],linhas:[...linhasComerciais360(erro?null:resumo),...linhasDominios360(snapshot360),...alertas360.map(a=>[a.dominio,a.titulo,a.nivel==="atencao"?"Atenção":"Informativo",[a.detalhe,a.acao?`Ação sugerida: ${a.acao}`:""].filter(Boolean).join(" · ")])],orientacao:"landscape",observacoes:"Resumo dos indicadores e distribuições disponíveis. Valores de estoque e títulos restritos ao recorte; não representa balanço patrimonial ou fluxo de caixa. Séries e detalhes completos permanecem nos relatórios."});if(arquivo&&geracao===geracao360.current)setArquivo360(arquivo);}catch{toast.error("Não foi possível gerar a Visão 360.");}finally{setExportando360(false);}
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
      {arquivo360&&!loading&&!comparando&&pendentes360===0&&<FileShareDialog arquivo={arquivo360} onClose={()=>setArquivo360(null)}/>}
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
            <Button variant="outline" size="sm" className="min-h-11" onClick={() => setFiltrosAbertos(true)} aria-haspopup="dialog">
              Filtros e período
            </Button>
          </div>
          {!central&&<ExportDropdown
            extras={[{id:"pdf-executivo",titulo:"PDF executivo",descricao:"Resumo completo da Visão 360°",onSelect:()=>void exportar360(),disabled:loading||comparando||pendentes360>0||exportando360}]}
            prepararPdf={()=>handleExportarPdf("arquivo")}
            chaveExportacao={JSON.stringify([empresaId,periodoConsultado,periodoAnterior,comparacaoDisponivel,revisao360,metricaTopProdutos])}
            onImprimir={() => handleExportarPdf("imprimir")}
            pdfDisabled={loading || comparando || !!erro || vendas.length === 0}
            printDisabled={loading || comparando || !!erro || vendas.length === 0}
            disabled={loading || comparando}
            loading={exportando360}
            pdfLabel="PDF de vendas"
            label="Exportar dashboard"
            iconOnly
          />}
        </>}
      />

      <div className="hidden md:block">
        <SearchToolbar filtros={renderFiltros()} acoes={
          <Button size="sm" disabled={loading || !!erroPeriodo(periodo)} onClick={() => consultar()}>
            {loading ? "Consultando..." : "Consultar"}
          </Button>
        } aviso={filtrosPendentes ? <span role="status">Alterações pendentes. Clique em Consultar.</span> : null} />
      </div>
      {filtrosPendentes && <span role="status" className="text-xs text-muted-foreground md:hidden">Alterações pendentes</span>}
      <Drawer aberto={filtrosAbertos} onOpenChange={setFiltrosAbertos} titulo="Filtros e período">
        <div className="space-y-4 p-4">
          {renderFiltros(true)}
          <Button className="min-h-11 w-full" disabled={loading || !!erroPeriodo(periodo)} onClick={() => {
            setFiltrosAbertos(false);
            void consultar();
          }}>{loading ? "Consultando..." : "Aplicar filtros"}</Button>
        </div>
      </Drawer>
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
        {!loading&&<Visao360Dominios key={JSON.stringify([empresaId,periodoConsultado,revisao360])} empresaId={empresaId} periodo={periodoConsultado} acessos={acessos360} alvoDias={alvoDias360} onSnapshot={receberSnapshot360} somenteSinais/>}
        {loading?<Skeleton className="h-32"/>:<OportunidadesView key={JSON.stringify([empresaId,periodoConsultado,modoConsultado,periodoAnterior])} alertas={alertas360} escopo={escopoOportunidades} contexto={{empresaNome:nomeEmpresa,cnpj:empresaAtual?.cnpj,quantidadeEmpresas,periodo:periodoConsultado,periodoComparacao:comparacaoDisponivel?periodoAnterior:undefined,modoComparacao:comparacaoDisponivel?rotuloModoComparacao(modoConsultado):undefined}} pendentes={pendentes360} indisponiveis={indisponiveis360} comparando={comparando} podeAcompanhar={Boolean(dominiosEsperados||acessos360.relatorios)&&!!empresaId&&empresaId!=="todas"&&!empresaId.includes(",")} temDominios={Boolean(dominiosEsperados||acessos360.relatorios)}/>}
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

            <KpiCard
              titulo="Margem bruta"
              rastreabilidade={rastrearIndicador("margemBruta", resumo, contextoKpi, podeVerVendas)}
              valor={indicadores.margemBruta.status==="observed"?formatarPercentual(indicadores.margemBruta.value,1):"—"}
              subtitulo={indicadores.coberturaCusto.status==="observed"?"Cobertura de custo "+formatarPercentual(indicadores.coberturaCusto.value,1):"Custo de reposição indisponível"}
              valorAnterior={indicadoresAnteriores?.margemBruta.status==="observed"&&resumoAnterior&&coberturaRentabilidade(resumoAnterior.coberturaCusto,resumoAnterior.faturamentoComCusto)==="complete"?formatarPercentual(indicadoresAnteriores.margemBruta.value,1):undefined}
              periodoComparado={periodoAnteriorFormatado}
              icone={Percent}
            />

            <KpiCard
              titulo="Lucro Bruto"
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
          </>
        )}
      </section>}

      {/* Mini-Indicadores de Eficiência Comercial & Operacional */}
      {!loading && !erro && vendas.length > 0 && (
        <MetricsStrip itens={[
          { rotulo: "Produtos por documento", valor: indicadores.produtosPorPedido.status==="observed"?formatarNumero(indicadores.produtosPorPedido.value,1):"—" },
          { rotulo: "Taxa de desconto", valor: formatarPercentual(resumo.taxaDesconto, 1), detalhe: formatarMoeda(resumo.descontos) },
          { rotulo: "Clientes recorrentes", valor: formatarPercentual(resumo.percentualRecorrencia, 1), detalhe: `${resumo.clientesRecorrentes} de ${resumo.clientesIdentificados} identificados` },
          { rotulo: "Impacto do frete", valor: formatarPercentual(resumo.taxaFrete, 1), detalhe: formatarMoeda(resumo.frete) },
        ]} />
      )}



      {!loading && (dominiosEsperados>0||acessos360.relatorios)&&<DashboardAlerts href={hrefOportunidades} alertas={alertas360} pendentes={pendentes360} indisponiveis={indisponiveis360}/> }
      {!loading && <Visao360Dominios key={JSON.stringify([empresaId,periodoConsultado,revisao360])} empresaId={empresaId} periodo={periodoConsultado} acessos={acessos360} alvoDias={alvoDias360} onSnapshot={receberSnapshot360}/>}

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
                {comparacaoDisponivel
                  ? `Comparando com ${periodoAnteriorFormatado}`
                  : comparando ? "Carregando período de comparação..." : "Somente o período atual"}
              </CardDescription>
            </div>


            <div className="flex w-full min-w-0 flex-wrap items-center gap-1 rounded-lg bg-muted/40 p-1 sm:w-auto sm:self-auto">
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
                  className={`min-h-11 flex-1 rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer sm:min-h-8 ${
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
                    {destaques.melhorDia.data.split("-").reverse().join("/")}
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
                <span className="text-[length:var(--texto-xs)] font-bold uppercase tracking-wider text-muted-foreground">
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

            {destaques.topVendedor ? (
              <div className="px-3 py-2.5">
                <span className="text-[length:var(--texto-xs)] font-bold uppercase tracking-wider text-muted-foreground">
                  Melhor vendedor
                </span>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                  <span className="min-w-0 flex-1 break-words font-medium text-foreground text-xs">
                    {destaques.topVendedor.nome}
                  </span>
                  <span className="num font-semibold text-foreground text-sm">
                    {formatarMoeda(destaques.topVendedor.total)}
                  </span>
                </div>
                <span className="text-[length:var(--texto-xs)] text-muted-foreground">
                  {formatarPercentual(destaques.topVendedor.percentual, 1)} do faturamento
                </span>
              </div>
            ) : null}

            {!destaques.melhorDia && !destaques.maiorVenda && !destaques.topVendedor && (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Sem destaques para o período.
              </div>
            )}
          </CardContent>
        </Card>
      </section>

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
              {rankingPorEmpresa.map((emp) => (
                <Link
                  key={emp.id}
                  prefetch={false}
                  href={`/vendas?${new URLSearchParams({empresa:emp.id,periodoInicial:periodoConsultado.inicial,periodoFinal:periodoConsultado.final})}`}
                  className="group flex min-w-0 flex-col gap-2 px-1 py-3 hover:bg-muted/30 focus-visible:outline-2 focus-visible:outline-primary"
                >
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
                      {emp.pedidos} NF · margem {emp.coberturaCusto > 0 ? formatarPercentual(emp.margemBruta, 1) : "—"}
                    </span>
                  </div>
                  {/* Barra de Progresso Visual */}
                  {emp.percentual >= 0 && emp.percentual <= 100 && rankingPorEmpresa.every(item => item.percentual >= 0 && item.percentual <= 100) && <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary motion-safe:transition-[width] duration-150"
                      style={{ width: `${Math.min(100, Math.max(0, emp.percentual))}%` }}
                    />
                  </div>}
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Linha de Rankings e Top Produtos com Drill-Down Clicável */}
      <section className="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-12">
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
                    { valor: "lucro", rotulo: "Lucro bruto" },
                  ]}
                />
              </div>
            </CardHeader>
            <CardContent>
              <GraficoProdutos
                dados={topProdutos}
                empresaId={empresaId}
                periodo={periodoConsultado}
                rotuloMetrica={metricaTopProdutos === "lucro" ? "lucro bruto" : "faturamento"}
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
            empresaId={empresaId}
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
            empresaId={empresaId}
                periodo={periodoConsultado}
            drilldownParam="vendedor"
          />
        </div>

        {/* Formas de Pagamento (Pie / Donut Chart Bklit Style) */}
        <div className="min-w-0 lg:col-span-6 flex flex-col">
          <PieChartCard
            descricao="Distribuição dos recebimentos declarados nas notas."
            itens={resumo.porFormaPagamento}
            titulo="Formas de Pagamento"
            empresaId={empresaId}
                periodo={periodoConsultado}
            drilldownParam="formaPagamento"
          />
        </div>
      </section>

      </>}
      {!loading && !erro && vendas.length>0&&<section className="space-y-3 border-t border-linha pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="titulo-secao">Diagnóstico avançado</h2></div><Button variant="outline" aria-expanded={Boolean(avancadoEfetivo)} onClick={alternarAvancado}>{avancadoEfetivo?"Recolher":"Expandir"}</Button></div>{avancadoEfetivo&&<Visao360Charts vendas={vendas} anteriores={comparacaoDisponivel?vendasAnteriores:null} periodo={periodoConsultado} produtos={produtosConsolidados} faturamentoAtual={resumo.faturamento} faturamentoAnterior={resumoAnterior?.faturamento}/>}</section>}
      </>}
    </div>
  );
}
