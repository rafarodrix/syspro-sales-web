"use client";

import { prepararPesquisa } from "@/lib/global-search";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { erroPeriodo } from "@/lib/periodo";
import { PageHeader } from "@/components/ui/page-header";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { StatusRelatorio } from "./relatorios/ui/status-relatorio";
import { SecaoTitulo } from "./relatorios/ui/secao-titulo";
import { FiltroRelatorio } from "./relatorios/filtro-relatorio";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FiltrosPopover } from "@/components/ui/filtros-popover";
import { ExportDropdown } from "@/components/export-dropdown";
import { ReportTable } from "./relatorios/report-table";
import type { ItemRelatorioCompras } from "@/lib/relatorio-compras";
import { ClasseBadge } from "./relatorios/ui/classe-badge";
import { GlossarioRelatorio, GUIAS_RELATORIOS } from "@/components/relatorio-guia";
import {
  DateRangeFilter,
  periodoUltimos90Dias,
  salvarPeriodoCookie,
  type Periodo,
} from "@/components/date-range-filter";
import { FeedbackState } from "@/components/feedback-state";
import { Badge } from "@/components/ui/badge";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { prepararArquivoCsv } from "@/lib/exportar-csv";
import { COLUNAS_EXPORTACAO_COMPRAS, montarLinhasExportacaoCompras } from "@/lib/exportar-compras";
import {
  CRITERIOS_ORDENACAO_COMPRAS,
  SITUACOES_COMPRA,
  custoSugestaoCompra,
  ordenarItensCompras,
  resumirDecisaoCompra,
  rotuloSituacao,
  situacaoEstoque,
  sugestaoCompra,
  type CriterioOrdenacaoCompras,
  type SituacaoCompra,
} from "@/lib/compras-compra";
import { resumirCustosCompras } from "@/lib/custos-syspro";
import type { ClasseCurvaCompras, RelatorioCompras } from "@/lib/relatorio-compras";

const RELATORIO_VAZIO: RelatorioCompras = {
  itens: [],
  resumo: {
    totalProdutos: 0,
    quantidadeVendida: 0,
    quantidadeDevolvida: 0,
    quantidadeLiquidaReal: 0,
    demandaLiquida: 0,
    taxaDevolucao: 0,
    valorVendido: 0,
    valorDevolvido: 0,
    valorVendaLiquida: 0,
    taxaDevolucaoValor: 0,
    produtosSemSaldo: 0,
    produtosSemSaldoLocalizado: 0,
    custoTotalMercadorias: 0,
    receitaLiquidaComCustoReposicao: 0,
    produtosComCMV: 0,
    margemBruta: 0,
    margemBrutaPercentual: 0,
    coberturaCusto: 0,
    custoEstoqueAquisicao: 0,
    custoEstoqueReposicao: 0,
    produtosValorizadosAquisicao: 0,
    produtosValorizadosReposicao: 0,
    produtosComSaldo: 0,
  },
};

/** Faixa compacta de métricas — evita uma grade de cards para números de contexto. */

function badgeSituacao(situacao: SituacaoCompra) {
  if (situacao === "ruptura") return "destructive" as const;
  if (situacao === "critica") return "destructive" as const;
  if (situacao === "abaixo") return "secondary" as const;
  if (situacao === "saudavel") return "default" as const;
  if (situacao === "sem-base-demanda") return "outline" as const;
  return "outline" as const;
}

