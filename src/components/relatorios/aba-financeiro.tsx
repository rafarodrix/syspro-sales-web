import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";
import { ReportTable } from "./report-table";
import { useMemo } from "react";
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

export function AbaFinanceiro({ relatorioFinanceiro, vendas }: AbaFinanceiroProps) {
  const [visao,,setVisao] = useReportViewPreference<VisaoFinanceira>("dimensao",["pagamento","documento","mix"],"pagamento");
  const exibePagamentos = visao === "pagamento";
  const itens = useMemo(() => [...(exibePagamentos ? relatorioFinanceiro.formasPagamento : relatorioFinanceiro.modelosDocumento)].sort((a,b) => b.total-a.total), [exibePagamentos, relatorioFinanceiro]);

  const seletorVisao = (
    <ReportViewSelector
      view={visao}
      onViewChange={setVisao}
      options={[
        { value: "pagamento", label: "Pagamentos", icon: CreditCard },
        { value: "documento", label: "Documentos", icon: FileText },
        { value: "mix", label: "Composição", icon: CreditCard },
      ]}
    />
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      <ReportBarraVisao>
        {seletorVisao}
        </ReportBarraVisao>

      {visao !== "mix" && <ReportIndicators incluirPeriodo itens={[
        {rotulo: exibePagamentos ? "Forma predominante" : "Modelo predominante", valor: (itens[0]?.total ?? 0) > 0 ? itens[0].nome : "—", tipo: "texto", detalhe: (itens[0]?.total ?? 0) > 0 ? formatarPercentual(itens[0].percentual, 1) : undefined, definicao: "Categoria com maior faturamento na dimensão selecionada."},
        {rotulo: exibePagamentos ? "Formas utilizadas" : "Modelos utilizados", valor: formatarNumero(itens.filter(i => i.pedidos > 0).length, 0), definicao: "Categorias com documentos no período consultado."},
      ]}/>}
      {visao === "mix" ? (
        <VisaoComposicaoVendas vendas={vendas} visao="financeiro" />
      ) : (
        <TabelaFinanceira key={visao} dimensao={exibePagamentos ? "pagamento" : "documento"} itens={itens} rotulo={exibePagamentos ? "Forma de pagamento" : "Documento fiscal"} />
      )}
    </div>
    </ReportVisaoProvider>
  );
}
