import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import { DataFilterBar } from "@/components/data-filter-bar";
import { prepararPesquisa } from "@/lib/global-search";
import { ComparativoToggle } from "./comparativo-toggle";
import { VisaoComparativoDimensao, dimensaoComercial } from "./visao-comparativo-dimensao";
import { filtrarParesComparativos } from "@/lib/comparativo-dimensao";
import { analiseFinanceira } from "@/lib/vendas";
import { CreditCard, FileText } from "lucide-react";
import { VisaoComposicaoVendas } from "./visao-composicao-vendas";
import type { VendaProduto } from "@/lib/syspro-api";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import { DataBarPercent } from "./data-bar-percent";
import { ReportViewSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import type { ItemFinanceiroAnalise } from "@/lib/vendas";

type VisaoFinanceira = "pagamento" | "documento" | "mix";

interface AbaFinanceiroProps {
  vendas: VendaProduto[];
  vendasAnteriores: VendaProduto[];
  comparacaoDisponivel: boolean;
  rotuloPeriodoAnterior?: string;
  busca: string;
  onBuscaChange: (valor: string) => void;
  relatorioFinanceiro: {
    formasPagamento: ItemFinanceiroAnalise[];
    modelosDocumento: ItemFinanceiroAnalise[];
  };
}

function TabelaFinanceira({
  itens,
  rotulo,
  dimensao,
}: {
  itens: ItemFinanceiroAnalise[];
  rotulo: string;
  dimensao: "pagamento" | "documento";
}) {
  return (
    <ReportTable preencherAltura
      caption={rotulo}
      preferenceId={`financeiro-${dimensao}`}
      legacyPreferenceId={dimensao === "pagamento" ? "Forma de pagamento" : "Documento fiscal"}
              hiddenColumnIds={["taxaDesconto"]}
      data={itens}
      rowKey={(item) => item.nome}
      columns={[
        {
          id: "nome",
          header: <>{rotulo}</>,
          kind: "name",
          value: (item) => item.nome,
          cell: (item) => <>{item.nome}</>,
        },
        {
          id: "pedidos",
          header: <>Pedidos / NF</>,
          kind: "number",
          value: (item) => item.pedidos,
          cell: (item) => <>{formatarNumero(item.pedidos, 0)}</>,
        },
        {
          id: "ticketMedio",
          header: <>Ticket médio</>,
          kind: "currency",
          value: (item) => item.ticketMedio,
          cell: (item) => <>{formatarMoeda(item.ticketMedio)}</>,
        },
        {
          id: "desconto",
          header: <>Desconto</>,
          kind: "currency",
          value: (item) => item.descontoConcedido,
          cell: (item) => <>{formatarMoeda(item.descontoConcedido)}</>,
        },
        {
          id: "taxaDesconto",
          header: <>Taxa desconto</>,
          kind: "percent",
          value: (item) => item.taxaDesconto,
          cell: (item) => <>{formatarPercentual(item.taxaDesconto, 1)}</>,
        },
        {
          id: "total",
          header: <>Faturamento</>,
          kind: "currency",
          value: (item) => item.total,
          cell: (item) => <>{formatarMoeda(item.total)}</>,
        },
        {
          id: "lucroBruto",
          header: <>Lucro bruto</>,
          kind: "currency",
          value: (item) => item.coberturaCusto > 0 ? item.lucroBruto : null,
          cell: (item) => <>{item.coberturaCusto > 0 ? formatarMoeda(item.lucroBruto) : "—"}</>,
        },
        {
          id: "margemBruta",
          header: <>Margem</>,
          kind: "percent",
          value: (item) => item.coberturaCusto > 0 ? item.margemBruta : null,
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
            <>
              <DataBarPercent
                valor={formatarPercentual(item.percentual, 1)}
                percentual={item.percentual}
                tom="primario"
              />
            </>
          ),
        },
      ]}
    />
  );
}

