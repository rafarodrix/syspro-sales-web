"use client";

import { useVendasInicial } from "@/hooks/use-vendas-inicial";

import { prepararPesquisa } from "@/lib/global-search";

import { useEffect, useState, useMemo } from "react";
import { ReportContext } from "./relatorios/report-context";
import { criarItensPanoramaPeriodo } from "./relatorios/panorama-periodo";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { erroPeriodo } from "@/lib/periodo";
import { REPORT_DEFINITIONS } from "@/lib/report-definitions";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import {
  consolidarProdutosVenda,
  classificarProdutosABC,
  analiseDepartamentos,
  analiseVendedores,
  analiseClientes,
  analiseEmpresas,
  analiseEvolucaoVendas,
  analiseProdutosPorDimensao,
  analiseSazonalidade,
  analiseGeografica,
  analiseUFs,
  analiseFinanceira,
  agruparVendasPorNota,
  compararResumosVendas,
  resumoVendas,
  concentracaoTopN,
  analiseClientesNovosRecorrentes,
  analiseContribuicaoVariacao,
  analiseDriversVendedores,
  classeAPerdendoParticipacao,
  mudancaMixTopProdutos,
  isClienteConsumidorGenerico,
  formatarDataInputParaBR,
  type MetricaCurvaABC,
  criarResolverFatores,
} from "@/lib/vendas";
import {
  DateRangeFilter,
  periodoMesAtual,
  type Periodo,
} from "@/components/date-range-filter";
import { useConsultaVendas } from "@/hooks/use-consulta-vendas";
import {
  GlossarioRelatorio,
  GUIAS_RELATORIOS,
} from "@/components/relatorio-guia";

import { FeedbackState } from "@/components/feedback-state";
import { toast } from "sonner";
import { escopoEmpresas, rotuloEscopoEmpresas } from "@/lib/report-company-scope";
import { resolverEmpresaSelecionada } from "@/lib/empresa-selecao";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import type { MetricsStripItem } from "@/components/analytics/metrics-strip";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";

import {
  analisarFrequenciaClientes,
  normalizarClientes,
} from "@/lib/clientes-frequencia";
import {
  resolverComparacao,
  rotuloModoComparacao,
  type ModoComparacao,
} from "@/lib/periodo-comparacao";
import { ComparacaoPeriodo } from "./relatorios/comparacao-periodo";
import { ReportDiagnostics } from "./relatorios/report-diagnostics";

const carregandoAba = () => <FeedbackState variant="loading" title="Carregando visão" />;
const AbaCurvaABC = dynamic(() => import("./relatorios/aba-curva-abc").then((modulo) => modulo.AbaCurvaABC), { loading: carregandoAba });
const AbaClientes = dynamic(() => import("./relatorios/aba-clientes").then((modulo) => modulo.AbaClientes), { loading: carregandoAba });
const AbaFornecedores = dynamic(
  () => import("./relatorios/aba-fornecedores").then((modulo) => modulo.AbaFornecedores),
  { loading: carregandoAba },
);
const AbaSazonalidade = dynamic(() => import("./relatorios/aba-sazonalidade").then((modulo) => modulo.AbaSazonalidade), { loading: carregandoAba });
const AbaDepartamentos = dynamic(() => import("./relatorios/aba-departamentos").then((modulo) => modulo.AbaDepartamentos), { loading: carregandoAba });
const AbaVendedores = dynamic(() => import("./relatorios/aba-vendedores").then((modulo) => modulo.AbaVendedores), { loading: carregandoAba });
const AbaGeografico = dynamic(() => import("./relatorios/aba-geografico").then((modulo) => modulo.AbaGeografico), { loading: carregandoAba });
const AbaFinanceiro = dynamic(() => import("./relatorios/aba-financeiro").then((modulo) => modulo.AbaFinanceiro), { loading: carregandoAba });

const ConsolidacaoEmpresas = dynamic(() => import("./relatorios/consolidacao-empresas").then((modulo) => modulo.ConsolidacaoEmpresas), { loading: carregandoAba });
const AbaMargens = dynamic(() => import("./relatorios/aba-margens").then((modulo) => modulo.AbaMargens), { loading: carregandoAba });

interface EmpresaOption {
  id: string;
  cnpj: string;
  razaoSocial: string;
  grupoId?: string;
  grupoNome?: string;
}

interface Props {
  empresas: EmpresaOption[];
  empresaInicial?: string;
  abaInicial?: string;
  initialPeriod?: Periodo;
  initialVendas?: (VendaProduto | VendaComEmpresa)[];
  initialPeriodoAnterior?: { inicial: string; final: string };
  initialModoComparacao?: ModoComparacao;
  initialComparacaoPersonalizada?: Periodo;
  initialVendasAnteriores?: (VendaProduto | VendaComEmpresa)[];
  initialComparacaoDisponivel?: boolean;
  carregarComparacaoInicial?: boolean;
  initialError?: string;
  userId: string;
  buscaInicial?: string;
  classeInicial?: string;
  metricaInicial?: string;
  margemInicial?: string;
}

