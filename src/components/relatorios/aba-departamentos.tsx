import { VisaoParticipantes } from "./visao-participantes";
import type { ContextoExportacao } from "./exportar-visao";
import { DataFilterBar } from "@/components/data-filter-bar";
import { Button } from "@/components/ui/button";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import { ArrowLeftRight, FileText, LayoutList, MousePointerClick } from "lucide-react";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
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
import { ReportViewSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { VisaoComparativoDimensao } from "./visao-comparativo-dimensao";
import type { VendaProduto } from "@/lib/syspro-api";
import { FiltroRelatorio } from "./filtro-relatorio";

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
  const [visao, setVisao] = useState<"departamentos" | "sintetico" | "analitico" | "marcas">("sintetico");
  const [comparativo, setComparativo] = useState(false);
  const [selecionado, setSelecionado] = useState<{tipo:"departamento"|"marca";nome:string} | null>(null);
  const [itemSelecionado,setItemSelecionado] = useState<string|null>(null);
  const [ordenacao, setOrdenacao] = useState<"faturamento" | "desconto" | "margem" | "produtos">("faturamento");
  const deptosOrdenados = useMemo(() => {
    const copia = [...deptosFiltrados];
    switch (ordenacao) {
      case "desconto":
        return copia.sort((a, b) => b.descontoConcedido - a.descontoConcedido);
      case "margem":
        return copia.sort((a, b) => (a.margemBruta ?? 0) - (b.margemBruta ?? 0));
      case "produtos":
        return copia.sort((a, b) => b.quantidadeProdutosDistintos - a.quantidadeProdutosDistintos);
      case "faturamento":
      default:
        return copia.sort((a, b) => b.faturamento - a.faturamento);
    }
  }, [deptosFiltrados, ordenacao]);

  const marcasConsolidadas = useMemo(() => visao === "marcas" ? analiseDepartamentos(vendas, v => v.produto_marca?.trim() || "Sem marca informada") : [], [vendas,visao]);
  const marcas = useMemo(() => marcasConsolidadas.filter(m => !busca.trim() || m.nome.toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR"))), [marcasConsolidadas,busca]);
  const vendasEscopo = useMemo(()=> selecionado ? vendas.filter(v=> (selecionado.tipo==="marca" ? (v.produto_marca?.trim() || "Sem marca informada") : (v.produto_departamento?.trim() || "Sem departamento"))===selecionado.nome) : vendas,[vendas,selecionado]);
  const itensConsolidados = useMemo(()=>visao==="sintetico" ? consolidarProdutosVenda(vendasEscopo).sort((a,b)=>b.faturamento-a.faturamento) : [],[vendasEscopo,visao]);
  const itensVisiveis = useMemo(()=> itensConsolidados.filter(p=>!busca.trim() || [p.codigo,p.id,p.produto,p.departamento,p.empresaNome].some(v=>v?.toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR")))),[itensConsolidados,busca]);
  const vendasAnaliticas = useMemo(()=>itemSelecionado ? vendasEscopo.filter(v=>identidadeItem(v)===itemSelecionado) : vendasEscopo,[vendasEscopo,itemSelecionado]);
  const abrir = (nome:string,tipo:"departamento"|"marca"="departamento") => {
    setSelecionado({tipo,nome});
    setItemSelecionado(null);
    onBuscaChange("");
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
  const itensAtuais = visao === "departamentos" ? deptosFiltrados.map(dimensaoComparavel) : visao === "marcas" ? marcas.map(dimensaoComparavel) : itensVisiveis.map(produtoComparavel);
  const seletorVisao = (
      <ReportViewSelector
        view={visao}
        options={[
          { value: "sintetico", label: "Sintético", icon: LayoutList },
          { value: "analitico", label: "Analítico", icon: FileText },
          { value: "departamentos", label: "Departamentos", icon: LayoutList },
          { value: "marcas", label: "Marcas", icon: LayoutList },
        ]}
        onViewChange={(novaVisao) => {
          setSelecionado(null);
          setItemSelecionado(null);
          onBuscaChange("");
          setVisao(novaVisao);
        }}
      />
  );

  const barraVisao = (
    <ReportBarraVisao controlesDireita={comparavel ? <Button type="button" size="sm" variant={comparativo ? "secondary" : "outline"} className="min-h-11 sm:min-h-9" aria-pressed={comparativo} onClick={() => setComparativo(v => !v)}><ArrowLeftRight aria-hidden className="size-4"/> Comparativo</Button> : null}>
      {seletorVisao}
    </ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="space-y-4">
      {barraVisao}
      {visao !== "analitico" && <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder={visao==="marcas"?"Marca":visao==="departamentos"?"Departamento":"Produto, código ou empresa"} temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => onBuscaChange("")}>
{visao === "departamentos" && !comparar ? (
        <>
      <FiltroRelatorio
        rotulo="Ordenar departamentos"
        valor={ordenacao}
        opcoes={[
          { valor: "faturamento", rotulo: "Maior faturamento" },
          { valor: "desconto", rotulo: "Maior desconto" },
          { valor: "margem", rotulo: "Menor margem" },
          { valor: "produtos", rotulo: "Mais produtos" },
        ]}
        onChange={(valor) => setOrdenacao(valor as typeof ordenacao)}
      />
        </>
      ) : null}
      </DataFilterBar>}

      {visao === "analitico" && <>{itemSelecionado && <Button size="sm" variant="secondary" onClick={()=>setItemSelecionado(null)}>Produto selecionado ×</Button>}<VisaoParticipantes key={itemSelecionado??"todos"} detalhamentoDireto={Boolean(itemSelecionado)} vendas={vendasAnaliticas} empresaId={empresaId} contexto={contexto} busca={busca} onBuscaChange={onBuscaChange}/></>}
      {visao === "marcas" && !comparar && <ReportTable caption="Marcas" data={marcas} rowKey={m=>m.nome} columns={[
        {id:"marca",header:"Marca",kind:"name",value:m=>m.nome,cell:m=><button type="button" className="hover:underline" onClick={()=>abrir(m.nome,"marca")}>{m.nome}</button>},
        {id:"produtos",header:"Produtos",kind:"number",value:m=>m.quantidadeProdutosDistintos,cell:m=>formatarNumero(m.quantidadeProdutosDistintos,0)},
        {id:"pedidos",header:"Pedidos / NF",kind:"number",value:m=>m.pedidos,cell:m=>formatarNumero(m.pedidos,0)},
        {id:"faturamento",header:"Faturamento",kind:"currency",value:m=>m.faturamento,cell:m=>formatarMoeda(m.faturamento)},
        {id:"margem",header:"Margem",kind:"percent",value:m=>m.coberturaCusto>0?m.margemBruta:null,cell:m=>m.coberturaCusto>0?formatarPercentual(m.margemBruta,1):"—"},
        {id:"participacao",header:"Participação",kind:"percent",value:m=>m.percentual,cell:m=>formatarPercentual(m.percentual,1)}
      ]}/>}
      {comparar && <VisaoComparativoDimensao
          key={visao}
          rotuloDimensao={dimensao}
          metricas={visao === "sintetico" ? ["quantidade","lucro","margem"] : ["pedidos","ticket","lucro","margem"]}
          itensAtuais={itensAtuais}
          itensAnteriores={itensAnteriores.filter(item => !busca.trim() || (("busca" in item && typeof item.busca === "string" ? item.busca : item.nome) || "").toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR")))}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={rotuloPeriodoAnterior}
        />}

      {!comparar && visao === "sintetico" ? (
        <>
          {selecionado ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSelecionado(null)}
            >
              {selecionado.nome} ×
            </Button>
          ) : null}
          <ReportTable
            caption="Itens — Sintético"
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
                cell: (item) => <button type="button" className="hover:underline" onClick={()=>{setItemSelecionado(item.chave);onBuscaChange("");setVisao("analitico");}}>{item.produto || "Sem descrição"}</button>,
              },
              {
                id: "quantidade",
                header: <>Quantidade</>,
                kind: "number",
                value: (item) => item.quantidade,
                exportValue: (item) => `${formatarNumero(item.quantidade, 2)} ${item.un}`,
                cell: (item) => (
                  <>
                    {formatarNumero(item.quantidade, 2)} {item.un}
                  </>
                ),
              },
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
        <ReportTable
          caption="Departamentos"
              hiddenColumnIds={["quantidadeProdutosDistintos","taxaDesconto","coberturaCusto"]}
          data={deptosOrdenados}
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
                    cor="bg-blue-500/20"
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
