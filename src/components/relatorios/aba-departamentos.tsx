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
import { analiseDepartamentos } from "@/lib/vendas";
import type { ItemDepartamentoAnalise } from "@/lib/vendas";
import { DataBarPercent } from "./data-bar-percent";
import { ReportViewSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { VisaoComparativoDimensao } from "./visao-comparativo-dimensao";
import type { VendaProduto } from "@/lib/syspro-api";
import { FiltroRelatorio } from "./filtro-relatorio";

export function AbaDepartamentos({
  vendas,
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
  empresaId: string;
  contexto: ContextoExportacao;
  busca: string;
  onBuscaChange: (valor: string) => void;
  deptosFiltrados: ItemDepartamentoAnalise[];
  deptosAnteriores?: ItemDepartamentoAnalise[];
  comparacaoDisponivel?: boolean;
  rotuloPeriodoAnterior?: string;
}) {
  const [visao, setVisao] = useState<"sintetico" | "analitico" | "comparativo" | "historico" | "marcas">("sintetico");
  const [selecionado, setSelecionado] = useState<string | null>(null);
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

  const marcas = useMemo(() => analiseDepartamentos(vendas.map(v => ({...v, produto_departamento: v.produto_marca?.trim() || "Sem marca informada"}))).filter(m => !busca.trim() || m.nome.toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR"))), [vendas,busca]);
  const itens = useMemo(
    () =>
      deptosFiltrados.flatMap((dep) =>
        dep.produtos.map((produto) => ({ ...produto, departamento: dep.nome })),
      ),
    [deptosFiltrados],
  );
  const itensVisiveis = selecionado
    ? itens.filter((item) => item.departamento === selecionado)
    : itens;
  const abrir = (nome: string) => {
    setSelecionado(nome);
    setVisao("analitico");
  };
  const seletorVisao = (
      <ReportViewSelector
        view={visao}
        options={[
          { value: "sintetico", label: "Departamentos", icon: LayoutList },
          { value: "analitico", label: "Resumo por item", icon: FileText },
          { value: "historico", label: "Histórico de vendas", icon: FileText },
          { value: "marcas", label: "Marcas", icon: LayoutList },
          { value: "comparativo", label: "Comparativo", icon: ArrowLeftRight },
        ]}
        onViewChange={(novaVisao) => {
          setSelecionado(null);
          setVisao(novaVisao);
        }}
      />
  );

  const barraVisao = (
    <ReportBarraVisao
    >
      {seletorVisao}
    </ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="space-y-4">
      {barraVisao}
      {visao !== "historico" && <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder="Pesquisar registros desta visão..." temFiltrosAtivos={Boolean(busca.trim())} onLimpar={() => onBuscaChange("")}>
{visao === "sintetico" ? (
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

      {visao === "historico" && <VisaoParticipantes vendas={vendas} empresaId={empresaId} contexto={contexto} busca={busca} onBuscaChange={onBuscaChange}/>}
      {visao === "marcas" && <ReportTable caption="Resumo por marca" data={marcas} rowKey={m=>m.nome} columns={[
        {id:"marca",header:"Marca",kind:"name",value:m=>m.nome,cell:m=>m.nome},
        {id:"produtos",header:"Produtos",kind:"number",value:m=>m.quantidadeProdutosDistintos,cell:m=>formatarNumero(m.quantidadeProdutosDistintos,0)},
        {id:"pedidos",header:"Pedidos / NF",kind:"number",value:m=>m.pedidos,cell:m=>formatarNumero(m.pedidos,0)},
        {id:"faturamento",header:"Faturamento",kind:"currency",value:m=>m.faturamento,cell:m=>formatarMoeda(m.faturamento)},
        {id:"margem",header:"Margem",kind:"percent",value:m=>m.margemBruta,cell:m=>m.coberturaCusto>0?formatarPercentual(m.margemBruta,1):"—"},
        {id:"participacao",header:"Participação",kind:"percent",value:m=>m.percentual,cell:m=>formatarPercentual(m.percentual,1)}
      ]}/>}
      {visao === "comparativo" ? (
        <VisaoComparativoDimensao
          rotuloDimensao="Departamento"
          itensAtuais={deptosFiltrados.map((dep) => ({ nome: dep.nome, faturamento: dep.faturamento }))}
          itensAnteriores={deptosAnteriores.filter(dep => !busca.trim() || dep.nome.toLocaleLowerCase("pt-BR").includes(busca.trim().toLocaleLowerCase("pt-BR"))).map((dep) => ({ nome: dep.nome, faturamento: dep.faturamento }))}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={rotuloPeriodoAnterior}
        />
      ) : null}

      {visao === "analitico" ? (
        <>
          {selecionado ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setSelecionado(null)}
            >
              {selecionado} ×
            </Button>
          ) : null}
          <ReportTable
            caption="Produtos por departamento"
            data={itensVisiveis}
            rowKey={(item) => JSON.stringify([item.departamento,item.chave ?? item.id])}
            columns={[
                { id: "empresa", header: "Empresa", kind: "name", value: item => item.empresaNome ?? "", cell: item => item.empresaNome ?? "—" },
              {
                id: "departamento",
                header: <>Departamento</>,
                kind: "name",
                value: (item) => item.departamento,
                cell: (item) => <>{item.departamento}</>,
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
                value: (item) => item.precoMedio,
                cell: (item) => <>{formatarMoeda(item.precoMedio)}</>,
              },
              {
                id: "total",
                header: <>Faturamento</>,
                kind: "currency",
                value: (item) => item.total,
                cell: (item) => <>{formatarMoeda(item.total)}</>,
              },
            ]}
          />
        </>
      ) : visao === "sintetico" ? (
        <ReportTable
          caption="Resumo por departamento"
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
              value: (dep) => dep.margemBruta,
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
