"use client";

import { useVendasInicial } from "@/hooks/use-vendas-inicial";

import { lerDetalheItem,filtrarItensDetalhe,rotuloDetalheItem } from "@/lib/drilldown-vendas";
import { prepararPesquisa } from "@/lib/global-search";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { VendaProduto, VendaComEmpresa } from "@/lib/syspro-api";
import {
  agruparVendasPorNota,
  resumirMargens,
  paraNumero,
  valorItem,
  type VendaAgrupada,
} from "@/lib/vendas";
import {
  DateRangeFilter,
  periodoMesAtual,
  type Periodo,
} from "@/components/date-range-filter";
import { useConsultaVendas } from "@/hooks/use-consulta-vendas";
import { prepararArquivoCsv } from "@/lib/exportar-csv";
import { exportarPdfVendas } from "@/lib/pdf-export";
import { formatarMoeda, formatarNumero, formatarPercentual, formatarDataBr } from "@/lib/formatters";
import { calcularMargemItem } from "@/lib/metricas-negocio";
import { ExportDropdown } from "@/components/export-dropdown";
import { FiltrosAtivos } from "@/components/ui/filtros-ativos";
import { FiltrosPopover } from "@/components/ui/filtros-popover";
import { PageHeader } from "@/components/ui/page-header";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { ReportTable, ReportTableFrame } from "./relatorios/report-table";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FeedbackState } from "@/components/feedback-state";
import { toast } from "sonner";
import { resolverEmpresaSelecionada } from "@/lib/empresa-selecao";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
  initialError?: string;
}

type FiltroMargem = "todas" | "negativa" | "baixa" | "saudavel" | "custo-incompleto";

export function VendasView(props: Props) {
  const empresaId = resolverEmpresaSelecionada(props.empresaInicial,props.empresas);
  const periodo = props.initialPeriod ?? periodoMesAtual();
  const inicial = useVendasInicial(empresaId,periodo,props.initialVendas === undefined);
  if (inicial.carregando) return <FeedbackState variant="loading" title="Consultando vendas" />;
  return <VendasViewContent {...props} initialVendas={props.initialVendas ?? inicial.vendas} initialError={props.initialError ?? inicial.erro} />;
}

