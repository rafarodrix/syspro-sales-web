import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";
import { analiseGeografica, analiseUFs } from "@/lib/vendas";
import { ComparativoToggle } from "./comparativo-toggle";
import { DataBarPercent } from "./data-bar-percent";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import { LayoutList, Map, MousePointerClick } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataFilterBar } from "@/components/data-filter-bar";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import type {
  ItemGeograficoAnalise,
  ItemUFVendas,
  VendaAgrupada,
} from "@/lib/vendas";
import { VisaoAnaliticaNotas } from "./visao-analitica-notas";
import { ReportViewSelector, ReportDetailSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { VisaoComparativoDimensao, dimensaoComercial } from "./visao-comparativo-dimensao";
import { VisaoComposicaoVendas } from "./visao-composicao-vendas";
import type { VendaProduto } from "@/lib/syspro-api";

export function AbaGeografico({
  vendas,
  busca,
  onBuscaChange,
  cidadesFiltradas,
  ufsFiltradas,
  notasAgrupadas,
  ufsAnteriores = [],
  cidadesAnteriores = [],
  comparacaoDisponivel = false,
  rotuloPeriodoAnterior,
}: {
  vendas: VendaProduto[];
  busca: string;
  onBuscaChange: (valor: string) => void;
  cidadesFiltradas: ItemGeograficoAnalise[];
  ufsFiltradas: ItemUFVendas[];
  notasAgrupadas: VendaAgrupada[];
  ufsAnteriores?: ItemUFVendas[];
  cidadesAnteriores?: ItemGeograficoAnalise[];
  comparacaoDisponivel?: boolean;
  rotuloPeriodoAnterior?: string;
}) {
  const [visao,setVisao,escolherVisao,visaoPronta] = useReportViewPreference("dimensao",["uf","cidade","analitico","mix"] as const,"uf");
  const [comparativo, setComparativo] = useState(false);
  const [uf, setUf] = useState<string | null>(null);
  const [selecionadas, setSelecionadas] = useState<string[]>([]);
  const cidades = useMemo(
    () =>
      uf
        ? cidadesFiltradas.filter((cidade) => cidade.uf === uf)
        : cidadesFiltradas,
    [cidadesFiltradas, uf],
  );
  const paresUF=useMemo(()=>comparativo && visao==="uf"?filtrarParesComparativos(analiseUFs(vendas),ufsAnteriores,i=>i.uf,i=>correspondePesquisaComparativa(busca,i.uf)):{atual:[],anterior:[]},[comparativo,visao,vendas,ufsAnteriores,busca]);
  const paresCidade=useMemo(()=>comparativo && visao==="cidade"?filtrarParesComparativos(analiseGeografica(vendas).filter(i=>!uf||i.uf===uf),cidadesAnteriores.filter(i=>!uf||i.uf===uf),i=>JSON.stringify([i.cidade,i.uf]),i=>correspondePesquisaComparativa(busca,i.cidade,i.uf)):{atual:[],anterior:[]},[comparativo,visao,vendas,cidadesAnteriores,uf,busca]);
  const abrirCidade = (cidade: string, estado: string) => {
    onBuscaChange("");
    setSelecionadas([JSON.stringify([cidade.trim(),estado.trim()])]);
    setComparativo(false);
    setVisao("analitico");
  };
  const seletorVisao = (
      <ReportViewSelector<"uf" | "cidade" | "mix">
        view={visao === "analitico" ? "cidade" : visao}
        pronto={visaoPronta}
      ariaLabel="Dimensão geográfica"
        options={[
          { value: "uf", label: "Estados", icon: Map },
          { value: "cidade", label: "Cidades", icon: LayoutList },
          { value: "mix", label: "Vendedores por UF", icon: LayoutList },
        ]}
        onViewChange={(proximaVisao) => {
          if (proximaVisao === visao) return;
          setComparativo(false);
          setUf(null);
          setSelecionadas([]);
          onBuscaChange("");
          escolherVisao(proximaVisao);
        }}
      />
  );

  const recorte = visao === "uf" ? ufsFiltradas.map(i=>({nome:i.uf, faturamento:i.faturamento})) : cidades.map(i=>({nome:i.cidade+" / "+i.uf, faturamento:i.faturamento}));
  const lider = recorte.reduce<typeof recorte[number] | undefined>((maior,i)=>i.faturamento > 0 && (!maior || i.faturamento > maior.faturamento) ? i : maior, undefined);
  const barraVisao = (
    <ReportBarraVisao controlesDireita={visao === "uf" ? <ComparativoToggle ativo={comparativo} onChange={setComparativo}/> : visao === "cidade" || visao === "analitico" ? <ReportDetailSelector
      pronto={visaoPronta}
      ariaLabel="Detalhamento por cidade" view={comparativo ? "comparativo" : visao === "analitico" ? "analitico" : "sintetico"}
      onViewChange={nova => { setComparativo(nova === "comparativo"); setSelecionadas([]); if (nova === "comparativo") setVisao("cidade"); else escolherVisao(nova === "analitico" ? "analitico" : "cidade"); }}
    /> : null}>{seletorVisao}</ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      {barraVisao}
      {!comparativo && (visao === "uf" || visao === "cidade") && <ReportIndicators itens={[
        {rotulo:"Faturamento do recorte",valor:formatarMoeda(recorte.reduce((soma,i)=>soma+i.faturamento,0)),definicao:"Soma das linhas da dimensão geográfica, após pesquisa e filtros da visão."},
        {rotulo:visao === "uf" ? "Estados com vendas" : "Cidades com vendas",valor:formatarNumero(recorte.filter(i=>i.faturamento>0).length,0),definicao:"Localidades com faturamento positivo no recorte."},
        {rotulo:visao === "uf" ? "Estado líder" : "Cidade líder",valor:lider?.nome ?? "—",tipo:"texto",detalhe:lider ? formatarMoeda(lider.faturamento) : undefined,definicao:"Localidade com maior faturamento positivo no recorte."},
      ]}/>}

      <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao === "uf" ? "UF" : visao === "mix" ? "UF ou vendedor" : visao === "analitico" ? "NF, cliente, cidade ou UF" : "Cidade ou UF"} temFiltrosAtivos={Boolean(busca.trim()) || Boolean(uf)} onLimpar={() => { onBuscaChange(""); setUf(null); setSelecionadas([]); }}/>
      {visao === "mix" && <VisaoComposicaoVendas vendas={vendas} visao="geografico" busca={busca} />}
      {(visao === "cidade" || visao === "analitico") && uf && <Button size="sm" variant="secondary" aria-label="Remover filtro de estado" onClick={() => {setUf(null);setSelecionadas([]);}}>{uf} ×</Button>}
      {comparativo && (visao === "uf" || visao === "cidade") && <VisaoComparativoDimensao
          key={visao}
          dimensaoId={visao === "uf" ? "uf" : "cidade"}
          rotuloDimensao={visao === "uf" ? "UF" : "Cidade"}
          itensAtuais={visao === "uf" ? paresUF.atual.map(item=>dimensaoComercial({...item,nome:item.uf,chave:item.uf})) : paresCidade.atual.map(item=>dimensaoComercial({...item,nome:item.cidade+" / "+item.uf,chave:JSON.stringify([item.cidade,item.uf])}))}
          itensAnteriores={visao === "uf" ? paresUF.anterior.map(item=>dimensaoComercial({...item,nome:item.uf,chave:item.uf})) : paresCidade.anterior.map(item=>dimensaoComercial({...item,nome:item.cidade+" / "+item.uf,chave:JSON.stringify([item.cidade,item.uf])}))}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={rotuloPeriodoAnterior}
          metricas={["pedidos","ticket","lucro","margem"]}
        />}

      {visao === "analitico" ? (
        <VisaoAnaliticaNotas
          notas={uf ? notasAgrupadas.filter(nota=>nota.uf===uf) : notasAgrupadas}
          busca={busca}
          dimensaoChave="cidade"
          dimensaoRotulo="Cidade"
          selecionados={selecionadas}
          onSelecionadosChange={setSelecionadas}
          nomeCsvBase="vendas-analitico-cidade"
          onVoltar={() => setVisao("cidade")}
        />
      ) : !comparativo && visao === "uf" ? (
        <ReportTable preencherAltura
          caption="Resumo por UF" preferenceId="geografico-uf" legacyPreferenceId="Resumo por UF"
              hiddenColumnIds={["frete","lucroBruto"]}
          data={ufsFiltradas}
          rowKey={(item) => item.uf}
          columns={[
            {
              id: "uf",
              header: <>UF</>,
              kind: "name",
              value: (item) => item.uf,
              cell: (item) => (
                <button
                  type="button"
                  onClick={() => {
                    onBuscaChange("");
                    setUf(item.uf);
                    setVisao("cidade");
                  }}
                  className="inline-flex items-center gap-1 text-left hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Badge variant="outline">{item.uf}</Badge>
                  <MousePointerClick className="size-3" />
                </button>
              ),
            },
            {
              id: "cidades",
              header: <>Cidades</>,
              kind: "number",
              value: (item) => item.cidades,
              cell: (item) => <>{item.cidades}</>,
            },
            {
              id: "pedidos",
              header: <>Pedidos</>,
              kind: "number",
              value: (item) => item.pedidos,
              cell: (item) => <>{item.pedidos}</>,
            },
            {
              id: "clientes",
              header: <>Clientes</>,
              kind: "number",
              value: (item) => item.clientes,
              cell: (item) => <>{item.clientes}</>,
            },
            {
              id: "ticketMedio",
              header: <>Ticket médio</>,
              kind: "currency",
              value: (item) => item.ticketMedio,
              cell: (item) => <>{formatarMoeda(item.ticketMedio)}</>,
            },
            {
              id: "frete",
              header: <>Frete</>,
              kind: "currency",
              value: (item) => item.frete,
              cell: (item) => <>{formatarMoeda(item.frete)}</>,
            },
            {
              id: "faturamento",
              header: <>Faturamento</>,
              kind: "currency",
              value: (item) => item.faturamento,
              cell: (item) => <>{formatarMoeda(item.faturamento)}</>,
            },
            {
              id: "lucroBruto",
              header: <>Lucro bruto</>,
              kind: "currency",
              value: (item) => item.lucroBruto,
              cell: (item) => <>{formatarMoeda(item.lucroBruto)}</>,
            },
            {
              id: "margemBruta",
              header: <>Margem</>,
              kind: "percent",
              value: (item) => item.margemBruta,
              cell: (item) => item.coberturaCusto > 0
                ? <>{formatarPercentual(item.margemBruta, 1)}</>
                : <>—</>,
            },
            {
              id: "percentual",
              header: <>Participação</>,
              kind: "percent",
              value: (item) => item.percentual,
              cell: (item) => (
                <DataBarPercent
                  valor={formatarPercentual(item.percentual, 1)}
                  percentual={item.percentual}
                />
              ),
            },
          ]}
        />
      ) : !comparativo && visao === "cidade" ? (
        <>
          <ReportTable preencherAltura
            caption="Resumo por cidade" preferenceId="geografico-cidade" legacyPreferenceId="Resumo por cidade"
            hiddenColumnIds={["frete","lucroBruto"]}
            data={cidades}
            rowKey={(cidade) => `${cidade.cidade}-${cidade.uf}`}
            columns={[
              {
                id: "cidade",
                header: <>Cidade</>,
                kind: "name",
                value: (cidade) => cidade.cidade,
                cell: (cidade) => (
                  <button
                    type="button"
                    onClick={() => abrirCidade(cidade.cidade,cidade.uf)}
                    className="inline-flex items-center gap-1 text-left hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    {cidade.cidade}
                    <MousePointerClick className="size-3" />
                  </button>
                ),
              },
              {
                id: "uf",
                header: <>UF</>,
                kind: "number",
                value: (cidade) => cidade.uf,
                cell: (cidade) => (
                  <>
                    <Badge variant="outline">{cidade.uf}</Badge>
                  </>
                ),
              },
              {
                id: "pedidos",
                header: <>Pedidos</>,
                kind: "number",
                value: (cidade) => cidade.pedidos,
                cell: (cidade) => <>{formatarNumero(cidade.pedidos, 0)}</>,
              },
              {
                id: "clientes",
                header: <>Clientes</>,
                kind: "number",
                value: (cidade) => cidade.clientes,
                cell: (cidade) => <>{formatarNumero(cidade.clientes, 0)}</>,
              },
              {
                id: "ticketMedio",
                header: <>Ticket médio</>,
                kind: "currency",
                value: (cidade) => cidade.ticketMedio,
                cell: (cidade) => <>{formatarMoeda(cidade.ticketMedio)}</>,
              },
              {
                id: "frete",
                header: <>Frete</>,
                kind: "currency",
                value: (cidade) => cidade.frete,
                cell: (cidade) => <>{formatarMoeda(cidade.frete)}</>,
              },
              {
                id: "faturamento",
                header: <>Faturamento</>,
                kind: "currency",
                value: (cidade) => cidade.faturamento,
                cell: (cidade) => <>{formatarMoeda(cidade.faturamento)}</>,
              },
              {
                id: "lucroBruto",
                header: <>Lucro bruto</>,
                kind: "currency",
                value: (cidade) => cidade.lucroBruto,
                cell: (cidade) => <>{formatarMoeda(cidade.lucroBruto)}</>,
              },
              {
                id: "margemBruta",
                header: <>Margem</>,
                kind: "percent",
                value: (cidade) => cidade.margemBruta,
                cell: (cidade) => cidade.coberturaCusto > 0
                  ? <>{formatarPercentual(cidade.margemBruta, 1)}</>
                  : <>—</>,
              },
              {
                id: "percentual",
                header: <>Participação</>,
                kind: "percent",
                value: (cidade) => cidade.percentual,
                cell: (cidade) => (
                  <DataBarPercent
                    valor={formatarPercentual(cidade.percentual, 1)}
                    percentual={cidade.percentual}
                  />
                ),
              },
            ]}
          />
        </>
      ) : null}
    </div>
    </ReportVisaoProvider>
  );
}
