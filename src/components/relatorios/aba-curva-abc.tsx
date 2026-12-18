"use client";

import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";

import { prepararPesquisa } from "@/lib/global-search";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";



import { useMemo, useState } from "react";
import { VisaoAbcXyz } from "./visao-abc-xyz";
import { useReportContext } from "./report-context";
import { calcularCurvaABC } from "@/lib/vendas";
import { Factory, Package, Grid3X3 } from "lucide-react";

import { ReportTable } from "./report-table";
import { ClasseBadge } from "./ui/classe-badge";

import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import type {
  ConcentracaoTop,
  mudancaMixTopProdutos,
  classeAPerdendoParticipacao,
  analiseContribuicaoVariacao,
  ItemCurvaABC,
  MetricaCurvaABC,
  RelatorioCurvaABC,
} from "@/lib/vendas";
import type { VendaComEmpresa, VendaProduto } from "@/lib/syspro-api";
import { curvaAbcPorFornecedor } from "@/lib/analise-fornecedores";
import { DataBarPercent } from "./data-bar-percent";
import { ReportDiagnostics, type DiagnosticoMetrica } from "./report-diagnostics";
import { DataFilterBar } from "@/components/data-filter-bar";
import { FiltroRelatorio } from "./filtro-relatorio";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { ReportViewSelector, ReportDetailSelector } from "./report-view-toggle";

interface AbaCurvaABCProps {
  empresaId: string;
  vendasAnteriores?: VendaProduto[];
  relatorioABC: RelatorioCurvaABC;
  itensFiltrados: ItemCurvaABC[];
  busca: string;
  classe: "todas" | "A" | "B" | "C";
  onBuscaChange: (valor: string) => void;
  onClasseChange: (valor: "todas" | "A" | "B" | "C") => void;
  concentracaoTop10: ConcentracaoTop | null;
  concentracaoTop20: ConcentracaoTop | null;
  comparacaoDisponivel: boolean;
  mudancaMix: ReturnType<typeof mudancaMixTopProdutos> | null;
  classeAEmQueda: ReturnType<typeof classeAPerdendoParticipacao>;
  contribuicao: ReturnType<typeof analiseContribuicaoVariacao> | null;
  metrica: MetricaCurvaABC;
  onMetricaChange: (metrica: MetricaCurvaABC) => void;
  /** Necessário para classificar a curva por fornecedor. */
  vendas?: (VendaProduto | VendaComEmpresa)[];
}

const ROTULOS_METRICA: Record<MetricaCurvaABC, string> = {
  faturamento: "Faturamento",
  lucro: "Lucro bruto",
  quantidade: "Quantidade",
  custo: "Custo de reposição",
};