function VendasViewContent({
  empresas,
  empresaInicial,
  initialPeriod,
  initialVendas = [],
  initialError,
}: Props) {
  const searchParams = useSearchParams();
  const [empresaId] = useState(() => resolverEmpresaSelecionada(empresaInicial, empresas));

  const [periodo, setPeriodo] = useState<Periodo>(
    initialPeriod ?? periodoMesAtual(),
  );
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo>(initialPeriod ?? periodoMesAtual());
  const { vendas, erro, loading, consultar: consultarVendas } = useConsultaVendas(initialVendas, initialError);


  // Filtros
  const [detalheItem,setDetalheItem]=useState(()=>lerDetalheItem(searchParams));
  function limparDetalheItem(){
    setDetalheItem(null);
    const params=new URLSearchParams(window.location.search);
    params.delete("detalheItem");params.delete("valorItem");
    window.history.replaceState(null,"",window.location.pathname+(params.size?"?"+params.toString():""));
  }
  const [buscaVenda, setBuscaVenda] = useState(() => searchParams.get("busca") ?? "");
  const [filtroEmpresa, setFiltroEmpresa] = useState<string>("todos");
  const [filtroVendedor, setFiltroVendedor] = useState<string>(() => searchParams.get("vendedor") ?? "todos");
  const [filtroDepartamento, setFiltroDepartamento] = useState<string>(() => searchParams.get("departamento") ?? "todos");
  const [filtroFormaPagto, setFiltroFormaPagto] = useState<string>(() => searchParams.get("formaPagamento") ?? "todos");
  const [filtroModelo, setFiltroModelo] = useState<string>("todos");
  const [filtroMargem, setFiltroMargem] = useState<FiltroMargem>("todas");

  const filtrosSecundariosAtivos =
    (filtroEmpresa !== "todos" ? 1 : 0) +
    (filtroVendedor !== "todos" ? 1 : 0) +
    (filtroDepartamento !== "todos" ? 1 : 0) +
    (filtroFormaPagto !== "todos" ? 1 : 0) +
    (filtroModelo !== "todos" ? 1 : 0) +
    (filtroMargem !== "todas" ? 1 : 0);

  // Inicializar filtros a partir dos parâmetros de busca da URL (Drill-down)
  const empresaAtual = useMemo(
    () => empresas.find((e) => e.id === empresaId),
    [empresas, empresaId],
  );

  const vendasDetalhadas=useMemo(()=>filtrarItensDetalhe(vendas,detalheItem),[vendas,detalheItem]);
  const rotuloDetalhe=detalheItem?rotuloDetalheItem(detalheItem,vendasDetalhadas):undefined;
  const notas = useMemo(() => agruparVendasPorNota(vendasDetalhadas), [vendasDetalhadas]);

  // Opções para os selects de filtro
  const opcoesFiltro = useMemo(() => {
    const empresasMap = new Map<string, string>();
    const vendedores = new Set<string>();
    const departamentos = new Set<string>();
    const formasPagto = new Set<string>();
    const modelos = new Set<string>();

    for (const v of vendasDetalhadas) {
      const vEmp = v as VendaComEmpresa;
      if (vEmp.empresa_id && vEmp.empresa_nome) {
        empresasMap.set(vEmp.empresa_id, vEmp.empresa_nome);
      }
      if (v.vendedor_nome?.trim()) vendedores.add(v.vendedor_nome.trim());
      if (v.produto_departamento?.trim()) departamentos.add(v.produto_departamento.trim());
      if (v.nf_forma_pagto?.trim()) formasPagto.add(v.nf_forma_pagto.trim());
      if (v.nf_modelo?.trim()) modelos.add(v.nf_modelo.trim());
    }

    return {
      empresas: Array.from(empresasMap.entries()).map(([id, nome]) => ({ id, nome })),
      vendedores: Array.from(vendedores).sort(),
      departamentos: Array.from(departamentos).sort(),
      formasPagto: Array.from(formasPagto).sort(),
      modelos: Array.from(modelos).sort(),
    };
  }, [vendasDetalhadas]);

  // Filtragem
  const notasFiltradas = useMemo(() => {
    const corresponde = prepararPesquisa(buscaVenda);
    return notas.filter((n) => {
      // Filtro Empresa
      if (filtroEmpresa !== "todos" && n.empresaId !== filtroEmpresa) {
        return false;
      }

      // Busca textual
      if (buscaVenda.trim() && !corresponde([
        {valor:n.numero,tipo:"codigo"},{valor:n.cliente},{valor:n.cidade},{valor:n.empresaNome},
        ...n.itens.flatMap(item=>[{valor:item.produto_descricao},{valor:item.produto_codigo_auxiliar,tipo:"codigo" as const}]),
      ])) return false;

      // Filtro Vendedor
      if (filtroVendedor !== "todos" && n.vendedor !== filtroVendedor) {
        return false;
      }

      // Filtro Departamento
      if (
        filtroDepartamento !== "todos" &&
        !n.itens.some((i) => i.produto_departamento?.trim() === filtroDepartamento)
      ) {
        return false;
      }

      // Filtro Forma Pagamento
      if (filtroFormaPagto !== "todos" && n.formaPagamento !== filtroFormaPagto) {
        return false;
      }

      // Filtro Modelo
      if (filtroModelo !== "todos" && n.modelo !== filtroModelo) {
        return false;
      }

      if (filtroMargem === "custo-incompleto" && n.coberturaCusto >= 100) return false;
      if (filtroMargem === "negativa" && !(n.coberturaCusto > 0 && n.margemBruta < 0)) return false;
      if (filtroMargem === "baixa" && !(n.coberturaCusto > 0 && n.margemBruta >= 0 && n.margemBruta < 20)) return false;
      if (filtroMargem === "saudavel" && !(n.coberturaCusto > 0 && n.margemBruta >= 20)) return false;

      return true;
    });
  }, [
    notas,
    buscaVenda,
    filtroEmpresa,
    filtroVendedor,
    filtroDepartamento,
    filtroFormaPagto,
    filtroModelo,
    filtroMargem,
  ]);

  // Resumo dos filtros aplicados
  const resumoBusca = useMemo(() => {
    let faturamento = 0;
    let itensTotal = 0;
    const clientes = new Set<string>();

    for (const n of notasFiltradas) {
      faturamento += n.total;
      itensTotal += n.quantidadeItens;
      if (n.cliente) clientes.add(n.cliente.toUpperCase());
    }
    const totalNotas = notasFiltradas.length;
    const ticketMedio = totalNotas ? faturamento / totalNotas : 0;
    const margens = resumirMargens(notasFiltradas.flatMap((nota) => nota.itens));
    return { faturamento, totalNotas, clientes: clientes.size, ticketMedio, itensTotal, ...margens };
  }, [notasFiltradas]);



  function limparTodosFiltros() {
    if(detalheItem)limparDetalheItem();
    setBuscaVenda("");
    setFiltroEmpresa("todos");
    setFiltroVendedor("todos");
    setFiltroDepartamento("todos");
    setFiltroFormaPagto("todos");
    setFiltroModelo("todos");
    setFiltroMargem("todas");
  }

  async function consultar(periodoDaConsulta = periodo) {
    if (!empresaId || !periodoDaConsulta.inicial || !periodoDaConsulta.final) {
      toast.error("Preencha o período de consulta");
      return;
    }
    if (periodoDaConsulta.inicial > periodoDaConsulta.final) {
      toast.error("A data inicial deve ser anterior à data final");
      return;
    }
    try {
      const mesmoRecorte = periodoDaConsulta.inicial===periodoConsultado.inicial && periodoDaConsulta.final===periodoConsultado.final;
      await consultarVendas({ empresaId, periodo: periodoDaConsulta, forcarAtualizacao: mesmoRecorte });
      setPeriodoConsultado(periodoDaConsulta);
      const params=new URLSearchParams(window.location.search);
      params.set("periodoInicial",periodoDaConsulta.inicial);
      params.set("periodoFinal",periodoDaConsulta.final);
      window.history.replaceState(null,"",`${window.location.pathname}?${params.toString()}`);
      toast.success("Vendas consultadas com sucesso!");
    } catch (causa) {
      if (causa instanceof DOMException && causa.name === "AbortError") return;
      const mensagem =
        causa instanceof Error ? causa.message : "Erro ao consultar as vendas.";
      toast.error(mensagem);
    }
  }

  async function handleExportarPdf(modo: "download" | "imprimir" | "arquivo" = "download") {
    if (loading || erro) return;
    if (notasFiltradas.length === 0) {
      toast.error("Não há notas fiscais para exportar no período filtrado.");
      return;
    }
    try {
    const arquivo=await exportarPdfVendas({
      contexto: {
        empresaNome: empresaId === "todas" ? "Todas as Empresas (Consolidado)" : (empresaAtual?.razaoSocial ?? "Empresa Selecionada"),
        cnpj: empresaId === "todas" ? undefined : empresaAtual?.cnpj,
        periodo: periodoConsultado,
      },
      notas: notasFiltradas,
      escopoItens:rotuloDetalhe,
      modo,
    });
    if(modo==="arquivo")return arquivo;
    if (modo === "download") {
      toast.success("Relatório de Vendas em PDF gerado com sucesso!");
    } else {
      toast.success("Preparando documento para impressão...");
    }
    }catch{toast.error("Não foi possível gerar o PDF de vendas.");}
  }

  const temFiltrosAtivos =
    Boolean(detalheItem)||Boolean(buscaVenda.trim()) ||
    filtroEmpresa !== "todos" ||
    filtroVendedor !== "todos" ||
    filtroDepartamento !== "todos" ||
    filtroFormaPagto !== "todos" ||
    filtroModelo !== "todos" ||
    filtroMargem !== "todas";

  const filtrosAtivos = [
    ...(detalheItem?[{rotulo:"Itens do recorte",valor:rotuloDetalhe??"Recorte selecionado",onRemover:limparDetalheItem}]:[]),
    ...(filtroEmpresa !== "todos" ? [{rotulo: "Empresa", valor: empresas.find(e => e.id === filtroEmpresa)?.razaoSocial ?? filtroEmpresa, onRemover: () => setFiltroEmpresa("todos")}] : []),
    ...(buscaVenda.trim() ? [{ rotulo: "Busca", valor: buscaVenda.trim(), onRemover: () => setBuscaVenda("") }] : []),
    ...(filtroVendedor !== "todos"
      ? [{ rotulo: "Vendedor", valor: filtroVendedor, onRemover: () => setFiltroVendedor("todos") }]
      : []),
    ...(filtroDepartamento !== "todos"
      ? [{ rotulo: "Departamento", valor: filtroDepartamento, onRemover: () => setFiltroDepartamento("todos") }]
      : []),
    ...(filtroFormaPagto !== "todos"
      ? [{ rotulo: "Pagamento", valor: filtroFormaPagto, onRemover: () => setFiltroFormaPagto("todos") }]
      : []),
    ...(filtroModelo !== "todos"
      ? [{ rotulo: "Modelo", valor: `Modelo ${filtroModelo}`, onRemover: () => setFiltroModelo("todos") }]
      : []),
    ...(filtroMargem !== "todas"
      ? [{
          rotulo: "Margem",
          valor:
            filtroMargem === "negativa" ? "Negativa"
            : filtroMargem === "baixa" ? "Baixa (0–20%)"
            : filtroMargem === "saudavel" ? "Saudável (20%+)"
            : "Custo incompleto",
          onRemover: () => setFiltroMargem("todas"),
        }]
      : []),
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Painel de Consulta & Filtros */}
      <PageHeader
        titulo="Vendas"
        meta={
          <>
            {empresas.find((item) => item.id === empresaId)?.razaoSocial ?? "Empresa"} ·{" "}
            {periodoConsultado.inicial.split("-").reverse().join("/")} a{" "}
            {periodoConsultado.final.split("-").reverse().join("/")}
            {periodo.inicial !== periodoConsultado.inicial || periodo.final !== periodoConsultado.final
              ? " · novo período aguardando consulta"
              : ""}
          </>
        }
      />

      <SearchToolbar recolherMobile
        filtros={
          <DateRangeFilter
            value={periodo}
            onChange={setPeriodo}
            onConsultar={consultar}
            loading={loading}
          />
        }
        aviso={loading ? "Consultando vendas..." : erro ? undefined : `${formatarNumero(notasFiltradas.length, 0)} de ${formatarNumero(notas.length, 0)} notas`}
      />

      {erro ? (
        <FeedbackState
          variant="error"
          title="Não foi possível consultar as vendas"
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {detalheItem&&<p role="status" className="text-xs text-muted-foreground">{rotuloDetalhe}. {detalheItem.dimensao==="invalido"?"Remova o filtro para retornar à consulta de vendas.":"Os valores representam apenas os itens correspondentes, não o total das notas fiscais."}</p>}
      {/* Tabela Principal de Vendas */}
      <section aria-label="Resultados de vendas" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {/* Botões de Ação e Exportação */}
              <div className="no-print flex flex-wrap items-center gap-2">
                <ExportDropdown
                  prepararPdf={()=>handleExportarPdf("arquivo")}
                  snapshotExportacao={notasFiltradas}
                  chaveExportacao={JSON.stringify([empresaId,periodoConsultado,detalheItem,buscaVenda,filtroEmpresa,filtroVendedor,filtroDepartamento,filtroFormaPagto,filtroModelo,filtroMargem,notasFiltradas.length])}
                  prepararCsv={async () => exportarCsv(notasFiltradas.flatMap((nota) => nota.itens),!!detalheItem)}
                  onImprimir={() => handleExportarPdf("imprimir")}
                  disabled={loading || !!erro || notasFiltradas.length === 0}
                  label="Exportar"
                />
              </div>
            </div>

            {/* Barra de Busca e Filtros Combinados */}
            <DataFilterBar
              busca={buscaVenda}
              onBuscaChange={(valor) => {
                setBuscaVenda(valor);
              }}
              placeholder="Buscar por NF, cliente, cidade ou produto..."
              onLimpar={limparTodosFiltros}
              temFiltrosAtivos={temFiltrosAtivos}
            >

              <FiltrosPopover ativos={filtrosSecundariosAtivos}>
              {/* Filtro Empresa (quando em modo consolidado) */}
              {opcoesFiltro.empresas.length > 1 && (
                <div className="w-full">
                  <Select
                    value={filtroEmpresa}
                    onValueChange={(v) => {
                      setFiltroEmpresa(v);
                    }}
                  >
                    <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs font-semibold">
                      <SelectValue placeholder="Empresa" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos" className="font-bold text-primary">
                        Todas as empresas
                      </SelectItem>
                      {opcoesFiltro.empresas.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id} className="text-xs">
                          {emp.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Filtro Vendedor */}
              {opcoesFiltro.vendedores.length > 0 && (
                <div className="w-full">
                  <Select
                    value={filtroVendedor}
                    onValueChange={(v) => {
                      setFiltroVendedor(v);
                    }}
                  >
                    <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs">
                      <SelectValue placeholder="Vendedor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os Vendedores</SelectItem>
                      {opcoesFiltro.vendedores.map((vend) => (
                        <SelectItem key={vend} value={vend}>
                          {vend}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Filtro Departamento */}
              {opcoesFiltro.departamentos.length > 0 && (
                <div className="w-full">
                  <Select
                    value={filtroDepartamento}
                    onValueChange={(d) => {
                      setFiltroDepartamento(d);
                    }}
                  >
                    <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs">
                      <SelectValue placeholder="Departamento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos Departamentos</SelectItem>
                      {opcoesFiltro.departamentos.map((dep) => (
                        <SelectItem key={dep} value={dep}>
                          {dep}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Filtro Forma de Pagamento */}
              {opcoesFiltro.formasPagto.length > 0 && (
                <div className="w-full">
                  <Select
                    value={filtroFormaPagto}
                    onValueChange={(fp) => {
                      setFiltroFormaPagto(fp);
                    }}
                  >
                    <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs">
                      <SelectValue placeholder="Forma Pagto" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todas as Formas</SelectItem>
                      {opcoesFiltro.formasPagto.map((fp) => (
                        <SelectItem key={fp} value={fp}>
                          {fp}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {opcoesFiltro.modelos.length > 0 && (
                <div className="w-full">
                  <Select
                    value={filtroModelo}
                    onValueChange={(modelo) => {
                      setFiltroModelo(modelo);
                    }}
                  >
                    <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs">
                      <SelectValue placeholder="Modelo fiscal" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os Modelos</SelectItem>
                      {opcoesFiltro.modelos.map((modelo) => (
                        <SelectItem key={modelo} value={modelo}>
                          Modelo {modelo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="w-full">
                <Select
                  value={filtroMargem}
                  onValueChange={(valor) => {
                    setFiltroMargem(valor as FiltroMargem);
                  }}
                >
                  <SelectTrigger className="min-h-11 w-full text-base sm:min-h-9 sm:text-xs">
                    <SelectValue placeholder="Margem" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as margens</SelectItem>
                    <SelectItem value="negativa">Margem negativa</SelectItem>
                    <SelectItem value="baixa">Margem baixa (0% a 20%)</SelectItem>
                    <SelectItem value="saudavel">Margem saudável (20%+)</SelectItem>
                    <SelectItem value="custo-incompleto">Custo incompleto</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              </FiltrosPopover>

            </DataFilterBar>

            <FiltrosAtivos filtros={filtrosAtivos} />
          </div>

          {loading ? (
            <FeedbackState variant="loading" title="Consultando vendas" />
          ) : !erro && vendas.length > 0 ? (
            <>
              {/* Resumo Consolidado dos Filtros Aplicados */}
              <div className="no-print mb-4">
                <MetricsStrip
                  itens={[
                    {
                      rotulo: "Total faturado",
                      valor: formatarMoeda(resumoBusca.faturamento),
                      detalhe: `${formatarNumero(resumoBusca.itensTotal, 0)} itens`,
                      definicao:
                        "Soma do total das notas filtradas, com descontos abatidos e frete/seguro/outros somados.",
                    },
                    {
                      rotulo: "Notas fiscais",
                      valor: formatarNumero(resumoBusca.totalNotas, 0),
                      detalhe: `${formatarNumero(notasFiltradas.length, 0)} de ${formatarNumero(notas.length, 0)} consultadas`,
                      definicao: "Quantidade de notas fiscais que passaram pelos filtros desta seção.",
                    },
                    {
                      rotulo: "Clientes atendidos",
                      valor: formatarNumero(resumoBusca.clientes, 0),
                      definicao: "Clientes distintos nas notas filtradas (nome do cliente, sem diferenciar filial).",
                    },
                    {
                      rotulo: "Ticket médio",
                      valor: formatarMoeda(resumoBusca.ticketMedio),
                      detalhe: "por nota fiscal",
                      definicao: "Total faturado dividido pelo número de notas filtradas.",
                    },
                    {
                      rotulo: "Lucro bruto",
                      valor: resumoBusca.coberturaCusto > 0 ? formatarMoeda(resumoBusca.lucroBruto) : "—",
                      detalhe: resumoBusca.coberturaCusto > 0 ? "só itens com custo" : "custos não informados",
                      definicao:
                        "Receita dos itens com custo de reposição informado menos esse custo. Itens sem custo ficam fora.",
                    },
                    {
                      rotulo: "Margem bruta",
                      valor:
                        resumoBusca.faturamentoComCusto > 0
                          ? formatarPercentual(resumoBusca.margemBruta, 1)
                          : "—",
                      detalhe:
                        resumoBusca.faturamentoComCusto > 0
                          ? `cobertura ${formatarPercentual(resumoBusca.coberturaCusto, 1)}`
                          : "custos não informados",
                      definicao:
                        "Lucro bruto dividido pela receita dos itens com custo informado. A cobertura mostra quanto do faturamento entra no cálculo.",
                    },
                  ]}
                />
              </div>

              <div className="no-print min-w-0">
                <ReportTable<VendaAgrupada>
                  label="notas filtradas"
                  caption="Notas fiscais emitidas"
                  preferenceId={`vendas-notas:${empresaId}`}
                  data={notasFiltradas}
                  ordenacaoInicial={{ id: "emissao", descending: true }}
                  controlesTabela
                  rowKey={(nota) => nota.id}
                  showExport={false}
                  detalhePrimeiraColuna
                  stickyFirst
                  detalheEm="dialog"
                  tituloDetalhe={(nota) => `NF ${nota.numero}`}
                  metaDetalhe={(nota) => (
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="truncate">{nota.cliente}</span>
                      <span aria-hidden>·</span>
                      <span>{formatarDataBr(nota.emissao)}</span>
                      <span aria-hidden>·</span>
                      <span>
                        {nota.itens.length} {nota.itens.length === 1 ? "item" : "itens"}
                      </span>
                    </span>
                  )}
                  renderDetalhe={(nota) => <TabelaItens itens={nota.itens} />}
                  resumo={(notas) => ({
                    label: `${formatarNumero(notas.length, 0)} ${notas.length === 1 ? "nota" : "notas"}`,
                    itens: [
                      { rotulo: "Valor", valor: formatarMoeda(notas.reduce((t, n) => t + n.total, 0)) },
                      { rotulo: "Itens", valor: formatarNumero(notas.reduce((t, n) => t + n.quantidadeItens, 0), 0) },
                      { rotulo: "Clientes", valor: formatarNumero(new Set(notas.map((n) => n.cliente)).size, 0) },
                    ],
                  })}
                  columns={[
                    {
                      id: "numero",
                      header: <>NF</>,
                      kind: "name",
                      value: (nota) => nota.numero,
                      cell: (nota) => (
                        <div className="flex flex-col">
                          <span className="tabular-nums text-xs font-semibold text-foreground">{nota.numero}</span>
                          {nota.empresaNome ? (
                            <span
                              className="max-w-full break-words text-xs text-muted-foreground"
                              title={nota.empresaNome}
                            >
                              {nota.empresaNome}
                            </span>
                          ) : null}
                        </div>
                      ),
                    },
                    {
                      id: "emissao",
                      header: <>Emissão</>,
                      kind: "date",
                      value: (nota) => /^\d{2}\/\d{2}\/\d{4}$/.test(nota.emissao) ? nota.emissao.split("/").reverse().join("-") : nota.emissao,
                      cell: (nota) => (
                        <span className="tabular-nums text-xs text-muted-foreground">
                          {formatarDataBr(nota.emissao)}
                        </span>
                      ),
                    },
                    {
                      id: "cliente",
                      header: <>Cliente</>,
                      kind: "name",
                      value: (nota) => nota.cliente,
                      cell: (nota) => (
                        <>
                          <div className="min-w-0 break-words text-xs font-medium text-foreground" title={nota.cliente}>
                            {nota.cliente}
                          </div>
                          {nota.cidade || nota.uf ? (
                            <div className="text-[length:var(--texto-xs)] text-muted-foreground">
                              {[nota.cidade, nota.uf].filter(Boolean).join(" · ")}
                            </div>
                          ) : null}
                        </>
                      ),
                    },
                    {
                      id: "vendedor",
                      header: <>Vendedor</>,
                      kind: "name",
                      value: (nota) => nota.vendedor,
                      cell: (nota) => (
                        <span className="block max-w-[150px] truncate text-xs text-muted-foreground" title={nota.vendedor}>
                          {nota.vendedor}
                        </span>
                      ),
                    },
                    {
                      id: "itens",
                      header: <>Itens</>,
                      kind: "number",
                      value: (nota) => nota.quantidadeItens,
                      cell: (nota) => <>{formatarNumero(nota.quantidadeItens, 2)}</>,
                    },
                    {
                      id: "total",
                      header: <>{detalheItem?"Total dos itens (R$)":"Total (R$)"}</>,
                      kind: "currency",
                      value: (nota) => nota.total,
                      cell: (nota) => (
                        <span className="font-mono text-xs font-bold text-foreground">{formatarMoeda(nota.total)}</span>
                      ),
                    },
                    {
                      id: "margem",
                      header: <>Margem</>,
                      kind: "percent",
                      value: (nota) => (nota.coberturaCusto > 0 ? nota.margemBruta : null),
                      cell: (nota) => (
                        <>{nota.coberturaCusto > 0 ? `${formatarNumero(nota.margemBruta, 1)}%` : "—"}</>
                      ),
                    },
                  ]}
                />
              </div>
            </>
          ) : !loading && !erro ? (
            <FeedbackState
              variant="empty"
              title="Nenhuma venda carregada para o período"
              description="Selecione um período acima e clique em Consultar."
            />
          ) : null}
      </section>
    </div>
  );

}


function exportarCsv(vendas: VendaProduto[],recorteItens=false) {
  const cabecalho = [
    "Empresa",
    "NF",
    "Emissão",
    "Cliente",
    "Cidade",
    "UF",
    "Vendedor",
    "Fornecedor",
    "Grupo fiscal",
    "Modelo",
    "Forma de pagamento",
    "Código",
    "Produto",
    "Departamento",
    "Unidade",
    "Quantidade",
    "Valor unitário",
    "Desconto",
    "Frete",
    "Seguro",
    "Outros acréscimos",
    "ICMS-ST",
    "Custo unitário de reposição",
    "Custo total de reposição",
    "Lucro bruto",
    "Margem bruta (%)",
    "Total",
  ];
  const linhas = vendas.map((venda) => {
    const margem = calcularMargemItem(venda);
    return [
    (venda as VendaComEmpresa).empresa_nome || "Empresa Principal",
    venda.nf_numero,
    venda.nf_dt_emissao,
    venda.cliente_nome,
    venda.cliente_cidade,
    venda.cliente_uf,
    venda.vendedor_nome,
    venda.fornecedor_nome ?? "",
    venda.nf_ds_grupo_documento || venda.nf_cd_grupo_documento || "",
    venda.nf_modelo,
    venda.nf_forma_pagto,
    venda.produto_codigo_auxiliar || "",
    venda.produto_descricao,
    venda.produto_departamento,
    venda.produto_un,
    paraNumero(venda.produto_qtde),
    paraNumero(venda.produto_vlr_item),
    paraNumero(venda.produto_vlr_desconto),
    paraNumero(venda.produto_vlr_frete),
    paraNumero(venda.produto_vlr_seguro),
    paraNumero(venda.produto_vlr_outros),
    paraNumero(venda.produto_vlr_icms_stb),
    margem.custoUnitario ?? "",
    margem.custoTotal ?? "",
    margem.lucro ?? "",
    margem.margemPercentual ?? "",
    valorItem(venda),
    ];
  });
  return prepararArquivoCsv(`vendas-syspro-${recorteItens?"itens-recorte-":""}${new Date().toISOString().slice(0, 10)}`, cabecalho, linhas);
}


function TabelaItens({ itens }: { itens: VendaProduto[] }) {
  return (
    <ReportTableFrame label="Itens da nota fiscal">
        <thead className="border-b bg-muted/40 text-left font-bold text-muted-foreground">
          <tr>
            <th className="p-2.5 font-semibold">Código</th>
            <th className="p-2.5 font-semibold">Produto</th>
            <th className="p-2.5 font-semibold">Departamento</th>
            <th className="p-2.5 font-semibold">Un.</th>
            <th className="p-2.5 text-right font-semibold">Qtd.</th>
            <th className="p-2.5 text-right font-semibold">Unitário</th>
            <th className="p-2.5 text-right font-semibold">Desconto</th>
            <th className="p-2.5 text-right font-semibold">Frete</th>
            <th className="p-2.5 text-right font-semibold">Custo reposição</th>
            <th className="p-2.5 text-right font-semibold">Margem bruta</th>
            <th className="p-2.5 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((item, indice) => {
            const margem = calcularMargemItem(item);
            return (
            <tr
              key={`${item.produto_id}-${indice}`}
              className="border-b last:border-0 hover:bg-muted/20"
            >
              <td className="p-2.5 font-mono text-muted-foreground text-[length:var(--texto-xs)]">
                {item.produto_codigo_auxiliar || "—"}
              </td>
              <td className="p-2.5 font-semibold text-foreground">
                {item.produto_descricao}
              </td>
              <td className="p-2.5 text-muted-foreground">
                {item.produto_departamento || "—"}
              </td>
              <td className="p-2.5 text-muted-foreground">
                {item.produto_un || "—"}
              </td>
              <td className="p-2.5 text-right font-mono">
                {formatarNumero(paraNumero(item.produto_qtde), 2)}
              </td>
              <td className="p-2.5 text-right font-mono">
                {formatarMoeda(paraNumero(item.produto_vlr_item))}
              </td>
              <td className="p-2.5 text-right font-mono text-muted-foreground">
                {formatarMoeda(paraNumero(item.produto_vlr_desconto))}
              </td>
              <td className="p-2.5 text-right font-mono text-muted-foreground">
                {formatarMoeda(paraNumero(item.produto_vlr_frete))}
              </td>
              <td className="p-2.5 text-right font-mono text-muted-foreground">
                {margem.custoUnitario === null ? "—" : formatarMoeda(margem.custoUnitario)}
              </td>
              <td className="p-2.5 text-right font-mono font-semibold">
                {margem.margemPercentual === null ? "—" : `${formatarNumero(margem.margemPercentual, 1)}%`}
              </td>
              <td className="p-2.5 text-right font-mono font-bold text-foreground">
                {formatarMoeda(valorItem(item))}
              </td>
            </tr>
            );
          })}
        </tbody>
    </ReportTableFrame>
  );
}