export function ComprasView({
  empresaId,
  empresaNome,
  periodoInicial360,
  coberturaAlvoInicial,
  grupoEstoquePadrao = "GERAL",
}: {
  empresaId: string;
  empresaNome: string;
  periodoInicial360?: Periodo;
  coberturaAlvoInicial: number;
  
  grupoEstoquePadrao?: string;
}) {
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoInicial360 ?? periodoUltimos90Dias());
  const [periodoConsultado, setPeriodoConsultado] = useState<Periodo | null>(null);
  const [relatorio, setRelatorio] = useState<RelatorioCompras>(RELATORIO_VAZIO);
  const [loading, setLoading] = useState(false);
  const [referenciaCorte, setReferenciaCorte] = useState<{ hoje: string; base: string } | null>(null);

  // Só no cliente: evita divergência de hidratação com o fuso do servidor.
  useEffect(() => {
    const formato = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
    const hoje = formato.format(new Date());
    const ontem = new Date(hoje + "T00:00:00Z");
    ontem.setUTCDate(ontem.getUTCDate() - 1);
    const paraBR = (iso: string) => iso.slice(8, 10) + "/" + iso.slice(5, 7);
    let ativo = true;
    const referencia = { hoje: paraBR(hoje), base: paraBR(ontem.toISOString().slice(0, 10)) };
    queueMicrotask(() => { if (ativo) setReferenciaCorte(referencia); });
    return () => { ativo = false; };
  }, []);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [curva, setCurva] = useState<"todas" | ClasseCurvaCompras>("todas");
  const [situacao, setSituacao] = useState<"todas" | SituacaoCompra>("todas");
  const [ordenacao, setOrdenacao] = useState<CriterioOrdenacaoCompras>("demanda");
  const [alvoDias, setAlvoDias] = useState(coberturaAlvoInicial);
  const opcoesCobertura = useMemo(
    () => [...new Set([coberturaAlvoInicial, 15, 30, 45, 60, 90])].sort((a, b) => a - b),
    [coberturaAlvoInicial],
  );



  const consultaAtiva = useRef<AbortController | null>(null);
  useEffect(() => () => { consultaAtiva.current?.abort(); consultaAtiva.current = null; }, [empresaId]);

  async function consultar(proximoPeriodo: Periodo = periodo) {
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
    try {
      const resposta = await fetch("/api/relatorios/compras", {
        method: "POST",
        signal: controller.signal,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId,
          dtInicial: proximoPeriodo.inicial,
          dtFinal: proximoPeriodo.final,
          forcarAtualizacao: true,
        }),
      });
      const dados = (await resposta.json().catch(() => ({}))) as RelatorioCompras & {
        error?: string;
      };
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      if (!resposta.ok) throw new Error(dados.error || "Erro ao gerar o relatório.");

      if (!Array.isArray(dados.itens) || !dados.resumo || !Number.isFinite(dados.resumo.totalProdutos)) throw new Error("Resposta inválida da análise de compras.");
      setRelatorio(dados);
      setPeriodoConsultado({ ...proximoPeriodo });
      salvarPeriodoCookie(proximoPeriodo);
      toast.success(`${dados.resumo.totalProdutos} produto(s) analisado(s).`);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setPeriodoConsultado(null);
      const mensagem = causa instanceof Error ? causa.message : "Erro ao gerar o relatório.";
      setErro(mensagem);
      setRelatorio(RELATORIO_VAZIO);
      toast.error(mensagem);
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }

  const itensFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    const filtrados = relatorio.itens.filter((item) => {
      if (curva !== "todas" && item.curva !== curva) return false;
      if (situacao !== "todas" && situacaoEstoque(item, alvoDias) !== situacao) return false;
      return corresponde([{valor:item.codigo,tipo:"codigo"},{valor:item.produto},{valor:item.marca}]);
    });
    return ordenarItensCompras(filtrados, ordenacao, alvoDias);
  }, [busca, curva, situacao, ordenacao, alvoDias, relatorio.itens]);

  const resumoDecisao = useMemo(
    () => resumirDecisaoCompra(itensFiltrados, alvoDias),
    [itensFiltrados, alvoDias],
  );

  const custosPeriodo = useMemo(() => resumirCustosCompras(relatorio.itens), [relatorio.itens]);
  const totais = useMemo(() => {
    const somar = (valor: (item: (typeof itensFiltrados)[number]) => number | null | undefined) =>
      itensFiltrados.reduce((total, item) => total + (valor(item) ?? 0), 0);
    return {
      quantidadeVendida: somar((item) => item.quantidadeVendida),
      quantidadeDevolvida: somar((item) => item.quantidadeDevolvida),
      demandaLiquida: somar((item) => item.demandaLiquida),
      estoqueAtual: somar((item) => item.estoqueAtual),
      sugestaoUnidades: somar((item) => sugestaoCompra(item, alvoDias)),
      custos: resumirCustosCompras(itensFiltrados),
    };
  }, [itensFiltrados, alvoDias]);

  function prepararCsvCompras() {
    if (loading || erro || !periodoConsultado) return;
    if (itensFiltrados.length === 0) {
      toast.error("Nada para exportar com os filtros atuais.");
      return;
    }
    const periodo = `${periodoConsultado.inicial}_a_${periodoConsultado.final}`;
    return prepararArquivoCsv(
      `analise-compras-${empresaNome.replace(/[^\w-]+/g, "-").toLowerCase()}-${periodo}`,
      [...COLUNAS_EXPORTACAO_COMPRAS],
      montarLinhasExportacaoCompras(itensFiltrados, alvoDias),
    );

  }

  // paginação agora é responsabilidade do ReportTable

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3">
        <PageHeader
          titulo="Análise de Compras"
          meta={[
            `Cobertura alvo ${coberturaAlvoInicial} dias`,
            `Grupo de estoque ${grupoEstoquePadrao.includes(";") ? grupoEstoquePadrao.split(";").map((item) => item.trim()).join(" + ") : grupoEstoquePadrao}`,
            referenciaCorte ? `Projeção com dias encerrados até ${referenciaCorte.base} · totais incluem ${referenciaCorte.hoje}` : null,
          ].filter(Boolean).join(" · ")}
        />
        <SearchToolbar recolherMobile filtros={<DateRangeFilter value={periodo} onChange={setPeriodo} onConsultar={consultar} loading={loading} />} />
      </div>

      {!loading && !erro && periodoConsultado && (periodo.inicial !== periodoConsultado.inicial || periodo.final !== periodoConsultado.final) && (
        <p role="status" className="text-xs text-muted-foreground">
          O período foi alterado. Clique em Consultar para atualizar os resultados. Dados exibidos: {formatarDataInputParaBR(periodoConsultado.inicial)} a {formatarDataInputParaBR(periodoConsultado.final)}.
        </p>
      )}
      {erro ? (
        <FeedbackState
          variant="error"
          title="Falha na análise"
          description={erro}
          onRetry={() => consultar()}
        />
      ) : null}

      {!loading && !erro && periodoConsultado ? (
        <section className="space-y-2">
          <SecaoTitulo
            eyebrow="Ação"
            titulo="Decisão de compra"
          />
          <MetricsStrip
            itens={[
              {
                rotulo: "Investimento sugerido (reposição)",
                valor: resumoDecisao.produtosComSugestao === 0 || resumoDecisao.sugestoesComCustoReposicao > 0 ? formatarMoeda(resumoDecisao.custoSugestao) : "—",
                detalhe: `${formatarNumero(resumoDecisao.unidadesSugeridas, 0)} un para ${alvoDias} dias · ${resumoDecisao.sugestoesComCustoReposicao}/${resumoDecisao.produtosComSugestao} produtos com custo`,
                definicao: "Quantidade sugerida × custo médio de reposição informado pelo Syspro; estimativa gerencial, não cotação do fornecedor.",
              },
              {
                rotulo: "Rupturas",
                valor: formatarNumero(resumoDecisao.rupturas, 0),
                detalhe: "Estoque ≤ 0 com demanda",
              },
              {
                rotulo: "Críticas",
                valor: formatarNumero(resumoDecisao.criticos, 0),
                detalhe: "< 50% do alvo",
              },
              {
                rotulo: "Abaixo do alvo",
                valor: formatarNumero(resumoDecisao.abaixo, 0),
                detalhe: "50% a 100% do alvo",
              },
              {
                rotulo: "Saudáveis",
                valor: formatarNumero(resumoDecisao.saudaveis, 0),
                detalhe: "100% a 200% do alvo",
              },
              {
                rotulo: "Capital parado (reposição)",
                valor: resumoDecisao.excessoProdutos + resumoDecisao.semDemandaProdutos === 0 || resumoDecisao.capitalParadoComCustoReposicao > 0 ? formatarMoeda(resumoDecisao.excessoCapital + resumoDecisao.semDemandaCapital) : "—",
                detalhe: `${resumoDecisao.capitalParadoComCustoReposicao}/${resumoDecisao.excessoProdutos + resumoDecisao.semDemandaProdutos} produtos com valor conhecido · excesso/sem demanda`,
                definicao: "Saldo não negativo × custo de reposição médio; soma dos produtos em excesso e sem demanda, não apenas unidades excedentes.",
              },
            ]}
          />
        </section>
      ) : null}

      {!loading && !erro && periodoConsultado ? (
        <section className="space-y-2">
          <SecaoTitulo
            eyebrow="Contexto"
            titulo="Base do período"
          />
          <MetricsStrip
            itens={[
              {
                rotulo: "Vendido",
                valor: formatarMoeda(relatorio.resumo.valorVendido),
                detalhe: `${formatarNumero(relatorio.resumo.quantidadeVendida, 0)} un`,
              },
              {
                rotulo: "Devoluções de venda",
                valor: formatarMoeda(relatorio.resumo.valorDevolvido),
                detalhe: `${formatarPercentual(relatorio.resumo.taxaDevolucaoValor, 1)} do valor`,
              },
              {
                rotulo: "Venda líquida",
                valor: formatarMoeda(relatorio.resumo.valorVendaLiquida),
                detalhe: `${formatarNumero(relatorio.resumo.quantidadeLiquidaReal, 0)} un líquidas`,
              },
              {
                rotulo: "Lucro bruto estimado",
                valor: custosPeriodo.produtosComCMV > 0 ? formatarMoeda(custosPeriodo.margemBruta) : "—",
                detalhe: custosPeriodo.produtosComCMV > 0 ? `Margem ${custosPeriodo.receitaLiquidaComCustoReposicao > 0 ? formatarPercentual(custosPeriodo.margemBrutaPercentual, 1) : "—"} · ${formatarPercentual(custosPeriodo.coberturaCusto, 1)} da demanda com estimativa` : "Custo de reposição não informado",
                definicao: "Receita líquida dos produtos com estimativa de CMV menos o CMV de reposição; exclui receita de produtos sem custo.",
              },
              {
                rotulo: "Capital em estoque (reposição)",
                valor: custosPeriodo.produtosValorizadosReposicao > 0 ? formatarMoeda(custosPeriodo.custoEstoqueReposicao) : "—",
                detalhe: `${custosPeriodo.produtosValorizadosReposicao}/${custosPeriodo.produtosComSaldo} produtos com saldo e valor conhecido`,
                definicao: "Saldo não negativo × custo histórico médio de reposição informado pelo Syspro, sem adicionar impostos novamente.",
              },
              {
                rotulo: "Referência de aquisição do saldo",
                valor: custosPeriodo.produtosValorizadosAquisicao > 0 ? formatarMoeda(custosPeriodo.custoEstoqueAquisicao) : "—",
                detalhe: `${custosPeriodo.produtosValorizadosAquisicao}/${custosPeriodo.produtosComSaldo} produtos com saldo e valor conhecido`,
                definicao: "Visão complementar para análise de compras; não representa o capital gerencial em estoque.",
              },
            ]}
          />
        </section>
      ) : null}

      <section className="flex min-w-0 flex-col gap-3" aria-label="Resultados da análise de compras">
          {periodoConsultado && relatorio.itens.length > 0 ? (
          <DataFilterBar
            busca={busca}
            onBuscaChange={(valor) => {
              setBusca(valor);
            }}
            placeholder="Buscar por descrição, código ou marca..."
            temFiltrosAtivos={
              Boolean(busca) || curva !== "todas" || situacao !== "todas"
            }
            onLimpar={() => {
              setBusca("");
              setCurva("todas");
              setSituacao("todas");
            }}
          >
            <FiltrosPopover ativos={Number(curva !== "todas") + Number(situacao !== "todas")}>
            <FiltroRelatorio
              rotulo="Filtrar por curva ABC"
              largura="w-full"
              valor={curva}
              opcoes={[
                { valor: "todas", rotulo: "Todas as curvas" },
                { valor: "A", rotulo: "Curva A" },
                { valor: "B", rotulo: "Curva B" },
                { valor: "C", rotulo: "Curva C" },
              ]}
              onChange={(valor) => {
                setCurva(valor as "todas" | ClasseCurvaCompras);
              }}
            />

            <FiltroRelatorio
              rotulo="Filtrar por situação de estoque"
              largura="w-full"
              valor={situacao}
              opcoes={[
                { valor: "todas", rotulo: "Todas as situações" },
                ...SITUACOES_COMPRA.map((opcao) => ({ valor: opcao.valor, rotulo: opcao.rotulo })),
              ]}
              onChange={(valor) => {
                setSituacao(valor as "todas" | SituacaoCompra);
              }}
            />
            </FiltrosPopover>
            <FiltroRelatorio
              rotulo="Cobertura alvo em dias"
              valor={String(alvoDias)}
              opcoes={opcoesCobertura.map((dias) => ({ valor: String(dias), rotulo: `Alvo ${dias} dias` }))}
              onChange={(valor) => {
                setAlvoDias(Number(valor));
              }}
            />
            <FiltroRelatorio
              rotulo="Ordenar produtos"
              valor={ordenacao}
              opcoes={CRITERIOS_ORDENACAO_COMPRAS.map((criterio) => ({
                valor: criterio.valor,
                rotulo: criterio.rotulo,
              }))}
              onChange={(valor) => {
                setOrdenacao(valor as CriterioOrdenacaoCompras);
              }}
            />
          </DataFilterBar>
          ) : null}

          {loading ? (
            <FeedbackState variant="loading" title="Consultando produtos" description="Vendas, devoluções e estoque." />
          ) : !erro && periodoConsultado && itensFiltrados.length > 0 ? (
            <>

                <ReportTable<ItemRelatorioCompras>
                  label="produtos"
                  caption="Produtos para análise de compra"
                  preferenceId={`compras-produtos:${empresaId}`}

                  data={itensFiltrados}
                  rowKey={(item) => `${item.produtoId ?? item.codigo}-${item.produto}`}
                  showExport={false}
                  controlesTabela
                  stickyFirst
                  acoesExtras={
                    <ExportDropdown
                      prepararCsv={async () => prepararCsvCompras()}
                      snapshotExportacao={itensFiltrados}
                      chaveExportacao={JSON.stringify([empresaId, periodoConsultado, alvoDias])}
                      disabled={loading || !!erro || itensFiltrados.length === 0}
                      label="Exportar CSV"
                    />
                  }
                  columns={[
                    {
                      id: "codigo",
                      header: <>Código</>,
                      kind: "name",
                      value: (item) => item.codigo,
                      cell: (item) => <span className="font-mono">{item.codigo}</span>,
                    },
                    {
                      id: "produto",
                      header: <>Descrição</>,
                      kind: "name",
                      value: (item) => item.produto,
                      cell: (item) => <>{item.produto}</>,
                    },
                    {
                      id: "un",
                      header: <>Un.</>,
                      kind: "name",
                      value: (item) => item.unidade,
                      cell: (item) => <span className="text-muted-foreground">{item.unidade}</span>,
                    },
                    {
                      id: "marca",
                      header: <>Marca</>,
                      kind: "name",
                      value: (item) => item.marca ?? "",
                      cell: (item) => <>{item.marca || "—"}</>,
                    },
                    {
                      id: "curva",
                      header: <>Curva</>,
                      kind: "name",
                      value: (item) => item.curva,
                      cell: (item) => <ClasseBadge classe={item.curva} />,
                    },
                    {
                      id: "vendas",
                      header: <>Vendas no período</>,
                      kind: "number",
                      value: (item) => item.quantidadeVendida,
                      cell: (item) => <>{formatarNumero(item.quantidadeVendida, 0)}</>,
                    },
                    {
                      id: "edv",
                      header: <>Devoluções de venda</>,
                      kind: "number",
                      value: (item) => item.quantidadeDevolvida,
                      cell: (item) => <>{formatarNumero(item.quantidadeDevolvida, 0)}</>,
                    },
                    {
                      id: "demanda",
                      header: <span title="Vendido menos devoluções de venda, limitado ao mínimo zero">Demanda</span>,
                      kind: "number",
                      value: (item) => item.demandaLiquida,
                      cell: (item) => <span className="font-semibold">{formatarNumero(item.demandaLiquida, 0)}</span>,
                    },
                    {
                      id: "estoque",
                      header: <span title="Saldo do movimento mais recente encontrado no Kardex até hoje">Estoque</span>,
                      kind: "number",
                      value: (item) => item.estoqueAtual,
                      cell: (item) => <>{item.estoqueAtual === null ? "-" : formatarNumero(item.estoqueAtual, 0)}</>,
                    },
                    {
                      id: "cobertura",
                      header: <span title="Dias de atendimento com o estoque atual, no ritmo dos dias em que havia estoque">Cobertura</span>,
                      kind: "number",
                      value: (item) => item.coberturaDias,
                      cell: (item) => (
                        <>{item.coberturaDias === null ? "-" : `${formatarNumero(item.coberturaDias, 1)} d`}</>
                      ),
                    },
                    {
                      id: "ruptura",
                      header: (
                        <span title="Dias em ruptura de dias avaliados. O produto só é avaliado a partir do primeiro movimento no período, por isso o total pode ser menor que o período inteiro">
                          Dias em ruptura
                        </span>
                      ),
                      kind: "number",
                      value: (item) => item.diasEmRuptura,
                      cell: (item) => (
                        <>
                          {item.semBaseEstoque ? (
                            <span className="text-muted-foreground">-</span>
                          ) : item.diasEmRuptura > 0 ? (
                            <span
                              className="font-semibold"
                              title={`${item.diasEmRuptura} dia(s) sem saldo positivo em ${item.diasConsiderados ?? item.diasComEstoque + item.diasEmRuptura} dia(s) avaliados do período`}
                            >
                              {formatarNumero(item.diasEmRuptura, 0)}
                              <span className="font-normal text-muted-foreground">
                                /{formatarNumero(item.diasConsiderados ?? item.diasComEstoque + item.diasEmRuptura, 0)}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </>
                      ),
                    },
                    {
                      id: "situacao",
                      header: <span title="Classificação pela cobertura alvo escolhida na tela">Situação</span>,
                      kind: "name",
                      value: (item) => situacaoEstoque(item, alvoDias),
                      cell: (item) => (
                        <Badge variant={badgeSituacao(situacaoEstoque(item, alvoDias))}>
                          {rotuloSituacao(situacaoEstoque(item, alvoDias))}
                        </Badge>
                      ),
                    },
                    {
                      id: "sugestao",
                      header: <span title="Projeção para a cobertura alvo no ritmo dos dias com estoque, descontando o estoque atual">Sugestão</span>,
                      kind: "number",
                      value: (item) => sugestaoCompra(item, alvoDias),
                      cell: (item) => (
                        <span className="font-semibold">{formatarNumero(sugestaoCompra(item, alvoDias), 0)}</span>
                      ),
                    },
                    {
                      id: "custoSugestao",
                      header: <span title="Sugestão de compra × custo de reposição médio">Invest. (repos.)</span>,
                      kind: "currency",
                      value: (item) => custoSugestaoCompra(item, alvoDias),
                      cell: (item) => (
                        <>{custoSugestaoCompra(item, alvoDias) == null ? "-" : formatarMoeda(custoSugestaoCompra(item, alvoDias) ?? 0)}</>
                      ),
                    },
                    {
                      id: "custoAquisicao",
                      header: <span title="Custo médio do fornecedor informado nas vendas do período; referência de compras">Custo aquisição (médio)</span>,
                      kind: "currency",
                      value: (item) => item.custoAquisicaoMedio,
                      cell: (item) => <>{item.custoAquisicaoMedio == null ? "-" : formatarMoeda(item.custoAquisicaoMedio)}</>,
                    },
                    {
                      id: "custoReposicao",
                      header: <span title="Custo efetivo médio informado pelo Syspro; inclui impostos e despesas incorporados">Custo reposição (médio)</span>,
                      kind: "currency",
                      value: (item) => item.custoReposicaoMedio,
                      cell: (item) => <>{item.custoReposicaoMedio == null ? "-" : formatarMoeda(item.custoReposicaoMedio)}</>,
                    },
                    {
                      id: "estoqueAquisicao",
                      header: <span title="Custo de aquisição médio × saldo não negativo; referência complementar">Saldo ref. aquisição</span>,
                      kind: "currency",
                      value: (item) => item.custoEstoqueAquisicao,
                      cell: (item) => <>{item.custoEstoqueAquisicao == null ? "-" : formatarMoeda(item.custoEstoqueAquisicao)}</>,
                    },
                    {
                      id: "estoqueReposicao",
                      header: <span title="Custo de reposição médio × saldo não negativo; capital gerencial">Capital (repos.)</span>,
                      kind: "currency",
                      value: (item) => item.custoEstoqueReposicao,
                      cell: (item) => (
                        <span className="font-semibold">
                          {item.custoEstoqueReposicao == null ? "-" : formatarMoeda(item.custoEstoqueReposicao)}
                        </span>
                      ),
                    },
                    {
                      id: "valorVendido",
                      header: <>Valor vendido</>,
                      kind: "currency",
                      value: (item) => item.valorVendido,
                      cell: (item) => <>{formatarMoeda(item.valorVendido)}</>,
                    },
                    {
                      id: "valorDevolvido",
                      header: <>Valor devolvido</>,
                      kind: "currency",
                      value: (item) => item.valorDevolvido,
                      cell: (item) => (
                        <>
                          {formatarMoeda(item.valorDevolvido)}
                          <span className="block text-[length:var(--texto-xs)] text-muted-foreground">
                            {formatarPercentual(item.taxaDevolucaoValor, 1)}
                          </span>
                        </>
                      ),
                    },
                    {
                      id: "vendaLiquida",
                      header: <>Venda líquida</>,
                      kind: "currency",
                      value: (item) => item.valorVendaLiquida,
                      cell: (item) => (
                        <span className="font-semibold">{formatarMoeda(item.valorVendaLiquida)}</span>
                      ),
                    },
                    {
                      id: "cmvReposicao",
                      header: <span title="Custo médio de reposição × quantidade líquida real">CMV (repos.)</span>,
                      kind: "currency",
                      value: (item) => item.custoTotalMercadorias,
                      cell: (item) => item.custoTotalMercadorias == null ? "—" : formatarMoeda(item.custoTotalMercadorias),
                    },
                    {
                      id: "margem",
                      header: (
                        <span title="(venda líquida real − custo de reposição das unidades líquidas) ÷ venda líquida real">
                          Margem
                        </span>
                      ),
                      kind: "percent",
                      value: (item) => item.margemBrutaPercentual,
                      cell: (item) => (
                        <span
                          className={
                            item.margemBrutaPercentual != null && item.margemBrutaPercentual < 0
                              ? "font-semibold text-destructive"
                              : "font-semibold"
                          }
                        >
                          {item.margemBrutaPercentual == null
                            ? "-"
                            : formatarPercentual(item.margemBrutaPercentual, 1)}
                        </span>
                      ),
                    },
                  ]}
                  resumo={() => ({
                    label: `${formatarNumero(itensFiltrados.length, 0)} produto(s)`,
                    itens: [
                      { rotulo: "Qtd vendida", valor: formatarNumero(totais.quantidadeVendida, 0) },
                      { rotulo: "Devolvida", valor: formatarNumero(totais.quantidadeDevolvida, 0) },
                      { rotulo: "Demanda", valor: formatarNumero(totais.demandaLiquida, 0) },
                      { rotulo: "Estoque", valor: formatarNumero(totais.estoqueAtual, 0) },
                      { rotulo: "Sugestão", valor: formatarNumero(totais.sugestaoUnidades, 0) },
                      { rotulo: "Capital (repos.)", valor: totais.custos.produtosValorizadosReposicao ? formatarMoeda(totais.custos.custoEstoqueReposicao) : "—" },
                      { rotulo: "CMV (repos., estimado)", valor: totais.custos.produtosComCMV ? formatarMoeda(totais.custos.custoTotalMercadorias) : "—" },
                    ],
                  })}
                />
              <StatusRelatorio
                className="py-2"
                itens={[
                  {
                    rotulo: "Universo",
                    valor: `${formatarNumero(relatorio.itens.length, 0)} produto(s) · ${empresaNome}`,
                    definicao: "Produtos retornados pela consulta de vendas e Kardex para a empresa e o período.",
                  },
                  {
                    rotulo: "Período",
                    valor: periodoConsultado
                      ? `${formatarDataInputParaBR(periodoConsultado.inicial)} a ${formatarDataInputParaBR(periodoConsultado.final)}`
                      : "—",
                    definicao: "Período consultado no Syspro.",
                  },
                  {
                    rotulo: "Filtros ativos",
                    valor: formatarNumero(
                      (busca.trim() ? 1 : 0) +
                        (curva !== "todas" ? 1 : 0) +
                        (situacao !== "todas" ? 1 : 0),
                      0,
                    ),
                    destaque: true,
                    definicao: "Conta busca textual, curva ABC e situação aplicados.",
                  },
                ]}
              />
            </>
          ) : erro ? null : periodoConsultado ? (
            <FeedbackState
              variant="empty"
              title="Nenhum produto encontrado"
              description="Ajuste os filtros."
            />
          ) : (
            <FeedbackState
              variant="empty"
              title="Pronto para consultar"
              description="Selecione o período e consulte."
            />
          )}
      </section>

      <GlossarioRelatorio
        itens={GUIAS_RELATORIOS.compras.glossario ?? []}
        guia={GUIAS_RELATORIOS.compras}
        relatorioLabel="Análise de Compras"
      />
    </div>
  );
}