export function AbaCurvaABC({
  empresaId,
  vendasAnteriores = [],
  relatorioABC,
  itensFiltrados,
  busca,
  classe,
  onBuscaChange,
  onClasseChange,
  concentracaoTop10,
  concentracaoTop20,
  comparacaoDisponivel,
  mudancaMix,
  classeAEmQueda,
  contribuicao,
  metrica,
  onMetricaChange,
  vendas = [],
}: AbaCurvaABCProps) {
  const [comparacaoSolicitada,setComparativo] = useState(false);
  const [detalhamento,,setDetalhamento,detalhamentoPronto] = useReportViewPreference("detalhamento",["analitico","sintetico"] as const,"analitico");
  const sintetico = detalhamento === "sintetico";
  const [visao,,setVisao,visaoPronta] = useReportViewPreference("dimensao",["produto","fornecedor","xyz"] as const,"produto");
  const comparativo = comparacaoSolicitada && visao !== "xyz";

  const contexto = useReportContext();
  const curvaFornecedor = useMemo(() => curvaAbcPorFornecedor(visao === "fornecedor" ? vendas : [], metrica), [visao, vendas, metrica]);
  const fornecedoresFiltrados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return curvaFornecedor.itens.filter(item => (classe === "todas" || item.classe === classe) && corresponde([{valor:item.fornecedor}]));
  }, [curvaFornecedor.itens, busca, classe]);

  const anteriorABC = useMemo(()=>visao === "produto" && comparacaoDisponivel && comparativo ? calcularCurvaABC(vendasAnteriores,metrica) : null,[visao,comparacaoDisponivel,comparativo,vendasAnteriores,metrica]);
  const anteriorFornecedor = useMemo(()=>visao === "fornecedor" && comparacaoDisponivel && comparativo ? curvaAbcPorFornecedor(vendasAnteriores,metrica) : null,[visao,comparacaoDisponivel,comparativo,vendasAnteriores,metrica]);
  type LinhaClasse = { chave:string; nome:string; classe:string; valor:number; participacao:number };
  const projetarProduto = (i:ItemCurvaABC):LinhaClasse => ({chave:i.chave ?? JSON.stringify([i.empresaId,i.id,i.un]),nome:[i.produto,i.codigoReferencia,i.empresaNome].filter(Boolean).join(" · "),classe:i.classe,valor:i.valorClassificacao,participacao:i.percentual});
  const projetarFornecedor = (i:typeof curvaFornecedor.itens[number]):LinhaClasse => ({chave:i.chave,nome:[i.fornecedor,i.empresaNome].filter(Boolean).join(" · "),classe:i.classe,valor:i.valorClassificacao,participacao:i.percentual});
  const atual = visao==="produto"?relatorioABC.itens.map(projetarProduto):curvaFornecedor.itens.map(projetarFornecedor);
  const anterior = visao==="produto"?(anteriorABC?.itens??[]).map(projetarProduto):(anteriorFornecedor?.itens??[]).map(projetarFornecedor);
  const pares = comparativo && comparacaoDisponivel ? filtrarParesComparativos(atual,anterior,i=>i.chave,i=>(classe==="todas"||i.classe===classe)&&correspondePesquisaComparativa(busca,i.nome)) : {atual:[],anterior:[]};
  const mapaAtual=new Map(pares.atual.map(i=>[i.chave,i]));
  const mapaAnterior=new Map(pares.anterior.map(i=>[i.chave,i]));
  const linhasComparativas = [...new Set([...mapaAtual.keys(),...mapaAnterior.keys()])].map(chave=>{
    const a=mapaAtual.get(chave),b=mapaAnterior.get(chave);
    return {chave,nome:a?.nome??b?.nome??"",atual:a?.classe??null,anterior:b?.classe??null,valorAtual:a?.valor??0,valorAnterior:b?.valor??0,deltaParticipacao:(a?.participacao??0)-(b?.participacao??0),movimento:!b?"Só no atual":!a?"Só no anterior":a.classe===b.classe?"Manteve":a.classe<b.classe?"Subiu":"Caiu"};
  });
  const produto = visao === "produto";
  const linhasSinteticas = (["A", "B", "C"] as const).map(classeABC => {
    const base = produto ? itensFiltrados : fornecedoresFiltrados;
    const membros = base.filter(item => item.classe === classeABC);
    return { classe: classeABC, quantidade: membros.length, valor: membros.reduce((soma, item) => soma + item.valorClassificacao, 0), participacao: membros.reduce((soma, item) => soma + item.percentual, 0), percentualItens: atual.length ? membros.length / atual.length * 100 : 0 };
  }).filter(linha => classe === "todas" || linha.classe === classe);
  const top10 = produto ? concentracaoTop10 : curvaFornecedor.concentracaoTop10;
  const top20 = produto ? concentracaoTop20 : curvaFornecedor.concentracaoTop20;
  const metricas: DiagnosticoMetrica[] = [
    { label: produto ? "Dependência do portfólio" : "Dependência de fornecedores",
      value: top20 ? formatarPercentual(top20.percentualTop, 1) : "—",
      detail: `Top 20 · ${ROTULOS_METRICA[metrica]} · período completo, antes dos filtros` },
  ];
  if (produto && comparacaoDisponivel) {
    if (mudancaMix) metricas.push({ label: "Renovação do Top 10", value: formatarPercentual(mudancaMix.renovacaoPercentual, 1), detail: `${mudancaMix.itensNovosNoTop} novos entre os ${mudancaMix.itensAtuais} atuais` });
    metricas.push({ label: "Classe A perdendo participação", value: formatarNumero(classeAEmQueda.length, 0), detail: classeAEmQueda[0] ? `${classeAEmQueda[0].produto}: ${formatarNumero(classeAEmQueda[0].diferencaPp, 1)} p.p.` : "Nenhuma perda comparável", attention: classeAEmQueda.length > 0 });
  }

  return (
    <ReportVisaoProvider>
      <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
        <ReportBarraVisao controlesDireita={visao !== "xyz" ? <ReportDetailSelector pronto={visaoPronta && detalhamentoPronto} view={comparativo ? "comparativo" : detalhamento} onViewChange={valor => { setComparativo(valor === "comparativo"); if (valor !== "comparativo") setDetalhamento(valor); }} ariaLabel="Detalhamento da curva ABC"/> : null}>
          <ReportViewSelector
            pronto={visaoPronta}
            view={visao}
            options={[
              { value: "produto", label: "Itens", icon: Package },
              { value: "fornecedor", label: "Fornecedores", icon: Factory },
              { value: "xyz", label: "ABC/XYZ", icon: Grid3X3 },
            ]}
            onViewChange={(proxima) => { if (proxima !== visao) { setComparativo(false); onBuscaChange(""); onClasseChange("todas"); setVisao(proxima as "produto" | "fornecedor" | "xyz"); } }}
            ariaLabel="Curva ABC por"
          />
        </ReportBarraVisao>
        {visao !== "xyz" && (!comparativo || comparacaoDisponivel) && <ReportIndicators itens={comparativo ? [
          {rotulo:"Subiram de classe", valor:formatarNumero(linhasComparativas.filter(i=>i.movimento==="Subiu").length,0), definicao:"Identidades que subiram de classe entre os períodos, no recorte filtrado."},
          {rotulo:"Caíram de classe", valor:formatarNumero(linhasComparativas.filter(i=>i.movimento==="Caiu").length,0), definicao:"Identidades que caíram de classe entre os períodos, no recorte filtrado."},
          {rotulo:"Só no atual", valor:formatarNumero(linhasComparativas.filter(i=>i.movimento==="Só no atual").length,0), definicao:"Identidades classificadas somente no período atual, no recorte filtrado."},
        ] : [
          {rotulo:produto ? "Produtos classificados" : "Fornecedores classificados", valor:formatarNumero(atual.length,0), definicao:"Identidades classificadas no período completo, antes da busca e filtros de classe."},
          {rotulo:"Classe A", valor:formatarNumero(atual.filter(i=>i.classe==="A").length,0), detalhe:atual.length ? formatarPercentual(atual.filter(i=>i.classe==="A").reduce((soma,i)=>soma+i.participacao,0),1) + " do universo" : undefined, definicao:"Quantidade de identidades da classe A e sua participação na métrica escolhida: " + ROTULOS_METRICA[metrica] + "."},
          {rotulo:"Concentração Top 10", valor:top10 && atual.length ? formatarPercentual(top10.percentualTop,1) : "—", definicao:"Participação dos dez maiores na métrica escolhida, no período completo."},
        ]}/>}
        <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao === "fornecedor" ? "Fornecedor" : "Produto, código ou departamento"} temFiltrosAtivos={Boolean(busca.trim()) || classe !== "todas"} onLimpar={() => { onBuscaChange(""); onClasseChange("todas"); }}>
          <FiltroRelatorio rotulo="Classe ABC" valor={classe} onChange={valor => onClasseChange(valor as "todas" | "A" | "B" | "C")} opcoes={["todas", "A", "B", "C"].map(valor => ({valor, rotulo: valor === "todas" ? "Todas as classes" : `Classe ${valor}`}))} />
          {visao !== "xyz" && <FiltroRelatorio
            rotulo="Classificar curva por"
            valor={metrica}
            onChange={(valor) => onMetricaChange(valor as MetricaCurvaABC)}
            opcoes={(Object.entries(ROTULOS_METRICA) as [MetricaCurvaABC, string][]).map(
              ([valor, rotulo]) => ({ valor, rotulo }),
            )}
          />}
        </DataFilterBar>

        {visao === "xyz" ? (contexto ? <VisaoAbcXyz empresaId={empresaId} periodo={contexto.contexto.periodo} busca={busca} classe={classe} onClasseChange={onClasseChange}/> : <p>Período indisponível.</p>) : comparativo ? (comparacaoDisponivel ? <ReportTable preencherAltura caption="Evolução das classes ABC" preferenceId={`abc-comparativo-${visao}-${metrica}`} data={linhasComparativas} rowKey={i=>i.chave} exportObservacoes={`Classificação por ${ROTULOS_METRICA[metrica]} em cada período completo, antes dos filtros. Filtro de classe e pesquisa considera qualquer dos períodos, preservando ambos os lados.`} columns={[
{id:"nome",header:produto?"Produto":"Fornecedor",kind:"name",value:i=>i.nome,cell:i=>i.nome},
{id:"anterior",header:"Classe anterior",value:i=>i.anterior,cell:i=>i.anterior??"—"},
{id:"atual",header:"Classe atual",value:i=>i.atual,cell:i=>i.atual??"—"},
{id:"movimento",header:"Evolução",value:i=>i.movimento,cell:i=>i.movimento},
{id:"valorAnterior",header:"Valor anterior",kind:metrica==="quantidade"?"number":"currency",value:i=>i.valorAnterior,cell:i=>metrica==="quantidade"?formatarNumero(i.valorAnterior,2):formatarMoeda(i.valorAnterior)},
{id:"valorAtual",header:"Valor atual",kind:metrica==="quantidade"?"number":"currency",value:i=>i.valorAtual,cell:i=>metrica==="quantidade"?formatarNumero(i.valorAtual,2):formatarMoeda(i.valorAtual)},
{id:"participacao",header:"Δ participação (p.p.)",kind:"number",value:i=>i.deltaParticipacao,cell:i=>formatarNumero(i.deltaParticipacao,1)}
]}/> : <p role="status">Consulte um período comparativo para visualizar a evolução das classes.</p>) : sintetico ? (
          <ReportTable preencherAltura caption={`Curva ABC sintética · ${ROTULOS_METRICA[metrica]}`} preferenceId={`abc-sintetico-${visao}-${metrica}`} data={linhasSinteticas} rowKey={linha=>linha.classe} label="classes" exportObservacoes="Classes e participações calculadas sobre o período completo; os filtros selecionam registros sem reclassificá-los." columns={[
            {id:"classe",header:"Classe",value:linha=>linha.classe,cell:linha=><ClasseBadge classe={linha.classe}/>},
            {id:"quantidade",header:produto?"Itens":"Fornecedores",kind:"number",value:linha=>linha.quantidade,cell:linha=>formatarNumero(linha.quantidade,0)},
            {id:"percentualItens",header:"% do universo",kind:"percent",value:linha=>linha.percentualItens,cell:linha=>formatarPercentual(linha.percentualItens,2)},
            {id:"valor",header:ROTULOS_METRICA[metrica],kind:metrica==="quantidade"?"number":"currency",value:linha=>linha.valor,cell:linha=>metrica==="quantidade"?formatarNumero(linha.valor,2):formatarMoeda(linha.valor)},
            {id:"participacao",header:"Participação no universo",kind:"percent",value:linha=>linha.participacao,cell:linha=>formatarPercentual(linha.participacao,2)},
          ]}/>
        ) : visao === "produto" ? (
          <>
            <ReportTable
              preencherAltura
              caption="Curva ABC de produtos" preferenceId="abc-produtos" legacyPreferenceId="Curva ABC de produtos"
              hiddenColumnIds={["precoMedio"]}
              data={itensFiltrados}
              rowKey={(item) => item.chave ?? `${item.id}-${item.produto}-${item.un}`}
              columns={[
                { id: "empresa", header: "Empresa", kind: "name", value: item => item.empresaNome ?? "", cell: item => item.empresaNome ?? "—" },
                {
                  id: "classe",
                  header: <>Classe</>,
                  kind: "number",
                  value: (item) => item.classe,
                  cell: (item) => (
                    <>
                      <ClasseBadge classe={item.classe} />
                    </>
                  ),
                },
                {
                  id: "codigoReferencia",
                  header: <>Código</>,
                  kind: "number",
                  value: (item) => item.codigoReferencia,
                  cell: (item) => <>{item.codigoReferencia || "—"}</>,
                },
                {
                  id: "produto",
                  header: <>Produto</>,
                  kind: "name",
                  value: (item) => item.produto,
                  cell: (item) => <>{item.produto}</>,
                },
                {
                  id: "departamento",
                  header: <>Departamento</>,
                  kind: "name",
                  value: (item) => item.departamento,
                  cell: (item) => <>{item.departamento}</>,
                },
                {
                  id: "quantidade",
                  header: <>Qtd Vendida</>,
                  kind: "number",
                  value: (item) => item.quantidade,
                  exportValue: (item) => formatarNumero(item.quantidade, 2),
                  cell: (item) => (
                    <>
                      {formatarNumero(item.quantidade, 2)}
                    </>
                  ),
                },
                {
                  id: "unidade",
                  header: "Unidade",
                  value: (item) => item.un,
                  cell: (item) => item.un || "—",
                },
                {
                  id: "precoMedio",
                  header: <>Preço Médio</>,
                  kind: "currency",
                  value: (item) => item.precoMedio,
                  cell: (item) => <>{formatarMoeda(item.precoMedio)}</>,
                },
                {
                  id: "total",
                  header: <>Total Faturado</>,
                  kind: "currency",
                  value: (item) => item.total,
                  cell: (item) => <>{formatarMoeda(item.total)}</>,
                },
                {
                  id: "percentual",
                  header: <>% {ROTULOS_METRICA[metrica]}</>,
                  kind: "percent",
                  value: (item) => item.percentual,
                  cell: (item) => (
                    <>
                      <DataBarPercent
                        valor={formatarPercentual(item.percentual, 2)}
                        percentual={item.percentual}
                        classe={item.classe}
                      />
                    </>
                  ),
                },
                {
                  id: "percentualAcumulado",
                  header: <>% Acumulado</>,
                  kind: "percent",
                  value: (item) => item.percentualAcumulado,
                  cell: (item) => <>{formatarPercentual(item.percentualAcumulado, 1)}</>,
                },
              ]}
            />

          </>
        ) : (
          <>
            <ReportTable
              preencherAltura
              caption="Curva ABC de fornecedores" preferenceId="abc-fornecedores" legacyPreferenceId="Curva ABC de fornecedores"
              data={fornecedoresFiltrados}
              rowKey={(item) => item.chave}
              stickyFirst
              exportObservacoes={`Classificação por ${ROTULOS_METRICA[metrica].toLowerCase()}: classe A até 80% do acumulado, B até 95% e C o restante.`}
              columns={[
                {
                  id: "classe",
                  header: <>Classe</>,
                  kind: "number",
                  value: (item) => item.classe,
                  cell: (item) => <ClasseBadge classe={item.classe} />,
                },
                {
                  id: "fornecedor",
                  header: <>Fornecedor</>,
                  kind: "name",
                  value: (item) => [item.fornecedor,item.empresaNome].filter(Boolean).join(" · "),
                  cell: (item) => <span className="block max-w-[24rem] truncate">{item.fornecedor} · {item.empresaNome}</span>,
                },
                {
                  id: "skus",
                  header: <>SKUs</>,
                  kind: "number",
                  value: (item) => item.skus,
                  cell: (item) => <>{formatarNumero(item.skus, 0)}</>,
                },
                {
                  id: "quantidade",
                  header: <>Qtd Vendida</>,
                  kind: "number",
                  value: (item) => item.quantidade,
                  cell: (item) => <>{formatarNumero(item.quantidade, 2)}</>,
                },
                {
                  id: "faturamento",
                  header: <>Faturamento</>,
                  kind: "currency",
                  value: (item) => item.faturamento,
                  cell: (item) => <>{formatarMoeda(item.faturamento)}</>,
                },
                {
                  id: "percentual",
                  header: <>% {ROTULOS_METRICA[metrica]}</>,
                  kind: "percent",
                  value: (item) => item.percentual,
                  cell: (item) => (
                    <DataBarPercent
                      valor={formatarPercentual(item.percentual, 2)}
                      percentual={item.percentual}
                      classe={item.classe}
                    />
                  ),
                },
                {
                  id: "percentualAcumulado",
                  header: <>% Acumulado</>,
                  kind: "percent",
                  value: (item) => item.percentualAcumulado,
                  cell: (item) => <>{formatarPercentual(item.percentualAcumulado, 1)}</>,
                },
              ]}
              renderDetalhe={(item) => (
                <div className="flex flex-wrap gap-4 px-3 py-2 text-[length:var(--texto-xs)] text-muted-foreground">
                  <span>
                    Faturamento:{" "}
                    <strong className="num text-foreground">{formatarMoeda(item.faturamento)}</strong>
                  </span>
                  <span>
                    Lucro bruto: <strong className="num text-foreground">{formatarMoeda(item.lucro)}</strong>
                  </span>
                  <span>
                    Custo de reposição:{" "}
                    <strong className="num text-foreground">{formatarMoeda(item.custo)}</strong>
                  </span>
                </div>
              )}
              detalheEm="dialog"
              detalhePrimeiraColuna
              tituloDetalhe={item => [item.fornecedor,item.empresaNome].filter(Boolean).join(" · ")}
              modoDetalhe="fechado"
            />

          </>
        )}
        {visao !== "xyz" && !comparativo && <ReportDiagnostics tema="Período completo · classificação selecionada" metricas={metricas} crescimento={produto ? contribuicao?.crescimento : undefined} queda={produto ? contribuicao?.queda : undefined} />}
      </div>
    </ReportVisaoProvider>
  );
}