const relatoriosOpcoes = REPORT_DEFINITIONS;

export function RelatoriosView(props: Props) {
  const empresaId = resolverEmpresaSelecionada(props.empresaInicial,props.empresas);
  const periodo = props.initialPeriod ?? periodoMesAtual();
  const inicial = useVendasInicial(empresaId,periodo,props.abaInicial !== "margens" && props.initialVendas === undefined);
  if (inicial.carregando) return <FeedbackState variant="loading" title="Consultando relatórios" />;
  return <RelatoriosViewContent {...props} initialVendas={props.initialVendas ?? inicial.vendas} initialError={props.initialError ?? inicial.erro} carregarComparacaoInicial={props.carregarComparacaoInicial && !inicial.erro} />;
}

function RelatoriosViewContent({
  empresas,
  empresaInicial,
  abaInicial,
  initialPeriod,
  initialVendas = [],
  initialPeriodoAnterior,
  initialModoComparacao = "mes-anterior",
  initialComparacaoPersonalizada,
  initialVendasAnteriores = [],
  initialComparacaoDisponivel = true,
  carregarComparacaoInicial = false,
  initialError,
  userId,
  buscaInicial = "",
  classeInicial,
  metricaInicial,
  margemInicial,
}: Props) {
  const [empresaId] = useState(() =>
    resolverEmpresaSelecionada(empresaInicial, empresas),
  );

  const router = useRouter();
  const [periodo, setPeriodo] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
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
  const [periodoAnterior, setPeriodoAnterior] = useState<{
    inicial: string;
    final: string;
  } | null>(
    initialPeriodoAnterior ??
      (initialPeriod
        ? resolverComparacao(initialPeriod, "mes-anterior")
        : null),
  );
  const {
    vendas,
    vendasAnteriores,
    comparacaoDisponivel,
    comparando,
    erro,
    loading,
    consultar: consultarVendas,
  } = useConsultaVendas(
    initialVendas,
    initialError,
    initialVendasAnteriores,
    initialComparacaoDisponivel,
    carregarComparacaoInicial && initialPeriodoAnterior && empresaId ? { empresaId, periodo: initialPeriodoAnterior } : undefined,
  );
  const [indicadoresSlot, setIndicadoresSlot] = useState<HTMLElement | null>(null);
  const [abaAtiva] = useState(abaInicial || "curva-abc");
  const usaComparacao = relatoriosOpcoes.find(r=>r.id===abaAtiva)?.comparaPeriodo !== false;
  const [revisaoMargens,setRevisaoMargens] = useState(0);
  const vendasClientes = useMemo(
    () => (abaAtiva === "clientes" ? normalizarClientes(vendas) : []),
    [vendas, abaAtiva],
  );
  const vendasClientesAnteriores = useMemo(
    () => (abaAtiva === "clientes" ? normalizarClientes(vendasAnteriores) : []),
    [vendasAnteriores, abaAtiva],
  );
  const relatorioAtivo = useMemo(
    () => relatoriosOpcoes.find((relatorio) => relatorio.id === abaAtiva),
    [abaAtiva],
  );

  // Comparativo do período (métricas centrais) — infraestrutura já usada no Dashboard.
  const baseComparativaAtual = abaAtiva === "clientes" ? vendasClientes : vendas;
  const baseComparativaAnterior = abaAtiva === "clientes" ? vendasClientesAnteriores : vendasAnteriores;
  const resumoAtualComparativo = useMemo(() => resumoVendas(baseComparativaAtual), [baseComparativaAtual]);
  const resumoAnteriorComparativo = useMemo(
    () => resumoVendas(comparacaoDisponivel ? baseComparativaAnterior : []),
    [comparacaoDisponivel, baseComparativaAnterior],
  );
  const resumoRastreavel = abaAtiva === "margens" ? undefined : resumoAtualComparativo;
  const variacoesPeriodo = useMemo(
    () => compararResumosVendas(resumoAtualComparativo, resumoAnteriorComparativo, comparacaoDisponivel),
    [resumoAtualComparativo, resumoAnteriorComparativo, comparacaoDisponivel],
  );
  const rotuloPeriodoAnterior = useMemo(() => {
    if (!periodoAnterior?.inicial || !periodoAnterior?.final) return undefined;
    return `${formatarDataInputParaBR(periodoAnterior.inicial)} a ${formatarDataInputParaBR(periodoAnterior.final)}`;
  }, [periodoAnterior]);

  const cicloClientes = useMemo(
    () =>
      abaAtiva === "clientes" && comparacaoDisponivel
        ? analiseClientesNovosRecorrentes(
            vendasClientes,
            vendasClientesAnteriores,
          )
        : null,
    [
      abaAtiva,
      comparacaoDisponivel,
      vendasClientes,
      vendasClientesAnteriores,
    ],
  );

  const contribuicaoAtiva = useMemo(() => {
    if (!comparacaoDisponivel) return null;
    if (abaAtiva === "clientes") {
      return analiseContribuicaoVariacao(
        vendasClientes,
        vendasClientesAnteriores,
        "cliente",
      );
    }
    if (abaAtiva === "vendedores") {
      return analiseContribuicaoVariacao(
        vendas,
        vendasAnteriores,
        "vendedor",
      );
    }
    if (abaAtiva === "departamentos") {
      return analiseContribuicaoVariacao(
        vendas,
        vendasAnteriores,
        "departamento",
      );
    }
    if (abaAtiva === "geografico") {
      return analiseContribuicaoVariacao(vendas, vendasAnteriores, "cidade");
    }
    if (abaAtiva === "curva-abc") {
      return analiseContribuicaoVariacao(vendas, vendasAnteriores, "produto");
    }
    return null;
  }, [
    abaAtiva,
    comparacaoDisponivel,
    vendas,
    vendasAnteriores,
    vendasClientes,
    vendasClientesAnteriores,
  ]);

  const driversVendedores = useMemo(
    () =>
      abaAtiva === "vendedores" && comparacaoDisponivel
        ? analiseDriversVendedores(vendas, vendasAnteriores)
        : [],
    [abaAtiva, comparacaoDisponivel, vendas, vendasAnteriores],
  );

  const classeAEmQueda = useMemo(
    () =>
      abaAtiva === "curva-abc" && comparacaoDisponivel
        ? classeAPerdendoParticipacao(vendas, vendasAnteriores)
        : [],
    [abaAtiva, comparacaoDisponivel, vendas, vendasAnteriores],
  );

  const mudancaMix = useMemo(
    () =>
      abaAtiva === "curva-abc" && comparacaoDisponivel
        ? mudancaMixTopProdutos(vendas, vendasAnteriores, 10)
        : null,
    [abaAtiva, comparacaoDisponivel, vendas, vendasAnteriores],
  );

  // Filtros internos
  const [busca, setBusca] = useState(buscaInicial);
  const [filtroClasseAbc, setFiltroClasseAbc] = useState<
    "todas" | "A" | "B" | "C"
  >(["A", "B", "C"].includes(classeInicial ?? "") ? classeInicial as "A" | "B" | "C" : "todas");
  const [filtroClasseCli, setFiltroClasseCli] = useState<
    "todas" | "A" | "B" | "C"
  >(["A", "B", "C"].includes(classeInicial ?? "") ? classeInicial as "A" | "B" | "C" : "todas");
  const [metricaCurvaABC, setMetricaCurvaABC] =
    useState<MetricaCurvaABC>(
      ["faturamento", "lucro", "quantidade", "custo"].includes(metricaInicial ?? "")
        ? metricaInicial as MetricaCurvaABC
        : "faturamento",
    );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (busca.trim()) params.set("busca", busca.trim());
    else params.delete("busca");
    const classe = abaAtiva === "clientes" ? filtroClasseCli : filtroClasseAbc;
    if ((abaAtiva === "clientes" || abaAtiva === "curva-abc") && classe !== "todas") params.set("classe", classe);
    else params.delete("classe");
    if (abaAtiva === "curva-abc" && metricaCurvaABC !== "faturamento") params.set("metrica", metricaCurvaABC);
    else params.delete("metrica");
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [abaAtiva, busca, filtroClasseAbc, filtroClasseCli, metricaCurvaABC]);

  const empresasSelecionadas = useMemo(() => escopoEmpresas(empresaId, empresas), [empresaId, empresas]);
  const modoConsolidado = empresasSelecionadas.length > 1;
  const rotuloEmpresa = rotuloEscopoEmpresas(empresasSelecionadas);
  const consolidacaoEmpresas = useMemo(() => modoConsolidado ? analiseEmpresas(vendas) : [], [modoConsolidado, vendas]);

  // Cálculos analíticos otimizados com Lazy Memoization por aba ativa
  const produtosABC = useMemo(
    () => abaAtiva === "curva-abc" ? consolidarProdutosVenda(vendas) : [],
    [vendas, abaAtiva],
  );
  const relatorioABC = useMemo(
    () => classificarProdutosABC(produtosABC, metricaCurvaABC),
    [produtosABC, metricaCurvaABC],
  );

  const relatorioDeptos = useMemo(() => {
    if (abaAtiva !== "departamentos") return [];
    return analiseDepartamentos(vendas);
  }, [vendas, abaAtiva]);

  const relatorioVendedores = useMemo(() => {
    if (abaAtiva !== "vendedores") return [];
    return analiseVendedores(vendas);
  }, [vendas, abaAtiva]);

  const frequenciaClientes = useMemo(
    () =>
      abaAtiva === "clientes"
        ? analisarFrequenciaClientes(
            vendasClientes,
            vendasClientesAnteriores,
            periodoConsultado,
            periodoAnterior,
            comparacaoDisponivel,
          )
        : null,
    [
      abaAtiva,
      vendasClientes,
      vendasClientesAnteriores,
      periodoConsultado,
      periodoAnterior,
      comparacaoDisponivel,
    ],
  );

  // Notas agrupadas por NF — base das visões analíticas (Vendedores, Clientes, Cidades)
  const notasAgrupadasRelatorio = useMemo(() => {
    if (
      abaAtiva !== "vendedores" &&
      abaAtiva !== "clientes" &&
      abaAtiva !== "geografico"
    )
      return [];
    return agruparVendasPorNota(
      abaAtiva === "clientes" ? vendasClientes : vendas,
    );
  }, [vendas, vendasClientes, abaAtiva]);
  const notasClientesAnteriores = useMemo(
    () =>
      abaAtiva === "clientes" && comparacaoDisponivel
        ? agruparVendasPorNota(vendasClientesAnteriores)
        : [],
    [abaAtiva, comparacaoDisponivel, vendasClientesAnteriores],
  );

  const relatorioClientes = useMemo(() => {
    if (abaAtiva !== "clientes") {
      return { itens: [] };
    }
    return analiseClientes(vendasClientes);
  }, [vendasClientes, abaAtiva]);

  // Concentração Top 10/Top 20 de clientes e produtos (Pareto de dependência)
  const concentracaoProdutosTop20 = useMemo(
    () =>
      abaAtiva === "curva-abc"
        ? concentracaoTopN(
            relatorioABC.itens.map((item) => ({ faturamento: item.valorClassificacao })),
            20,
          )
        : null,
    [abaAtiva, relatorioABC],
  );

  // O fator de embalagem é resolvido por produto; a âncora vem do conjunto.
  const fatorDeEmbalagem = useMemo(() => abaAtiva === "sazonalidade" ? criarResolverFatores(vendas) : undefined, [abaAtiva, vendas]);

  const relatorioSazonalidade = useMemo(() => {
    if (abaAtiva !== "sazonalidade") {
      return { porDiaSemana: [], porMesDiaSemana: [], porQuinzena: [] };
    }
    return analiseSazonalidade(vendas, periodoConsultado, fatorDeEmbalagem);
  }, [vendas, abaAtiva, periodoConsultado, fatorDeEmbalagem]);

  const relatorioEvolucao = useMemo(() => {
    if (abaAtiva !== "sazonalidade") return { diario: [], mensal: [] };
    return analiseEvolucaoVendas(vendas, periodoConsultado, fatorDeEmbalagem);
  }, [vendas, abaAtiva, periodoConsultado, fatorDeEmbalagem]);

  const produtosPorVendedor = useMemo(() => {
    if (abaAtiva !== "vendedores") return [];
    return analiseProdutosPorDimensao(vendas, "vendedor");
  }, [vendas, abaAtiva]);

  const relatorioGeografico = useMemo(() => {
    if (abaAtiva !== "geografico") return [];
    return analiseGeografica(vendas);
  }, [vendas, abaAtiva]);

  const relatorioUFs = useMemo(() => {
    if (abaAtiva !== "geografico") return [];
    return analiseUFs(vendas);
  }, [vendas, abaAtiva]);

  const relatorioFinanceiro = useMemo(() => {
    if (abaAtiva !== "financeiro") {
      return {
        formasPagamento: [],
        modelosDocumento: [],
      };
    }
    return analiseFinanceira(vendas);
  }, [vendas, abaAtiva]);

  // Itens ABC filtrados
  const itensAbcFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioABC.itens.filter((item) => {
      if (filtroClasseAbc !== "todas" && item.classe !== filtroClasseAbc) {
        return false;
      }
      return corresponde([{valor:item.produto},{valor:item.codigoReferencia,tipo:"codigo"},{valor:item.departamento}]);
    });
  }, [relatorioABC.itens, filtroClasseAbc, busca]);

  // A pesquisa utiliza o mesmo contrato nas visões sintéticas e comparativas.
  const clientesFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioClientes.itens.filter(item =>
      (filtroClasseCli === "todas" || item.classe === filtroClasseCli) &&
      corresponde([item.nome,item.cidade,item.uf,item.empresaNome].map(valor=>({valor}))));
  }, [relatorioClientes.itens, filtroClasseCli, busca]);

  const vendedoresFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioVendedores.filter(v => corresponde([v.nome,v.empresaNome,v.principalProduto].map(valor=>({valor}))));
  }, [relatorioVendedores, busca]);

  const deptosFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioDeptos.filter(d => corresponde([{valor:d.nome}]));
  }, [relatorioDeptos, busca]);

  const ufsFiltradas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioUFs.filter(item => corresponde([{valor:item.uf}]));
  }, [relatorioUFs,busca]);

  const cidadesFiltradas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return relatorioGeografico.filter(c => corresponde([{valor:c.cidade},{valor:c.uf}]));
  }, [relatorioGeografico, busca]);

  const clientesAnteriores = useMemo(() => abaAtiva === "clientes" && comparacaoDisponivel ? analiseClientes(vendasClientesAnteriores).itens : [], [abaAtiva,comparacaoDisponivel,vendasClientesAnteriores]);
  const vendedoresAnteriores = useMemo(() => abaAtiva === "vendedores" && comparacaoDisponivel ? analiseVendedores(vendasAnteriores) : [], [abaAtiva,comparacaoDisponivel,vendasAnteriores]);
  const cidadesAnteriores = useMemo(() => abaAtiva === "geografico" && comparacaoDisponivel ? analiseGeografica(vendasAnteriores) : [], [abaAtiva,comparacaoDisponivel,vendasAnteriores]);

  const deptosAnteriores = useMemo(
    () => (abaAtiva === "departamentos" && comparacaoDisponivel ? analiseDepartamentos(vendasAnteriores) : []),
    [abaAtiva, comparacaoDisponivel, vendasAnteriores],
  );

  const ufsAnteriores = useMemo(
    () => (abaAtiva === "geografico" && comparacaoDisponivel ? analiseUFs(vendasAnteriores) : []),
    [abaAtiva, comparacaoDisponivel, vendasAnteriores],
  );

  const indicadoresContextuais = useMemo<MetricsStripItem[]>(() => {
    if (abaAtiva === "clientes") return [];

    if (abaAtiva === "vendedores") {
      const ativos = relatorioVendedores.filter((item) => item.faturamento > 0);
      const desconto = ativos.reduce((soma, item) => soma + item.descontoConcedido, 0);
      const bruto = ativos.reduce((soma, item) => soma + item.faturamento + item.descontoConcedido, 0);
      const comCusto = ativos.filter((item) => item.coberturaCusto > 0);
      const lucro = comCusto.reduce((soma, item) => soma + item.lucroBruto, 0);
      const receita = comCusto.reduce((soma, item) => soma + item.faturamentoComCusto, 0);
      return [
        {
          rotulo: "Vendedores ativos",
          valor: formatarNumero(ativos.length, 0),
          definicao: "Vendedores com faturamento no período consultado.",
        },
        {
          rotulo: "Desconto concedido",
          valor: formatarMoeda(desconto),
          detalhe: bruto > 0 ? `taxa ${formatarPercentual((desconto / bruto) * 100, 1)} sobre o valor bruto` : undefined,
          definicao:
            "Soma dos descontos aplicados nos itens. A taxa é o desconto dividido pelo valor antes do desconto (faturamento + desconto).",
        },
        {
          rotulo: "Margem da equipe",
          valor: receita > 0 ? formatarPercentual((lucro / receita) * 100, 1) : "—",
          detalhe: receita > 0 ? `lucro ${formatarMoeda(lucro)}` : "sem custo informado",
          definicao:
            "Lucro bruto dividido pela receita dos itens que possuem custo de reposição informado.",
        },
      ];
    }

    return [];
  }, [abaAtiva, relatorioVendedores]);

  const diagnosticoRelatorio = useMemo(() => {
    if (abaAtiva === "clientes") {
      const clientesIdentificados = relatorioClientes.itens.filter(
        (item) => !isClienteConsumidorGenerico(item.nome),
      );
      const top5 = concentracaoTopN(clientesIdentificados, 5);
      const top10 = concentracaoTopN(clientesIdentificados, 10);
      return (
        <ReportDiagnostics
          tema="Saúde da carteira · período completo, antes dos filtros locais"
          metricas={[
            ...(cicloClientes
              ? [
                  {
                    label: "Só no período atual",
                    value: formatarNumero(cicloClientes.novos, 0),
                    detail: `${formatarMoeda(cicloClientes.receitaNovos)} · não comprova aquisição`,
                  },
                  {
                    label: "Clientes recorrentes",
                    value: formatarNumero(cicloClientes.recorrentes, 0),
                    detail: `${formatarPercentual(
                      cicloClientes.percentualReceitaRecorrentes,
                      1,
                    )} da receita identificada`,
                  },
                  {
                    label: "Sem compra no atual",
                    value: formatarNumero(cicloClientes.inativos, 0),
                    detail: "Compraram no período comparado",
                    attention: cicloClientes.inativos > 0,
                  },
                ]
              : []),
            {
              label: "Concentração Top 5 / 10",
              value: `${formatarPercentual(
                top5.percentualTop,
                1,
              )} / ${formatarPercentual(top10.percentualTop, 1)}`,
              detail: "Participação na receita identificada",
            },
          ]}
        />
      );
    }

    if (abaAtiva === "vendedores") {
      const top3 = concentracaoTopN(relatorioVendedores, 3);
      const top5 = concentracaoTopN(relatorioVendedores, 5);
      const porVolume = driversVendedores.filter(
        (item) => item.driver === "volume",
      ).length;
      const porTicket = driversVendedores.filter(
        (item) => item.driver === "ticket",
      ).length;
      const ticketEmQueda = driversVendedores.filter(
        (item) => item.ticketEmQueda,
      );
      return (
        <ReportDiagnostics
          tema="Equipe · período completo, antes dos filtros locais"
          metricas={[
            {
              label: "Concentração Top 3 / 5",
              value: `${formatarPercentual(
                top3.percentualTop,
                1,
              )} / ${formatarPercentual(top5.percentualTop, 1)}`,
              detail: "Participação no faturamento",
            },
            ...(comparacaoDisponivel
              ? [
                  {
                    label: "Crescimento por volume",
                    value: formatarNumero(porVolume, 0),
                    detail:
                      "Receita cresceu com mais pedidos e sem alta de ticket",
                  },
                  {
                    label: "Crescimento por ticket",
                    value: formatarNumero(porTicket, 0),
                    detail:
                      "Receita cresceu com ticket maior e sem alta de pedidos",
                  },
                  {
                    label: "Receita ↑ com ticket ↓",
                    value: formatarNumero(ticketEmQueda.length, 0),
                    detail: ticketEmQueda[0]
                      ? ticketEmQueda[0].vendedor
                      : "Nenhum vendedor sinalizado",
                    attention: ticketEmQueda.length > 0,
                  },
                ]
              : []),
          ]}
        />
      );
    }

    return null;
  }, [
    abaAtiva,
    comparacaoDisponivel,
    cicloClientes,
    relatorioClientes,
    relatorioVendedores,
    driversVendedores,
  ]);

  async function consultar(proximoPeriodo: Periodo = periodo) {
    try {
      const erroDatas=erroPeriodo(proximoPeriodo);
      if(!empresaId||erroDatas)throw new Error(erroDatas??"Empresa é obrigatória para a consulta.");
      const proximoAnterior = resolverComparacao(
        proximoPeriodo,
        modoComparacao,
        comparacaoPersonalizada,
      );
      const mesmoRecorte = proximoPeriodo.inicial===periodoConsultado.inicial && proximoPeriodo.final===periodoConsultado.final;
      const mesmaComparacao = modoComparacao===modoConsultado && proximoAnterior.inicial===periodoAnterior?.inicial && proximoAnterior.final===periodoAnterior?.final;
      if (abaAtiva === "margens") {
        // Margens é autoridade própria (inclui devoluções do Kardex); não carregar vendas brutas.
        if (mesmoRecorte && mesmaComparacao) setRevisaoMargens(v=>v+1);
      } else {
        await consultarVendas({ empresaId, periodo: proximoPeriodo, periodoAnterior: usaComparacao ? proximoAnterior : null, forcarAtualizacao: mesmoRecorte && (!usaComparacao || mesmaComparacao) });
      }
      setPeriodoAnterior(proximoAnterior);
      setPeriodoConsultado({ ...proximoPeriodo });
      setModoConsultado(modoComparacao);

      const params = new URLSearchParams(window.location.search);
      params.set("periodoInicial", proximoPeriodo.inicial);
      params.set("periodoFinal", proximoPeriodo.final);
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

      if(abaAtiva !== "margens")toast.success("Dados de relatórios atualizados com sucesso!");
    } catch (erro) {
      if (erro instanceof DOMException && erro.name === "AbortError") return;
      toast.error(
        erro instanceof Error
          ? erro.message
          : "Não foi possível carregar os relatórios.",
      );
    }
  }

  const indicadoresPeriodo = variacoesPeriodo ? criarItensPanoramaPeriodo({
    variacoes: variacoesPeriodo, resumo: resumoRastreavel, comparacaoDisponivel,
    mostrarClientes: abaAtiva === "clientes",
    contexto: { empresaId, empresaNome: rotuloEmpresa, periodo: periodoConsultado, universo: "Período consultado, antes dos filtros locais da tabela" },
    indicadores: abaAtiva === "clientes" ? ["faturamento", "clientesIdentificados", "ticket"] : abaAtiva === "departamentos" ? ["faturamento", "margemBruta"] : ["faturamento"],
    itensExtra: indicadoresContextuais,
  }) : [];

  return (
    <ReportContext.Provider
      value={{
        titulo: relatorioAtivo?.label ?? "Relatório",
        preferenceScope: `${userId}:${abaAtiva}`,
        userId,
        companyIds: empresasSelecionadas.map(empresa => empresa.id),
        indicadoresSlot,
        indicadoresPeriodo,
        visaoPadraoNaEntrada: Boolean(buscaInicial || classeInicial || metricaInicial || margemInicial),
        contexto: {
          empresaNome: rotuloEmpresa,
          quantidadeEmpresas: empresasSelecionadas.length,
          cnpj: modoConsolidado ? undefined : empresasSelecionadas[0]?.cnpj,
          periodo: periodoConsultado,
          periodoComparacao: usaComparacao && comparacaoDisponivel ? periodoAnterior ?? undefined : undefined,
          modoComparacao: usaComparacao && comparacaoDisponivel ? rotuloModoComparacao(modoConsultado) : undefined,
        },
      }}
    >
      <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
        <label className="no-print flex items-center gap-2 text-xs lg:hidden">
          Relatório
          <select
            aria-label="Selecionar relatório"
            value={abaAtiva}
            onChange={(event) =>
              router.push(
                `/relatorios?${new URLSearchParams({
                  aba: event.target.value,
                  empresa: empresaId,
                  periodoInicial: periodoConsultado.inicial,
                  periodoFinal: periodoConsultado.final,
                  comparacao: modoConsultado,
                  ...(modoConsultado === "personalizado"
                    ? {
                        comparacaoInicial: periodoAnterior?.inicial ?? "",
                        comparacaoFinal: periodoAnterior?.final ?? "",
                      }
                    : {}),
                })}`,
              )
            }
            className="min-h-11 min-w-0 flex-1 rounded-md border bg-background p-2"
          >
            {relatoriosOpcoes.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.label}
              </option>
            ))}
          </select>
        </label>
        <PageHeader titulo={relatorioAtivo?.label ?? "Relatórios"} />
        <SearchToolbar recolherMobile filtros={<>
          <DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading} compact persistirCookie={false} />
          {usaComparacao && <ComparacaoPeriodo periodo={periodo} modo={modoComparacao} personalizado={comparacaoPersonalizada} onModo={setModoComparacao} onPersonalizado={setComparacaoPersonalizada} loading={loading} />}
        </>}
        acoes={<Button type="button" size="sm" className="min-h-11 sm:min-h-9" disabled={loading || !!erroPeriodo(periodo)} onClick={() => consultar()}>{loading ? "Consultando..." : "Consultar"}</Button>}
        />
        <div className="space-y-1 empty:hidden">
            {periodo.inicial !== periodoConsultado.inicial ||
            periodo.final !== periodoConsultado.final ||
            (usaComparacao && (modoComparacao !== modoConsultado ||
            (modoComparacao === "personalizado" &&
              (comparacaoPersonalizada.inicial !== periodoAnterior?.inicial ||
                comparacaoPersonalizada.final !== periodoAnterior?.final)))) ? (
              <p role="status" className="text-xs text-muted-foreground">
                Filtros alterados. Resultados de {formatarDataInputParaBR(periodoConsultado.inicial)} a {formatarDataInputParaBR(periodoConsultado.final)}. Consulte para atualizar.
              </p>
            ) : null}
            {usaComparacao && abaAtiva !== "margens" && !comparacaoDisponivel && !comparando && !loading && !erro ? (
              <p className="text-[length:var(--texto-xs)] text-muted-foreground" role="status">
                Comparativo indisponível.
              </p>
            ) : null}

        </div>

        {comparando && !loading && !erro && <p role="status" className="text-xs text-muted-foreground">Carregando comparativo…</p>}
        {erro ? (
          <FeedbackState
            variant="error"
            title="Falha na consulta"
            description={erro}
            onRetry={() => consultar()}
          />
        ) : null}

        {loading ? (
              <FeedbackState variant="loading" title="Consultando relatórios" />
            ) : erro ? null : abaAtiva !== "margens" && vendas.length === 0 &&
              !(
                ["clientes","vendedores","departamentos","geografico","curva-abc","fornecedores","financeiro"].includes(abaAtiva) &&
                comparacaoDisponivel &&
                vendasAnteriores.length > 0
              ) ? (
              <FeedbackState
                variant="empty"
                title="Nenhuma venda encontrada"
                description="Altere o período ou a empresa."
                onRetry={() => consultar()}
                retryLabel="Consultar novamente"
              />
            ) : (
              <>
                <section ref={setIndicadoresSlot} aria-label="Indicadores da visão" data-report-indicators className="min-w-0 empty:hidden" />

                {modoConsolidado && consolidacaoEmpresas.length > 1 ? (
                  <section aria-label="Consolidação por empresa" className="min-w-0">
                  <ConsolidacaoEmpresas
                    empresas={consolidacaoEmpresas}
                    abaAtiva={abaAtiva}
                  />
                  </section>
                ) : null}

                <section aria-labelledby="resultados-relatorio" className="flex min-w-0 flex-col gap-3 lg:flex-1">
                  <h2 id="resultados-relatorio" className="sr-only">Resultados</h2>


                {/* Visão de resultados */}
                {abaAtiva === "curva-abc" && (
                  <AbaCurvaABC
                    empresaId={empresaId}
                    vendasAnteriores={vendasAnteriores}
                    relatorioABC={relatorioABC}
                    metrica={metricaCurvaABC}
                    onMetricaChange={setMetricaCurvaABC}
                    vendas={vendas}
                    itensFiltrados={itensAbcFiltrados}
                    busca={busca}
                    classe={filtroClasseAbc}
                    onBuscaChange={setBusca}
                    onClasseChange={setFiltroClasseAbc}
                    concentracaoTop10={
                      concentracaoProdutosTop20
                        ? concentracaoTopN(
                            relatorioABC.itens.map((item) => ({
                              faturamento: item.valorClassificacao,
                            })),
                            10,
                          )
                        : null
                    }
                    concentracaoTop20={concentracaoProdutosTop20}
                    comparacaoDisponivel={comparacaoDisponivel}
                    mudancaMix={mudancaMix}
                    classeAEmQueda={classeAEmQueda}
                    contribuicao={contribuicaoAtiva}
                  />
                )}

                {abaAtiva === "fornecedores" && (
                  <AbaFornecedores
                    key={`${periodoConsultado.inicial}-${periodoConsultado.final}`}
                    vendas={vendas}
                    vendasAnteriores={vendasAnteriores}
                    comparacaoDisponivel={comparacaoDisponivel}
                    rotuloPeriodoAnterior={rotuloPeriodoAnterior}
                    periodo={periodoConsultado}
                  />
                )}

                {abaAtiva === "clientes" && frequenciaClientes && (
                  <AbaClientes
                    key={`${periodoConsultado.inicial}-${periodoConsultado.final}`}
                    vendas={vendas}
                    empresaId={empresaId}
                    clientesFiltrados={clientesFiltrados}
                    clientesAnteriores={clientesAnteriores}
                    comparacaoDisponivel={comparacaoDisponivel}
                    notasAgrupadas={notasAgrupadasRelatorio}
                    notasAnteriores={notasClientesAnteriores}
                    intervaloAnterior={periodoAnterior}
                    frequencia={frequenciaClientes}
                    busca={busca}
                    classe={filtroClasseCli}
                    onBuscaChange={setBusca}
                    onClasseChange={setFiltroClasseCli}
                    contexto={{
                      empresaNome: rotuloEmpresa,
          quantidadeEmpresas: empresasSelecionadas.length,
                      cnpj: modoConsolidado ? undefined : empresasSelecionadas[0]?.cnpj,
                      periodo: periodoConsultado,
                      periodoComparacao: comparacaoDisponivel ? periodoAnterior ?? undefined : undefined,
                      modoComparacao: comparacaoDisponivel ? rotuloModoComparacao(modoConsultado) : undefined,
                    }}
                    periodoAnterior={rotuloPeriodoAnterior}
                  />
                )}

                {abaAtiva === "margens" && (
                  <AbaMargens
                    revisaoConsulta={revisaoMargens}
                    periodoAnterior={periodoAnterior}
                    empresaId={empresaId}
                    periodo={periodoConsultado}
                    busca={busca}
                    onBuscaChange={setBusca}
                    situacaoInicial={margemInicial}
                    usuarioId={userId}
                  />
                )}

                {abaAtiva === "sazonalidade" && (
                  <AbaSazonalidade
                    relatorioSazonalidade={relatorioSazonalidade}
                    relatorioEvolucao={relatorioEvolucao}
                    periodo={periodoConsultado}
                  />
                )}

                {abaAtiva === "departamentos" && (
                  <AbaDepartamentos
                    vendas={vendas}
                    vendasAnteriores={vendasAnteriores}
                    empresaId={empresaId}
                    contexto={{ empresaNome: rotuloEmpresa, quantidadeEmpresas: empresasSelecionadas.length, cnpj: modoConsolidado ? undefined : empresasSelecionadas[0]?.cnpj, periodo: periodoConsultado }}
                    deptosFiltrados={deptosFiltrados}
                    busca={busca}
                    onBuscaChange={setBusca}
                    deptosAnteriores={deptosAnteriores}
                    comparacaoDisponivel={comparacaoDisponivel}
                    rotuloPeriodoAnterior={rotuloPeriodoAnterior}
                  />
                )}

                {abaAtiva === "vendedores" && (
                  <AbaVendedores
                    vendas={vendas}
                    vendedoresFiltrados={vendedoresFiltrados}
                    vendedoresAnteriores={vendedoresAnteriores}
                    rotuloPeriodoAnterior={rotuloPeriodoAnterior}
                    busca={busca}
                    onBuscaChange={setBusca}
                    comparacaoDisponivel={comparacaoDisponivel}
                    produtosPorVendedor={produtosPorVendedor}
                    notasAgrupadas={notasAgrupadasRelatorio}
                  />
                )}

                {abaAtiva === "geografico" && (
                  <AbaGeografico
                    vendas={vendas}
                    busca={busca}
                    onBuscaChange={setBusca}
                    cidadesFiltradas={cidadesFiltradas}
                    ufsFiltradas={ufsFiltradas}
                    notasAgrupadas={notasAgrupadasRelatorio}
                    ufsAnteriores={ufsAnteriores}
                    cidadesAnteriores={cidadesAnteriores}
                    comparacaoDisponivel={comparacaoDisponivel}
                    rotuloPeriodoAnterior={rotuloPeriodoAnterior}
                  />
                )}

                {abaAtiva === "financeiro" && (
                  <AbaFinanceiro relatorioFinanceiro={relatorioFinanceiro} vendas={vendas} vendasAnteriores={vendasAnteriores} comparacaoDisponivel={comparacaoDisponivel} rotuloPeriodoAnterior={rotuloPeriodoAnterior} busca={busca} onBuscaChange={setBusca} />
                )}

                </section>

                {diagnosticoRelatorio}
              </>
            )}
        {GUIAS_RELATORIOS[abaAtiva] && (
          <GlossarioRelatorio
            itens={GUIAS_RELATORIOS[abaAtiva].glossario ?? []}
            guia={GUIAS_RELATORIOS[abaAtiva]}
            relatorioLabel={relatorioAtivo?.label ?? ""}
          />
        )}
      </div>
    </ReportContext.Provider>
  );
}
