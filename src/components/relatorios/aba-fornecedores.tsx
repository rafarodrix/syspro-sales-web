"use client";

import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";

import { prepararPesquisa } from "@/lib/global-search";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";

import { ComparativoToggle } from "./comparativo-toggle";


import { useMemo, useState } from "react";
import { VisaoComparativoDimensao } from "./visao-comparativo-dimensao";
import { Boxes, Factory } from "lucide-react";
import { VisaoComposicaoVendas } from "./visao-composicao-vendas";

import { FeedbackState } from "@/components/feedback-state";
import { ReportBarraVisao, ReportVisaoProvider } from "@/components/relatorios/report-barra";
import { ReportTable } from "@/components/relatorios/report-table";
import { ReportViewSelector } from "@/components/relatorios/report-view-toggle";
import { DataFilterBar } from "@/components/data-filter-bar";
import { ReportDiagnostics } from "./report-diagnostics";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import {
  analisarFornecedores,
  produtosPorFornecedor,
  rotuloConcentracao,
  type ClasseFornecedor,
  type LinhaFornecedor,
  type ProdutoDoFornecedor,
} from "@/lib/analise-fornecedores";
import type { Periodo } from "@/components/date-range-filter";
import type { VendaComEmpresa, VendaProduto } from "@/lib/syspro-api";

type VisaoFornecedor = "carteira" | "itens" | "mix";

const PONTO_CLASSE: Record<ClasseFornecedor, string> = {
  A: "bg-positivo",
  B: "bg-atencao",
  C: "bg-muted-foreground/40",
};

function SeloClasse({ classe }: { classe: ClasseFornecedor }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
      <span className={`size-1.5 shrink-0 rounded-full ${PONTO_CLASSE[classe]}`} aria-hidden />
      {classe}
    </span>
  );
}

/**
 * Análise de Fornecedores (Relatórios › Vendas).
 *
 * Duas leituras sobre o fornecedor que vem no item de venda: carteira (quem vende
 * quanto, com classe ABC e diagnóstico de dependência) e itens (produto × fornecedor).
 */
