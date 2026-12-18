import { ReportTable } from "./report-table";
import { ReportIndicators } from "./report-indicators";
import { useMemo, useState } from "react";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import { prepararPesquisa } from "@/lib/global-search";
import type { ItemProdutoPorDimensao } from "@/lib/vendas";
import type { ContextoExportacao } from "./exportar-visao";
import { ExportarVisao } from "./exportar-visao";
import { useReportContext } from "./report-context";

interface VisaoProdutosPorDimensaoProps {
  itens: ItemProdutoPorDimensao[];
  dimensaoRotulo: string;
  dimensaoPlural: string;
  preferenceId: string;
  contextoExportacao?: ContextoExportacao;
  busca?: string;
}

export function VisaoProdutosPorDimensao({ itens, dimensaoRotulo, dimensaoPlural, preferenceId, contextoExportacao, busca = "" }: VisaoProdutosPorDimensaoProps) {
  const report = useReportContext();
  const [dimensaoSelecionada, setDimensaoSelecionada] = useState("");
  const dimensoes = useMemo(() => [...new Set(itens.map(item => item.dimensao))].sort(new Intl.Collator("pt-BR").compare), [itens]);
  const dados = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return itens.filter(item => (!dimensaoSelecionada || item.dimensao === dimensaoSelecionada) &&
      corresponde([item.dimensao, item.codigoReferencia, item.produto, item.departamento, item.un].map(valor => ({ valor }))));
  }, [itens, dimensaoSelecionada, busca]);
  return (
    <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
      <ReportIndicators itens={[
        {rotulo:"Faturamento do recorte",valor:formatarMoeda(dados.reduce((soma,i)=>soma+i.faturamento,0)),definicao:"Soma do faturamento das linhas de produto que correspondem aos filtros."},
        {rotulo:"Combinações de produtos",valor:formatarNumero(dados.length,0),definicao:"Identidades de produto por dimensão, após os filtros."},
        {rotulo:dimensaoPlural,valor:formatarNumero(new Set(dados.map(i=>i.dimensao)).size,0),definicao:"Dimensões distintas presentes no recorte."},
      ]}/>
      <select value={dimensaoSelecionada} onChange={event => setDimensaoSelecionada(event.target.value)}
        className="min-h-11 w-full max-w-full rounded-lg border bg-background px-2 text-xs sm:min-h-9 sm:w-auto"
        aria-label={`Filtrar por ${dimensaoRotulo}`}>
        <option value="">Todos os {dimensaoPlural}</option>
        {dimensoes.map(dimensao => <option key={dimensao} value={dimensao}>{dimensao}</option>)}
      </select>
      {!report && contextoExportacao && <ExportarVisao titulo={`${dimensaoPlural} - Produtos`} contexto={contextoExportacao}
        colunas={[dimensaoRotulo, "Código", "Produto", "Departamento", "Notas", "Quantidade", "Unidade", "Desconto", "Faturamento", "Custo reposição", "Lucro bruto", "Margem", "Cobertura custo"]}
        linhas={dados.map(i => [i.dimensao,i.codigoReferencia,i.produto,i.departamento,i.pedidos,formatarNumero(i.quantidade,2),i.un,formatarMoeda(i.descontos),formatarMoeda(i.faturamento),i.coberturaCusto>0?formatarMoeda(i.custoReposicao):"—",i.coberturaCusto>0?formatarMoeda(i.lucroBruto):"—",i.coberturaCusto>0?formatarPercentual(i.margemBruta,1):"—",formatarPercentual(i.coberturaCusto,1)])}/>}
      <ReportTable preencherAltura caption={`Produtos por ${dimensaoRotulo.toLowerCase()}`} preferenceId={preferenceId}
        data={dados} label="produtos" controlesTabela listaDisponivel
        rowKey={i => JSON.stringify([i.dimensao,i.produtoId,i.codigoReferencia,i.produto,i.un])}
        hiddenColumnIds={["departamento","pedidos","desconto","custoReposicao","cobertura"]}
        columns={[
          {id:"dimensao",header:dimensaoRotulo,kind:"name",value:i=>i.dimensao,cell:i=>i.dimensao},
          {id:"codigo",header:"Código",kind:"name",value:i=>i.codigoReferencia,cell:i=>i.codigoReferencia || "—"},
          {id:"produto",header:"Produto",kind:"name",value:i=>i.produto,cell:i=>i.produto},
          {id:"departamento",header:"Departamento",kind:"name",value:i=>i.departamento,cell:i=>i.departamento},
          {id:"pedidos",header:"Pedidos / NF",kind:"number",value:i=>i.pedidos,cell:i=>formatarNumero(i.pedidos,0)},
          {id:"quantidade",header:"Quantidade",kind:"number",value:i=>i.quantidade,cell:i=>formatarNumero(i.quantidade,2)},
          {id:"unidade",header:"Unidade",kind:"name",value:i=>i.un,cell:i=>i.un},
          {id:"desconto",header:"Desconto",kind:"currency",value:i=>i.descontos,cell:i=>formatarMoeda(i.descontos)},
          {id:"faturamento",header:"Faturamento",kind:"currency",value:i=>i.faturamento,cell:i=>formatarMoeda(i.faturamento)},
          {id:"custoReposicao",header:"Custo reposição",kind:"currency",value:i=>i.coberturaCusto>0?i.custoReposicao:null,cell:i=>i.coberturaCusto>0?formatarMoeda(i.custoReposicao):"—"},
          {id:"lucro",header:"Lucro bruto",kind:"currency",value:i=>i.coberturaCusto>0?i.lucroBruto:null,cell:i=>i.coberturaCusto>0?formatarMoeda(i.lucroBruto):"—"},
          {id:"margem",header:"Margem",kind:"percent",value:i=>i.coberturaCusto>0?i.margemBruta:null,cell:i=>i.coberturaCusto>0?formatarPercentual(i.margemBruta,1):"—"},
          {id:"cobertura",header:"Cobertura custo",kind:"percent",value:i=>i.coberturaCusto,cell:i=>formatarPercentual(i.coberturaCusto,1)}
        ]}/>
    </div>
  );
}
