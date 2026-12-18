import { useReportViewPreference } from "./use-report-view-preference";
import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";
import { ComparativoToggle } from "./comparativo-toggle";
import { VisaoParticipantes } from "./visao-participantes";
import type { ContextoExportacao } from "./exportar-visao";
import { DataFilterBar } from "@/components/data-filter-bar";
import { Button } from "@/components/ui/button";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import { LayoutList, MousePointerClick } from "lucide-react";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import { prepararPesquisa } from "@/lib/global-search";
import { ReportIndicators } from "./report-indicators";
import { identidadeItem } from "@/lib/report-commercial-identity";
import { analiseDepartamentos, consolidarProdutosVenda } from "@/lib/vendas";
import type { ItemDepartamentoAnalise, ProdutoConsolidado } from "@/lib/vendas";
import type { ItemDimensaoFaturamento } from "@/lib/comparativo-dimensao";

function dimensaoComparavel(d: ItemDepartamentoAnalise): ItemDimensaoFaturamento {
  return { nome:d.nome, faturamento:d.faturamento, faturamentoComCusto:d.faturamentoComCusto, documentos:d.documentos, metricas:{ cobertura:d.coberturaCusto, pedidos:d.pedidos, ticket:d.pedidos > 0 ? d.ticketMedio : null, lucro:d.coberturaCusto > 0 ? d.lucroBruto : null, margem:d.coberturaCusto > 0 ? d.margemBruta : null } };
}
function produtoComparavel(p: ProdutoConsolidado): ItemDimensaoFaturamento & { busca:string } {
  return { chave:p.chave, nome:[p.produto || "Sem descrição", p.codigo || p.id, p.un, p.empresaNome].filter(Boolean).join(" · "), busca:[p.codigo,p.id,p.produto,p.departamento,p.empresaNome].filter(Boolean).join(" "), faturamento:p.faturamento, faturamentoComCusto:p.faturamentoComCusto, documentos:p.documentos, metricas:{ pedidos:p.documentos.length, ticket:p.documentos.length?p.faturamento/p.documentos.length:null, cobertura:p.coberturaCusto, quantidade:p.quantidade, lucro:p.coberturaCusto > 0 ? p.lucroBruto : null, margem:p.coberturaCusto > 0 ? p.margemBruta : null } };
}
import { DataBarPercent } from "./data-bar-percent";
import { ReportViewSelector, ReportDetailSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { VisaoComparativoDimensao } from "./visao-comparativo-dimensao";
import type { VendaProduto } from "@/lib/syspro-api";

export function AbaDepartamentos({
  vendas,
  vendasAnteriores = [],
  empresaId,
  contexto,
  deptosFiltrados,
  busca,
  onBuscaChange,
  deptosAnteriores = [],
  comparacaoDisponivel = false,
  rotuloPeriodoAnterior,
}: {
  vendas: VendaProduto[];
  vendasAnteriores?: VendaProduto[];
  empresaId: string;
  contexto: ContextoExportacao;
  busca: string;
  onBuscaChange: (valor: string) => void;
  deptosFiltrados: ItemDepartamentoAnalise[];
  deptosAnteriores?: ItemDepartamentoAnalise[];
  comparacaoDisponivel?: boolean;
  rotuloPeriodoAnterior?: string;
}) {
  const [visao,setVisao,escolherVisao,visaoPronta] = useReportViewPreference("dimensao",["departamentos","sintetico","analitico","marcas"] as const,"sintetico");
  const [comparativo, setComparativo] = useState(false);
  const [selecionado, setSelecionado] = useState<{tipo:"departamento"|"marca";nome:string} | null>(null);
  const [itemSelecionado,setItemSelecionado] = useState<string|null>(null);


  const marcasConsolidadas = useMemo(() => visao === "marcas" ? analiseDepartamentos(vendas, v => v.produto_marca?.trim() || "Sem marca informada") : [], [vendas,visao]);
  const marcas = useMemo(() => { const corresponde = prepararPesquisa(busca); return marcasConsolidadas.filter(m => corresponde([{valor:m.nome}])); }, [marcasConsolidadas,busca]);
  const vendasEscopo = useMemo(()=> selecionado ? vendas.filter(v=> (selecionado.tipo==="marca" ? (v.produto_marca?.trim() || "Sem marca informada") : (v.produto_departamento?.trim() || "Sem departamento"))===selecionado.nome) : vendas,[vendas,selecionado]);
  const itensConsolidados = useMemo(()=>visao==="sintetico" ? consolidarProdutosVenda(vendasEscopo).sort((a,b)=>b.faturamento-a.faturamento) : [],[vendasEscopo,visao]);
  const itensVisiveis = useMemo(()=> { const corresponde = prepararPesquisa(busca); return itensConsolidados.filter(p=>corresponde([{valor:p.codigo,tipo:"codigo"},{valor:p.produto},{valor:p.departamento},{valor:p.empresaNome},{valor:p.un}])); },[itensConsolidados,busca]);
  const vendasAnaliticas = useMemo(()=>itemSelecionado ? vendasEscopo.filter(v=>identidadeItem(v)===itemSelecionado) : vendasEscopo,[vendasEscopo,itemSelecionado]);
  const abrir = (nome:string,tipo:"departamento"|"marca"="departamento") => {
    setSelecionado({tipo,nome});
    setItemSelecionado(null);
    onBuscaChange("");
    setComparativo(false);
    setVisao("sintetico");
  };
  const comparavel = visao !== "analitico";
  const comparar = comparavel && comparativo;
  const dimensao = visao === "marcas" ? "Marca" : visao === "departamentos" ? "Departamento" : "Produto";
  const itensAnteriores = useMemo(() => {
    if (!comparar || !comparacaoDisponivel) return [];
    if (visao === "departamentos") return deptosAnteriores.map(dimensaoComparavel);
    if (visao === "marcas") return analiseDepartamentos(vendasAnteriores, v => v.produto_marca?.trim() || "Sem marca informada").map(dimensaoComparavel);
    const escopo = selecionado ? vendasAnteriores.filter(v => (selecionado.tipo === "marca" ? (v.produto_marca?.trim() || "Sem marca informada") : (v.produto_departamento?.trim() || "Sem departamento")) === selecionado.nome) : vendasAnteriores;
    return consolidarProdutosVenda(escopo).map(produtoComparavel);
  }, [comparar,comparacaoDisponivel,visao,deptosAnteriores,vendasAnteriores,selecionado]);
  const gruposAtivos = useMemo(() => visao === "marcas" ? marcasConsolidadas : visao === "departamentos" ? analiseDepartamentos(vendas) : [], [visao,marcasConsolidadas,vendas]);
  const pares = useMemo(() => {
    if (!comparar) return {atual:[],anterior:[]};
    const itensAtuais = visao === "sintetico" ? itensConsolidados.map(produtoComparavel) : gruposAtivos.map(dimensaoComparavel);
    return filtrarParesComparativos(itensAtuais,itensAnteriores,i=>i.chave??i.nome,i=>correspondePesquisaComparativa(busca,i.nome,"busca" in i && typeof i.busca==="string"?i.busca:undefined));
  },[comparar,visao,itensConsolidados,gruposAtivos,itensAnteriores,busca]);
  const dimensaoAtiva = visao === "analitico" || visao === "sintetico" ? "produtos" : visao;
  const seletorVisao = (
    <ReportViewSelector<"produtos" | "departamentos" | "marcas">
      view={dimensaoAtiva}
      pronto={visaoPronta}
      ariaLabel="Dimensão de itens vendidos"
      options={[
        { value: "produtos", label: "Produtos", icon: LayoutList },
        { value: "departamentos", label: "Departamentos", icon: LayoutList },
        { value: "marcas", label: "Marcas", icon: LayoutList },
      ]}
      onViewChange={nova => {
        if (nova === dimensaoAtiva) return;
        setSelecionado(null);
        setItemSelecionado(null);
        onBuscaChange("");
        setComparativo(false);
        escolherVisao(nova === "produtos" ? "sintetico" : nova);
      }}
    />
  );
  const barraVisao = (
    <ReportBarraVisao controlesDireita={<>
      {dimensaoAtiva === "produtos" ? <ReportDetailSelector
        view={comparar ? "comparativo" : visao === "analitico" ? "analitico" : "sintetico"}
        pronto={visaoPronta}
      ariaLabel="Detalhamento dos produtos"
        onViewChange={nova => {
          setComparativo(nova === "comparativo");
          setItemSelecionado(null);
          if (nova === "comparativo") { setVisao("sintetico"); return; }
          escolherVisao(nova);
        }}
      /> : <ComparativoToggle ativo={comparativo} onChange={setComparativo}/>}
    </>}>
      {seletorVisao}
    </ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
      {barraVisao}
      {!comparar && visao !== "analitico" && <ReportIndicators incluirPeriodo={!selecionado} itens={visao === "sintetico" ? [
        ...(selecionado ? [
          {rotulo:"Faturamento do grupo", valor:formatarMoeda(itensConsolidados.reduce((soma, item) => soma + item.faturamento, 0)), definicao:"Faturamento do departamento ou marca selecionado, antes da pesquisa."},
          (() => { const receita = itensConsolidados.reduce((soma, item) => soma + item.faturamentoComCusto, 0); const lucro = itensConsolidados.reduce((soma, item) => soma + item.lucroBruto, 0); return {rotulo:"Margem do grupo", valor:receita > 0 ? formatarPercentual(lucro / receita * 100, 1) : "—", definicao:"Lucro bruto dividido pela receita coberta por custo de reposição no grupo selecionado."}; })(),
        ] : []),
        {rotulo:"Produtos distintos",valor:formatarNumero(itensConsolidados.length,0),definicao:"Registros consolidados por identidade de produto e unidade, no escopo selecionado, antes da pesquisa."},
      ] : [
        {rotulo:visao === "marcas" ? "Marcas" : "Departamentos",valor:formatarNumero(gruposAtivos.length,0),definicao:"Grupos com registros no período, antes da pesquisa."},
        ...(gruposAtivos.length ? [{rotulo:visao === "marcas" ? "Marca líder" : "Departamento líder", valor:[...gruposAtivos].sort((a,b)=>b.faturamento-a.faturamento)[0].nome, tipo:"texto" as const, detalhe:formatarPercentual(Math.max(...gruposAtivos.map(g=>g.percentual)),1), definicao:"Grupo com maior faturamento no período, antes da pesquisa."}] : []),
      ]}/>}
      {visao !== "analitico" && <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao==="marcas"?"Marca":visao==="departamentos"?"Departamento":"Produto, código ou empresa"} temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => onBuscaChange("")}>

      </DataFilterBar>}

      {visao === "analitico" && <>{itemSelecionado && <Button size="sm" variant="secondary" onClick={()=>setItemSelecionado(null)}>Produto selecionado ×</Button>}<VisaoParticipantes key={itemSelecionado??"todos"} detalhamentoDireto={Boolean(itemSelecionado)} vendas={vendasAnaliticas} empresaId={empresaId} contexto={contexto} busca={busca} onBuscaChange={onBuscaChange}/></>}
      {visao === "marcas" && !comparar && <ReportTable preencherAltura caption="Marcas" preferenceId="departamentos-marcas" legacyPreferenceId="Marcas" data={marcas} rowKey={m=>m.nome} columns={[
        {id:"marca",header:"Marca",kind:"name",value:m=>m.nome,cell:m=><button type="button" className="hover:underline" onClick={()=>abrir(m.nome,"marca")}>{m.nome}</button>},
        {id:"produtos",header:"Produtos",kind:"number",value:m=>m.quantidadeProdutosDistintos,cell:m=>formatarNumero(m.quantidadeProdutosDistintos,0)},
        {id:"pedidos",header:"Pedidos / NF",kind:"number",value:m=>m.pedidos,cell:m=>formatarNumero(m.pedidos,0)},
        {id:"faturamento",header:"Faturamento",kind:"currency",value:m=>m.faturamento,cell:m=>formatarMoeda(m.faturamento)},
        {id:"margem",header:"Margem",kind:"percent",value:m=>m.coberturaCusto>0?m.margemBruta:null,cell:m=>m.coberturaCusto>0?formatarPercentual(m.margemBruta,1):"—"},
        {id:"participacao",header:"Participação",kind:"percent",value:m=>m.percentual,cell:m=>formatarPercentual(m.percentual,1)}
      ]}/>}
      {dimensaoAtiva === "produtos" && selecionado && <Button size="sm" variant="secondary" aria-label={`Remover filtro de ${selecionado.tipo}: ${selecionado.nome}`} onClick={()=>{setSelecionado(null);setItemSelecionado(null);}}>{selecionado.nome} ×</Button>}
      {comparar && <VisaoComparativoDimensao
          key={visao}
          dimensaoId={visao === "marcas" ? "marca" : visao === "departamentos" ? "departamento" : "produto"}
          rotuloDimensao={dimensao}
          metricas={visao === "sintetico" ? ["quantidade","pedidos","ticket","lucro","margem"] : ["pedidos","ticket","lucro","margem"]}
          itensAtuais={pares.atual}
          itensAnteriores={pares.anterior}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={rotuloPeriodoAnterior}
        />}

      {!comparar && visao === "sintetico" ? (
        <>
          <ReportTable preencherAltura
            caption="Produtos vendidos — Sintético" preferenceId="departamentos-produtos" legacyPreferenceId="Produtos vendidos — Sintético"
            data={itensVisiveis}
            rowKey={(item) => item.chave}
            columns={[
                { id: "empresa", header: "Empresa", kind: "name", value: item => item.empresaNome ?? "", cell: item => item.empresaNome ?? "—" },
              {
                id: "departamento",
                header: <>Departamento</>,
                kind: "name",
                value: (item) => item.departamento ?? "Sem departamento",
                cell: (item) => <>{item.departamento}</>,
              },
              {
                id: "codigoReferencia",
                header: <>Código</>,
                kind: "number",
                value: (item) => item.codigo || item.id,
                cell: (item) => <>{item.codigo || item.id || "—"}</>,
              },
              {
                id: "produto",
                header: <>Produto</>,
                kind: "name",
                value: (item) => item.produto,
                cell: (item) => <button type="button" className="hover:underline" onClick={()=>{setItemSelecionado(item.chave);onBuscaChange("");setComparativo(false);setVisao("analitico");}}>{item.produto || "Sem descrição"}</button>,
              },
              {
                id: "quantidade",
                header: <>Quantidade</>,
                kind: "number",
                value: (item) => item.quantidade,
                cell: (item) => (
                  <>
                    {formatarNumero(item.quantidade, 2)}
                  </>
                ),
              },
              {id:"unidade",header:"Unidade",value:item=>item.un,cell:item=>item.un},
              {
                id: "precoMedio",
                header: <>Preço médio</>,
                kind: "currency",
                value: (item) => (item.quantidade ? item.faturamento/item.quantidade : 0),
                cell: (item) => <>{formatarMoeda((item.quantidade ? item.faturamento/item.quantidade : 0))}</>,
              },
              {
                id: "total",
                header: <>Faturamento</>,
                kind: "currency",
                value: (item) => item.faturamento,
                cell: (item) => <>{formatarMoeda(item.faturamento)}</>,
              },
            ]}
          />
        </>
      ) : !comparar && visao === "departamentos" ? (
        <ReportTable preencherAltura
          caption="Departamentos" preferenceId="departamentos-resumo" legacyPreferenceId="Departamentos"
              hiddenColumnIds={["quantidadeProdutosDistintos","taxaDesconto","coberturaCusto"]}
          data={deptosFiltrados}
          ordenacaoInicial={{id:"faturamento",descending:true}}
          rowKey={(dep) => dep.nome}
          columns={[
            {
              id: "nome",
              header: <>Departamento</>,
              kind: "name",
              value: (dep) => dep.nome,
              cell: (dep) => (
                <>
                  <button
                    type="button"
                    onClick={() => abrir(dep.nome)}
                    className="inline-flex items-center gap-1.5 hover:text-primary hover:underline"
                  >
                    {dep.nome}
                    <MousePointerClick className="size-3 text-muted-foreground" />
                  </button>
                </>
              ),
            },
            {
              id: "quantidadeProdutosDistintos",
              header: <>Produtos</>,
              kind: "number",
              value: (dep) => dep.quantidadeProdutosDistintos,
              cell: (dep) => <>{dep.quantidadeProdutosDistintos}</>,
            },
            {
              id: "pedidos",
              header: <>Pedidos / NF</>,
              kind: "number",
              value: (dep) => dep.pedidos,
              cell: (dep) => <>{formatarNumero(dep.pedidos, 0)}</>,
            },
            {
              id: "ticketMedio",
              header: <>Ticket médio</>,
              kind: "currency",
              value: (dep) => dep.ticketMedio,
              cell: (dep) => <>{formatarMoeda(dep.ticketMedio)}</>,
            },
            {
              id: "desconto",
              header: <>Desconto</>,
              kind: "currency",
              value: (dep) => dep.descontoConcedido,
              cell: (dep) => <>{formatarMoeda(dep.descontoConcedido)}</>,
            },
            {
              id: "taxaDesconto",
              header: <>Taxa desconto</>,
              kind: "percent",
              value: (dep) => dep.taxaDesconto,
              cell: (dep) => <>{formatarPercentual(dep.taxaDesconto, 1)}</>,
            },
            {
              id: "faturamento",
              header: <>Faturamento</>,
              kind: "currency",
              value: (dep) => dep.faturamento,
              cell: (dep) => <>{formatarMoeda(dep.faturamento)}</>,
            },
            {
              id: "lucroBruto",
              header: <>Lucro bruto</>,
              kind: "currency",
              value: (dep) => dep.lucroBruto,
              cell: (dep) => <>{formatarMoeda(dep.lucroBruto)}</>,
            },
            {
              id: "margemBruta",
              header: <>Margem</>,
              kind: "percent",
              value: (dep) => dep.coberturaCusto>0?dep.margemBruta:null,
              cell: (dep) => dep.coberturaCusto > 0
                ? <>{formatarPercentual(dep.margemBruta, 1)}</>
                : <>—</>,
            },
            {
              id: "coberturaCusto",
              header: <>Cobertura custo</>,
              kind: "percent",
              value: (dep) => dep.coberturaCusto,
              cell: (dep) => <>{formatarPercentual(dep.coberturaCusto, 1)}</>,
            },
            {
              id: "percentual",
              header: <>Participação</>,
              kind: "percent",
              value: (dep) => dep.percentual,
              cell: (dep) => (
                <>
                  <DataBarPercent
                    valor={formatarPercentual(dep.percentual, 1)}
                    percentual={dep.percentual}
                    cor="bg-informacao/20"
                  />
                </>
              ),
            },
          ]}
        />
      ) : null}
    </div>
    </ReportVisaoProvider>
  );
}