export function AbaFornecedores({
  vendas,
  vendasAnteriores = [],
  comparacaoDisponivel = false,
  rotuloPeriodoAnterior,
  periodo,
}: {
  vendas: (VendaProduto | VendaComEmpresa)[];
  periodo?: Periodo;
  vendasAnteriores?: VendaProduto[];
  comparacaoDisponivel?: boolean;
  rotuloPeriodoAnterior?: string;
}) {
  const [comparativo, setComparativo] = useState(false);
  const [visao,,setVisao,visaoPronta] = useReportViewPreference<VisaoFornecedor>("dimensao",["carteira","itens","mix"],"carteira");
  const [busca, setBusca] = useState("");

  const { linhas, resumo } = useMemo(() => analisarFornecedores(vendas), [vendas]);
  const anterior = useMemo(() => analisarFornecedores(comparativo && comparacaoDisponivel ? vendasAnteriores : []), [comparativo,comparacaoDisponivel,vendasAnteriores]);
  const projetar = (l: LinhaFornecedor) => ({chave:l.chave,nome:[l.fornecedor,l.empresaNome].filter(Boolean).join(" · "),faturamento:l.valorLiquido,faturamentoComCusto:l.faturamentoComCusto,documentos:l.documentos,metricas:{pedidos:l.documentos?.length??null,ticket:l.documentos?.length?l.valorLiquido/l.documentos.length:null,cobertura:l.valorLiquido>0&&l.faturamentoComCusto!==undefined?l.faturamentoComCusto/l.valorLiquido*100:null,lucro:l.temCusto?l.lucro:null,margem:l.temCusto?l.margem:null}});
  const pares = useMemo(() => comparativo ? filtrarParesComparativos(linhas,anterior.linhas,i=>i.chave??i.fornecedor,i=>correspondePesquisaComparativa(busca,i.fornecedor,i.empresaNome)) : {atual:[],anterior:[]}, [comparativo,linhas,anterior.linhas,busca]);
  const produtos = useMemo(() => produtosPorFornecedor(vendas), [vendas]);

  // Base cujo SysproServer ainda não devolve fornecedor: nada a analisar.
  const somenteSemFornecedor = vendas.length > 0 && resumo.fornecedoresAtivos === 0;

  const filtradas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return linhas.filter(linha => corresponde([{valor:linha.fornecedor},{valor:linha.empresaNome}]));
  }, [linhas, busca]);

  const itensLista = useMemo(() => {
    const lista: (ProdutoDoFornecedor & { fornecedor: string; fornecedorChave: string })[] = [];
    for (const [fornecedor, listaDoFornecedor] of produtos) {
      for (const produto of listaDoFornecedor) lista.push({ ...produto, fornecedor: produto.fornecedorNome ?? fornecedor, fornecedorChave: fornecedor });
    }
    return lista.sort((a, b) => b.venda - a.venda);
  }, [produtos]);

  const itensFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return itensLista.filter(item => corresponde([{valor:item.produto},{valor:item.fornecedor},{valor:item.codigo,tipo:"codigo"}]));
  }, [itensLista, busca]);

  const fornecedoresClasseA = useMemo(
    () =>
      linhas.filter(
        (linha) => linha.classe === "A" && linha.fornecedor.toUpperCase() !== "SEM FORNECEDOR INFORMADO",
      ).length,
    [linhas],
  );

  const fornecedoresMargemNegativa = useMemo(
    () => linhas.filter((linha) => linha.margem !== null && linha.margem < 0).length,
    [linhas],
  );

  function exportarProdutos() {
    const linhasCsv: (string | number)[][] = [];
    const fornecedoresVisiveis = new Set(filtradas.map(linha => linha.chave ?? linha.fornecedor));
    const recorte = visao === "itens" ? itensFiltrados : itensLista.filter(item => fornecedoresVisiveis.has(item.fornecedorChave));
    for (const produto of recorte) {
      linhasCsv.push([
        produto.fornecedor,
        produto.codigo,
        produto.produto,
        produto.quantidade,
        produto.custoAquisicao ?? "",
        produto.custoReposicao ?? "",
        produto.venda,
        produto.lucro ?? "",
        produto.margem === null ? "" : produto.margem,
      ]);
    }
    exportarParaCSV(
      `produtos-por-fornecedor-${periodo?.inicial ?? ""}-a-${periodo?.final ?? ""}`,
      [
        "Fornecedor",
        "Código",
        "Produto",
        "Quantidade",
        "Custo de aquisição (referência)",
        "CMV de reposição (base coberta)",
        "Venda líquida",
        "Lucro",
        "Margem %",
      ],
      linhasCsv,
    );
  }

  if (somenteSemFornecedor) {
    return (
      <FeedbackState
        variant="empty"
        title="Esta empresa ainda não devolve fornecedor"
        description={`Os ${formatarNumero(resumo.itensSemFornecedor, 0)} itens vendidos no período vieram sem fornecedor na rota produto/venda. Atualize o SysproServer desta base com a versão que envia fornecedor_codigo e fornecedor_nome — a análise passa a funcionar sem mudança no portal.`}
      />
    );
  }

  return (
    <ReportVisaoProvider>
      <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
        <ReportBarraVisao controlesDireita={visao === "carteira" ? <ComparativoToggle ativo={comparativo} onChange={setComparativo}/>:null}>
          <ReportViewSelector
            pronto={visaoPronta}
            view={visao}
            options={[
              { value: "carteira", label: "Fornecedores", icon: Factory },
              { value: "itens", label: "Itens por fornecedor", icon: Boxes },
              { value: "mix", label: "Departamentos por fornecedor", icon: Factory },
            ]}
            onViewChange={(proxima) => { if (proxima !== visao) { setComparativo(false); setBusca(""); setVisao(proxima as VisaoFornecedor); } }}
          />
        </ReportBarraVisao>
        {visao !== "mix" && !comparativo && <ReportIndicators itens={[
          {rotulo:"Fornecedores ativos", valor:formatarNumero(resumo.fornecedoresAtivos,0), definicao:"Fornecedores identificados no período, antes dos filtros locais."},
          {rotulo:"Venda líquida", valor:formatarMoeda(resumo.vendaTotal), definicao:"Venda líquida na base de fornecedores do período."},
          ...(visao === "carteira" ? [{rotulo:"Diferença repos. − aquis.", valor:resumo.diferencaCustosComparaveis == null ? "—" : formatarMoeda(resumo.diferencaCustosComparaveis), detalhe:`${formatarNumero(resumo.itensCustosComparaveis,0)} de ${formatarNumero(resumo.totalLinhas,0)} linhas · ${formatarPercentual(resumo.coberturaCustosComparaveis,1)} de cobertura`, definicao:"Diferença entre reposição e aquisição somente nas linhas com ambas as bases; não equivale a lucro ou orçamento de compra."}] : []),
          ...(visao === "itens" ? [{rotulo:"Itens por fornecedor",valor:formatarNumero(itensLista.length,0),definicao:"Identidades de produto consolidadas por fornecedor no período."}] : [{rotulo:"Margem geral",valor:resumo.margemGeral == null ? "—" : formatarPercentual(resumo.margemGeral,1),definicao:"Margem sobre a receita coberta por custo de reposição na base de fornecedores."}]),
        ]}/>}
        {visao !== "mix" && !comparativo && <p className="text-xs text-muted-foreground">Indicadores do período completo, antes da busca local. A tabela e seu rodapé acompanham os filtros aplicados.</p>}
        {visao === "mix" && <>
          <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Buscar fornecedor ou departamento..." temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => setBusca("")} />
          <VisaoComposicaoVendas vendas={vendas} visao="fornecedores" busca={busca} />
        </>}
        {visao === "carteira" ? (
          <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
            <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Filtrar por fornecedor..." temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => setBusca("")} />
            {busca.trim() && <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{formatarNumero(filtradas.length,0)} de {formatarNumero(linhas.length,0)} fornecedores correspondem à busca.</p>}
            {comparativo ? <VisaoComparativoDimensao dimensaoId="fornecedor" rotuloDimensao="Fornecedor" itensAtuais={pares.atual.map(projetar)} itensAnteriores={pares.anterior.map(projetar)} comparacaoDisponivel={comparacaoDisponivel && !(vendasAnteriores.length>0 && anterior.resumo.fornecedoresAtivos===0)} rotuloPeriodoAnterior={rotuloPeriodoAnterior} metricas={["pedidos","ticket","lucro","margem"]}/> : <ReportTable preencherAltura
              label="carteira de fornecedores"
              caption="Carteira completa de fornecedores" preferenceId="fornecedores-carteira" legacyPreferenceId="Carteira completa de fornecedores"
              hiddenColumnIds={["custoAquisicao","diferencaCustosComparaveis","vendaBruta","descontos","acrescimos","clientes"]}
              data={filtradas}
              rowKey={(linha) => linha.chave ?? linha.fornecedor}
              stickyFirst
              exportObservacoes="Indicadores globais usam o período completo; linhas e totais da tabela seguem o recorte filtrado. Venda bruta − descontos + acréscimos = venda líquida. Margem usa receita coberta por reposição. Diferença reposição − aquisição somente nas linhas com ambas as bases."
              exportExtras={[
                {
                  id: "produtos-por-fornecedor",
                  titulo: "Produtos por fornecedor (CSV)",
                  descricao: "Produtos do recorte filtrado, com quantidade, venda, lucro e margem",
                  icone: Boxes,
                  onSelect: exportarProdutos,
                },
              ]}
              columns={[
                { id: "empresa", header: "Empresa", kind: "name", value: item => item.empresaNome ?? "", cell: item => item.empresaNome ?? "—" },
                {
                  id: "fornecedor",
                  header: <>Fornecedor</>,
                  kind: "name" as const,
                  value: (linha: LinhaFornecedor) => linha.fornecedor,
                  cell: (linha: LinhaFornecedor) => (
                    <span className="block max-w-[20rem] truncate font-medium">{linha.fornecedor}</span>
                  ),
                },
                {
                  id: "classe",
                  header: <>Classe</>,
                  kind: "name" as const,
                  value: (linha: LinhaFornecedor) => linha.classe,
                  cell: (linha: LinhaFornecedor) => <SeloClasse classe={linha.classe} />,
                },
                {
                  id: "custoAquisicao",
                  header: (
                    <span title="Referência do fornecedor nos itens vendidos (custo de aquisição informado × quantidade)">
                      Custo aquis.
                    </span>
                  ),
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.custoAquisicao,
                  cell: (linha: LinhaFornecedor) => <>{linha.custoAquisicao === null ? "—" : formatarMoeda(linha.custoAquisicao)}</>,
                },
                {
                  id: "custoReposicao",
                  header: (
                    <span title="CMV da venda: custo unitário de reposição da API × quantidade; mesma base do lucro">
                      CMV repos.
                    </span>
                  ),
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.custoReposicao,
                  cell: (linha: LinhaFornecedor) => <>{linha.custoReposicao === null ? "—" : formatarMoeda(linha.custoReposicao)}</>,
                },
                {
                  id: "diferencaCustosComparaveis",
                  header: <span title="Reposição menos aquisição apenas de itens com ambos os custos disponíveis">Dif. custos</span>,
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.diferencaCustosComparaveis,
                  cell: (linha: LinhaFornecedor) => <>{linha.diferencaCustosComparaveis === null ? "—" : formatarMoeda(linha.diferencaCustosComparaveis)}</>,
                },
                {
                  id: "lucro",
                  header: <>Lucro</>,
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.temCusto ? linha.lucro : null,
                  cell: (linha: LinhaFornecedor) =>
                    linha.temCusto ? (
                      <span className={linha.lucro < 0 ? "font-semibold text-negativo" : ""}>
                        {formatarMoeda(linha.lucro)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    ),
                },
                {
                  id: "margem",
                  header: <>Margem</>,
                  kind: "percent" as const,
                  value: (linha: LinhaFornecedor) => linha.margem,
                  cell: (linha: LinhaFornecedor) => (
                    <span
                      className={
                        linha.margem !== null && linha.margem < 0 ? "font-semibold text-negativo" : ""
                      }
                    >
                      {linha.margem === null ? "—" : formatarPercentual(linha.margem, 1)}
                    </span>
                  ),
                },
                {
                  id: "vendaBruta",
                  header: <>Venda bruta</>,
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.valorVendido,
                  cell: (linha: LinhaFornecedor) => <>{formatarMoeda(linha.valorVendido)}</>,
                },
                {
                  id: "descontos",
                  header: <span title="Descontos concedidos nos itens deste fornecedor">Descontos</span>,
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.descontos,
                  cell: (linha: LinhaFornecedor) => <>{formatarMoeda(linha.descontos)}</>,
                },
                {
                  id: "acrescimos",
                  header: (
                    <span title="Frete, seguro e outros acréscimos somados ao item">Acréscimos</span>
                  ),
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.acrescimos,
                  cell: (linha: LinhaFornecedor) => <>{formatarMoeda(linha.acrescimos)}</>,
                },
                {
                  id: "liquida",
                  header: <>Venda líquida</>,
                  kind: "currency" as const,
                  value: (linha: LinhaFornecedor) => linha.valorLiquido,
                  cell: (linha: LinhaFornecedor) => <>{formatarMoeda(linha.valorLiquido)}</>,
                },
                {
                  id: "participacao",
                  header: <>Part.</>,
                  kind: "percent" as const,
                  value: (linha: LinhaFornecedor) => linha.participacao,
                  cell: (linha: LinhaFornecedor) => <>{formatarPercentual(linha.participacao, 1)}</>,
                },
                {
                  id: "skus",
                  header: <>SKUs</>,
                  kind: "number" as const,
                  value: (linha: LinhaFornecedor) => linha.skus,
                  cell: (linha: LinhaFornecedor) => <>{formatarNumero(linha.skus, 0)}</>,
                },
                {
                  id: "clientes",
                  header: (
                    <span title="Clientes distintos que compraram itens deste fornecedor">Clientes</span>
                  ),
                  kind: "number" as const,
                  value: (linha: LinhaFornecedor) => linha.clientes,
                  cell: (linha: LinhaFornecedor) => <>{formatarNumero(linha.clientes, 0)}</>,
                },
              ]}
              renderDetalhe={(linha) => <DetalheProdutos lista={produtos.get(linha.chave ?? linha.fornecedor) ?? []} />}
              resumo={(lista) => ({
                label: `${formatarNumero(lista.length, 0)} de ${formatarNumero(linhas.length, 0)} fornecedor(es)`,
                itens: [
                  { rotulo: "Custo aquis. (ref.)", valor: lista.some(l => l.custoAquisicao !== null) ? formatarMoeda(lista.reduce((t, l) => t + (l.custoAquisicao ?? 0), 0)) : "—" },
                  { rotulo: "CMV repos.", valor: lista.some(l => l.custoReposicao !== null) ? formatarMoeda(lista.reduce((t, l) => t + (l.custoReposicao ?? 0), 0)) : "—" },
                  { rotulo: "Diferença (base pareada)", valor: lista.some(l => l.itensCustosComparaveis > 0) ? formatarMoeda(lista.reduce((t, l) => t + (l.diferencaCustosComparaveis ?? 0), 0)) : "—" },
                  { rotulo: "Lucro (base coberta)", valor: lista.some(l => l.temCusto) ? formatarMoeda(lista.reduce((t, l) => t + (l.temCusto ? l.lucro : 0), 0)) : "—" },
                  { rotulo: "Venda líquida", valor: formatarMoeda(lista.reduce((t, l) => t + l.valorLiquido, 0)) },
                ],
              })}
              detalheEm="dialog"
              tituloDetalhe={(linha) => linha.fornecedor}
              metaDetalhe={(linha) =>
                `${formatarNumero(linha.skus, 0)} SKUs · ${formatarNumero(linha.clientes, 0)} clientes · classe ${linha.classe}`
              }
              modoDetalhe="fechado"
              detalhePrimeiraColuna
            />}
          </div>
        ) : null}

        {visao === "itens" ? (
          <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
            <DataFilterBar busca={busca} onBuscaChange={setBusca} placeholder="Filtrar por produto, código ou fornecedor..." temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => setBusca("")} />
            {busca.trim() && <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{formatarNumero(itensFiltrados.length,0)} de {formatarNumero(itensLista.length,0)} produtos correspondem à busca.</p>}
            <ReportTable preencherAltura
              label="itens por fornecedor"
              caption="Itens vendidos por fornecedor" preferenceId="fornecedores-itens" legacyPreferenceId="Itens vendidos por fornecedor"
              hiddenColumnIds={["custoAquisicao"]}
              data={itensFiltrados}
              rowKey={(item) => JSON.stringify([item.fornecedorChave,item.chave ?? item.codigo])}
              stickyFirst
              exportObservacoes="Um item por produto e fornecedor. Venda é líquida de desconto; margem só existe onde há custo de reposição informado."
              exportExtras={[
                {
                  id: "produtos-por-fornecedor",
                  titulo: "Todos os itens (CSV)",
                  descricao: "SKU, quantidade, venda, lucro e margem",
                  icone: Boxes,
                  onSelect: exportarProdutos,
                },
              ]}
              columns={[
                {
                  id: "fornecedor",
                  header: <>Fornecedor</>,
                  kind: "name" as const,
                  value: (item) => item.fornecedor,
                  cell: (item) => (
                    <span className="block max-w-[18rem] truncate">{item.fornecedor}</span>
                  ),
                },
                {
                  id: "codigo",
                  header: <>Código</>,
                  kind: "name" as const,
                  value: (item) => item.codigo,
                  cell: (item) => <>{item.codigo}</>,
                },
                {
                  id: "produto",
                  header: <>Produto</>,
                  kind: "name" as const,
                  value: (item) => item.produto,
                  cell: (item) => <span className="block max-w-[24rem] truncate">{item.produto}</span>,
                },
                {
                  id: "quantidade",
                  header: <>Qtd</>,
                  kind: "number" as const,
                  value: (item) => item.quantidade,
                  cell: (item) => <>{formatarNumero(item.quantidade, 2)}</>,
                },
                {
                  id: "custoAquisicao",
                  header: (
                    <span title="Referência do fornecedor nos itens vendidos (custo de aquisição informado × quantidade)">
                      Custo aquis.
                    </span>
                  ),
                  kind: "currency" as const,
                  value: (item) => item.custoAquisicao,
                  cell: (item) => <>{item.custoAquisicao === null ? "—" : formatarMoeda(item.custoAquisicao)}</>,
                },
                {
                  id: "custoReposicao",
                  header: (
                    <span title="CMV dos itens com custo de reposição convertido válido; mesma base do lucro">
                      CMV repos.
                    </span>
                  ),
                  kind: "currency" as const,
                  value: (item) => item.custoReposicao,
                  cell: (item) => <>{item.custoReposicao === null ? "—" : formatarMoeda(item.custoReposicao)}</>,
                },
                {
                  id: "venda",
                  header: <>Venda</>,
                  kind: "currency" as const,
                  value: (item) => item.venda,
                  cell: (item) => <>{formatarMoeda(item.venda)}</>,
                },
                {
                  id: "lucro",
                  header: <>Lucro</>,
                  kind: "currency" as const,
                  value: (item) => item.lucro,
                  cell: (item) => (
                    <span className={item.lucro !== null && item.lucro < 0 ? "font-semibold text-negativo" : ""}>
                      {item.lucro === null ? "—" : formatarMoeda(item.lucro)}
                    </span>
                  ),
                },
                {
                  id: "margem",
                  header: <>Margem</>,
                  kind: "percent" as const,
                  value: (item) => item.margem,
                  cell: (item) => (
                    <span className={item.margem !== null && item.margem < 0 ? "font-semibold text-negativo" : ""}>
                      {item.margem === null ? "—" : formatarPercentual(item.margem, 1)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        ) : null}
        {visao === "carteira" && !comparativo && <ReportDiagnostics tema="Carteira de fornecedores · período completo, antes dos filtros" metricas={[
          { label: "Fornecedores identificados", value: formatarNumero(resumo.fornecedoresAtivos, 0) },
          { label: "Concentração Top 5", value: formatarPercentual(resumo.participacaoTop5, 1) },
          { label: "Índice de concentração (HHI)", value: formatarNumero(resumo.concentracaoHhi, 0), detail: rotuloConcentracao(resumo.concentracaoHhi) },
          { label: "Fornecedores classe A", value: formatarNumero(fornecedoresClasseA, 0) },
          { label: "Fornecedores com margem negativa", value: formatarNumero(fornecedoresMargemNegativa, 0), attention: fornecedoresMargemNegativa > 0 },
          { label: "Itens sem fornecedor", value: formatarNumero(resumo.itensSemFornecedor, 0), attention: resumo.itensSemFornecedor > 0 },
        ]} />}
      </div>
    </ReportVisaoProvider>
  );
}

/** Produtos do fornecedor, abertos na própria linha da tabela. */
function DetalheProdutos({ lista }: { lista: ProdutoDoFornecedor[] }) {
  if (!lista.length) {
    return <p className="px-1 py-2 text-[length:var(--texto-xs)] text-muted-foreground">Sem produtos no período.</p>;
  }
  return (
    <div className="space-y-1.5">
      <p className="text-[length:var(--texto-2xs)] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        Produtos do fornecedor ({formatarNumero(lista.length, 0)})
      </p>
      <table className="w-full table-fixed text-[length:var(--texto-xs)]">
        <thead className="text-muted-foreground">
          <tr>
            <th className="w-auto py-1 text-left font-medium">Produto</th>
            <th className="w-14 py-1 text-right font-medium">Qtd</th>
            <th className="w-24 py-1 text-right font-medium">Venda</th>
            <th className="w-14 py-1 text-right font-medium">Margem</th>
          </tr>
        </thead>
        <tbody>
          {lista.slice(0, 40).map((produto) => (
            <tr key={produto.codigo} className="border-t border-border/60 align-top">
              <td className="py-1 pr-2 break-words">{produto.produto}</td>
              <td className="num py-1 text-right">{formatarNumero(produto.quantidade, 2)}</td>
              <td className="num py-1 text-right">{formatarMoeda(produto.venda)}</td>
              <td className={`num py-1 text-right ${produto.lucro !== null && produto.lucro < 0 ? "text-negativo" : ""}`}>
                {produto.margem === null ? "—" : formatarPercentual(produto.margem, 1)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {lista.length > 40 ? (
        <p className="pt-1 text-[length:var(--texto-xs)] text-muted-foreground">
          Exibindo 40 de {formatarNumero(lista.length, 0)} produtos.
        </p>
      ) : null}
    </div>
  );
}