export function AbaFinanceiro({ relatorioFinanceiro, vendas, vendasAnteriores, comparacaoDisponivel, rotuloPeriodoAnterior, busca, onBuscaChange }: AbaFinanceiroProps) {
  const [visao,,setVisao,visaoPronta] = useReportViewPreference<VisaoFinanceira>("dimensao",["pagamento","documento","mix"],"pagamento");
  const [comparativo, setComparativo] = useState(false);
  const exibePagamentos = visao === "pagamento";
  const base = exibePagamentos ? relatorioFinanceiro.formasPagamento : relatorioFinanceiro.modelosDocumento;
  const itens = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return base.filter(i=>corresponde([{valor:i.nome}])).sort((a,b)=>b.total-a.total);
  }, [base,busca]);
  const pares = useMemo(() => {
    if (!comparativo || !comparacaoDisponivel) return {atual:[],anterior:[]};
    const anterior = analiseFinanceira(vendasAnteriores);
    const corresponde = prepararPesquisa(busca);
    return filtrarParesComparativos(base,exibePagamentos ? anterior.formasPagamento : anterior.modelosDocumento,i=>i.nome.trim().toLocaleLowerCase("pt-BR"),i=>corresponde([{valor:i.nome}]));
  },[comparativo,comparacaoDisponivel,vendasAnteriores,base,exibePagamentos,busca]);
  const projetar = (i:ItemFinanceiroAnalise) => dimensaoComercial({...i,faturamento:i.total});

  const seletorVisao = (
    <ReportViewSelector
      pronto={visaoPronta}
      view={visao}
      onViewChange={nova => {setComparativo(false);onBuscaChange("");setVisao(nova);}}
      options={[
        { value: "pagamento", label: "Pagamentos", icon: CreditCard },
        { value: "documento", label: "Documentos", icon: FileText },
        { value: "mix", label: "Pagamento × documento", icon: CreditCard },
      ]}
    />
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      <ReportBarraVisao controlesDireita={visao !== "mix" ? <ComparativoToggle ativo={comparativo} onChange={setComparativo}/> : null}>
        {seletorVisao}
        </ReportBarraVisao>

      {visao !== "mix" && !comparativo && <ReportIndicators itens={[
        {rotulo: "Faturamento do recorte", valor:formatarMoeda(itens.reduce((s,i)=>s+i.total,0)), definicao:"Faturamento das categorias após pesquisa."},
        {rotulo: exibePagamentos ? "Forma predominante" : "Modelo predominante", valor: (itens[0]?.total ?? 0) > 0 ? itens[0].nome : "—", tipo: "texto", detalhe: (itens[0]?.total ?? 0) > 0 ? formatarPercentual(itens[0].percentual, 1) : undefined, definicao: "Categoria com maior faturamento na dimensão selecionada."},
        {rotulo: exibePagamentos ? "Formas utilizadas" : "Modelos utilizados", valor: formatarNumero(itens.filter(i => i.pedidos > 0).length, 0), definicao: "Categorias com documentos no recorte filtrado."},
      ]}/>}
      <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao === "mix" ? "Pagamento ou documento fiscal" : exibePagamentos ? "Forma de pagamento" : "Modelo fiscal"} temFiltrosAtivos={Boolean(busca.trim())} onLimpar={()=>onBuscaChange("")}/>
      {visao === "mix" ? (
        <VisaoComposicaoVendas vendas={vendas} visao="financeiro" busca={busca} />
      ) : comparativo ? (
        <VisaoComparativoDimensao key={visao} dimensaoId={visao} rotuloDimensao={exibePagamentos?"Forma de pagamento":"Documento fiscal"} itensAtuais={pares.atual.map(projetar)} itensAnteriores={pares.anterior.map(projetar)} comparacaoDisponivel={comparacaoDisponivel} rotuloPeriodoAnterior={rotuloPeriodoAnterior} metricas={["pedidos","ticket","lucro","margem"]}/>
      ) : (
        <TabelaFinanceira key={visao} dimensao={exibePagamentos ? "pagamento" : "documento"} itens={itens} rotulo={exibePagamentos ? "Forma de pagamento" : "Documento fiscal"} />
      )}
    </div>
    </ReportVisaoProvider>
  );
}
