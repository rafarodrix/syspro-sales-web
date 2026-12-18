import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";
import { analiseVendedores as calcularBaseComparativa } from "@/lib/vendas";
import { VisaoComparativoDimensao, dimensaoComercial } from "./visao-comparativo-dimensao";
import { DataFilterBar } from "@/components/data-filter-bar";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import {
  LayoutList,
  MousePointerClick,
  PackageSearch,
} from "lucide-react";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import { DataBarPercent } from "./data-bar-percent";
import { VisaoAnaliticaNotas } from "./visao-analitica-notas";
import { ReportViewSelector, ReportDetailSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import type {
  ItemProdutoPorDimensao,
  ItemVendedorAnalise,
  VendaAgrupada,
} from "@/lib/vendas";
import { VisaoProdutosPorDimensao } from "./visao-produtos-por-dimensao";
import { VisaoComposicaoVendas } from "./visao-composicao-vendas";
import type { VendaProduto } from "@/lib/syspro-api";

type VisaoVendedores = "sintetico" | "produtos" | "analitico" | "mix";

interface AbaVendedoresProps {
  vendas: VendaProduto[];
  busca: string;
  onBuscaChange: (valor: string) => void;
  comparacaoDisponivel?: boolean;
  vendedoresFiltrados: ItemVendedorAnalise[];
  vendedoresAnteriores?: ItemVendedorAnalise[];
  rotuloPeriodoAnterior?: string;
  produtosPorVendedor: ItemProdutoPorDimensao[];
  /** Notas do período (agrupadas por NF), usadas na visão analítica. */
  notasAgrupadas: VendaAgrupada[];
}

export function AbaVendedores({
  vendas,
  vendedoresFiltrados,
  vendedoresAnteriores = [],
  rotuloPeriodoAnterior,
  busca,
  onBuscaChange,
  comparacaoDisponivel = false,
  produtosPorVendedor,
  notasAgrupadas,
}: AbaVendedoresProps) {
  const [comparativo, setComparativo] = useState(false);
  const pares = useMemo(()=>comparativo ? filtrarParesComparativos(calcularBaseComparativa(vendas),vendedoresAnteriores,i=>i.chave??i.nome,i=>correspondePesquisaComparativa(busca,i.nome,i.empresaNome,i.principalProduto)) : {atual:[],anterior:[]},[comparativo,vendas,vendedoresAnteriores,busca]);
  const [visao,setVisao,escolherVisao,visaoPronta] = useReportViewPreference<VisaoVendedores>("dimensao",["sintetico","produtos","analitico","mix"],"sintetico");
  const [vendedoresSelecionados, setVendedoresSelecionados] = useState<
    string[]
  >([]);



  function abrirAnaliticoDoVendedor(nome: string) {
    setVendedoresSelecionados([nome]);
    setComparativo(false);
    setVisao("analitico");
  }

  const dimensaoAtiva = visao === "analitico" || visao === "sintetico" ? "vendedores" : visao;
  const seletorVisao = (
    <ReportViewSelector<"vendedores" | "produtos" | "mix">
      pronto={visaoPronta}
      view={dimensaoAtiva}
      ariaLabel="Dimensão de vendedores"
      options={[
        { value: "vendedores", label: "Vendedores", icon: LayoutList },
        { value: "produtos", label: "Itens por vendedor", icon: PackageSearch },
        { value: "mix", label: "Departamentos por vendedor", icon: LayoutList },
      ]}
      onViewChange={nova => {
        setComparativo(false);
        onBuscaChange("");
        setVendedoresSelecionados([]);
        escolherVisao(nova === "vendedores" ? "sintetico" : nova);
      }}
    />
  );
  const seletorDetalhe = dimensaoAtiva === "vendedores" ? (
    <ReportDetailSelector
      pronto={visaoPronta}
      view={comparativo ? "comparativo" : visao === "analitico" ? "analitico" : "sintetico"}
      ariaLabel="Detalhamento de vendedores"
      onViewChange={nova => {
        setComparativo(nova === "comparativo");
        if (nova === "comparativo") { setVisao("sintetico"); return; }
        if (nova === "analitico") { setVendedoresSelecionados([]); }
        escolherVisao(nova);
      }}
    />
  ) : null;

  const barraVisao = (
    <ReportBarraVisao controlesDireita={<>{seletorDetalhe}</>}>
      {seletorVisao}
    </ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      {barraVisao}
      {visao === "sintetico" && !comparativo && <ReportIndicators incluirPeriodo />}
      {(visao === "sintetico" || visao === "mix" || visao === "produtos" || visao === "analitico") && <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao === "analitico" ? "NF, cliente, vendedor ou cidade" : visao === "produtos" ? "Vendedor, produto ou código" : visao === "mix" ? "Vendedor ou departamento" : "Vendedor, empresa ou produto principal"} temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => onBuscaChange("")}>

      </DataFilterBar>}


      {visao === "sintetico" && comparativo ? <VisaoComparativoDimensao
          dimensaoId="vendedor" rotuloDimensao="Vendedor"
          itensAtuais={pares.atual.map(dimensaoComercial)}
          itensAnteriores={pares.anterior.map(dimensaoComercial)}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={rotuloPeriodoAnterior}
          metricas={["pedidos","ticket","lucro","margem"]}
        /> : visao === "sintetico" ? (
        <>
          {/* Tabela de Ranking Sintético */}
          <ReportTable preencherAltura
            caption="Resumo por vendedor" preferenceId="vendedores-resumo" legacyPreferenceId="Resumo por vendedor"
              hiddenColumnIds={["produtosDistintos","taxaDesconto","lucroBruto","coberturaCusto","principalProduto"]}
            data={vendedoresFiltrados}
             ordenacaoInicial={{id:"faturamento",descending:true}}
            rowKey={(vendedor) => vendedor.chave ?? vendedor.nome}
            columns={[
              { id: "empresa", header: "Empresa", kind: "name", value: vendedor => vendedor.empresaNome ?? "", cell: vendedor => vendedor.empresaNome ?? "—" },
              {
                id: "nome",
                header: <>Vendedor</>,
                kind: "name",
                value: (vendedor) => vendedor.nome,
                cell: (vendedor) => (
                  <button
                    type="button"
                    onClick={() => abrirAnaliticoDoVendedor(vendedor.chave ?? vendedor.nome)}
                    className="inline-flex items-center gap-1.5 text-left hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {vendedor.nome}
                    <MousePointerClick className="size-3 text-muted-foreground" />
                  </button>
                ),
              },
              {
                id: "pedidos",
                header: <>Pedidos / NF</>,
                kind: "number",
                value: (vendedor) => vendedor.pedidos,
                cell: (vendedor) => <>{formatarNumero(vendedor.pedidos, 0)}</>,
              },
              {
                id: "clientes",
                header: <>Clientes Únicos</>,
                kind: "number",
                value: (vendedor) => vendedor.clientes,
                cell: (vendedor) => <>{formatarNumero(vendedor.clientes, 0)}</>,
              },
              {
                id: "produtosDistintos",
                header: <>SKUs distintos</>,
                kind: "number",
                value: (vendedor) => vendedor.produtosDistintos,
                cell: (vendedor) => (
                  <>{formatarNumero(vendedor.produtosDistintos, 0)}</>
                ),
              },
              {
                id: "ticketMedio",
                header: <>Ticket Médio</>,
                kind: "currency",
                value: (vendedor) => vendedor.ticketMedio,
                cell: (vendedor) => <>{formatarMoeda(vendedor.ticketMedio)}</>,
              },
              {
                id: "descontoConcedido",
                header: <>Desconto (R$)</>,
                kind: "currency",
                value: (vendedor) => vendedor.descontoConcedido,
                cell: (vendedor) => (
                  <>{formatarMoeda(vendedor.descontoConcedido)}</>
                ),
              },
              {
                id: "taxaDesconto",
                header: <>% Desconto</>,
                kind: "percent",
                value: (vendedor) => vendedor.taxaDesconto,
                cell: (vendedor) => (
                  <>{formatarPercentual(vendedor.taxaDesconto, 1)}</>
                ),
              },
              {
                id: "faturamento",
                header: <>Faturamento Total</>,
                kind: "currency",
                value: (vendedor) => vendedor.faturamento,
                cell: (vendedor) => <>{formatarMoeda(vendedor.faturamento)}</>,
              },
              {
                id: "lucroBruto",
                header: <>Lucro bruto</>,
                kind: "currency",
                value: (vendedor) => vendedor.lucroBruto,
                cell: (vendedor) => <>{formatarMoeda(vendedor.lucroBruto)}</>,
              },
              {
                id: "margemBruta",
                header: <>Margem</>,
                kind: "percent",
                value: (vendedor) => vendedor.margemBruta,
                cell: (vendedor) => vendedor.coberturaCusto > 0
                  ? <>{formatarPercentual(vendedor.margemBruta, 1)}</>
                  : <>—</>,
              },
              {
                id: "coberturaCusto",
                header: <>Cobertura custo</>,
                kind: "percent",
                value: (vendedor) => vendedor.coberturaCusto,
                cell: (vendedor) => <>{formatarPercentual(vendedor.coberturaCusto, 1)}</>,
              },
              {
                id: "percentual",
                header: <>% Participação</>,
                kind: "percent",
                value: (vendedor) => vendedor.percentual,
                cell: (vendedor) => (
                  <>
                    <DataBarPercent
                      valor={formatarPercentual(vendedor.percentual, 1)}
                      percentual={vendedor.percentual}
                      cor="bg-primary/20"
                    />
                  </>
                ),
              },
              {
                id: "principalProduto",
                header: <>Principal Produto</>,
                kind: "name",
                value: (vendedor) => vendedor.principalProduto,
                cell: (vendedor) => <>{vendedor.principalProduto ?? "—"}</>,
              },
            ]}
          />
        </>
      ) : visao === "mix" ? (
        <VisaoComposicaoVendas vendas={vendas} visao="vendedores" busca={busca} />
      ) : visao === "produtos" ? (
        <VisaoProdutosPorDimensao
          itens={produtosPorVendedor}
          busca={busca}
          dimensaoRotulo="Vendedor"
          dimensaoPlural="vendedores"
          preferenceId="produtos-por-vendedores"
        />
      ) : (
        <VisaoAnaliticaNotas
          notas={notasAgrupadas}
          busca={busca}
          dimensaoChave="vendedor"
          dimensaoRotulo="Vendedor"
          selecionados={vendedoresSelecionados}
          onSelecionadosChange={setVendedoresSelecionados}
          nomeCsvBase="vendas-analitico-vendedor"
          onVoltar={() => setVisao("sintetico")}
        />
      )}
    </div>
    </ReportVisaoProvider>
  );
}
