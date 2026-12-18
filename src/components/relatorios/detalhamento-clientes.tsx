import { identidadeCliente } from "@/lib/report-commercial-identity";
import { ReportIndicators } from "./report-indicators";
import { ReportTable, type ReportColumn } from "./report-table";
import { ReportContext, useReportContext } from "./report-context";
import { useMemo, useState } from "react";
import { ArrowLeft, FileText, PackageSearch, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { formatarDataInputParaBR, type VendaAgrupada } from "@/lib/vendas";
import { produtosDasNotas } from "@/lib/clientes-produtos";
import {
  dataCompraIso,
  type FrequenciaCliente,
} from "@/lib/clientes-frequencia";
import type { Periodo } from "@/lib/periodo";
import type { ContextoExportacao } from "./exportar-visao";
import { ReportViewSelector } from "./report-view-toggle";
import { SeletorMultiplo } from "./seletor-multiplo";
import { FiltroRelatorio } from "./filtro-relatorio";
import { VisaoAnaliticaNotas } from "./visao-analitica-notas";

export function DetalhamentoClientes({
  notas,
  anteriores,
  clientes,
  selecionados,
  onSelecionados,
  mes,
  onMes,
  janela,
  onJanela,
  contexto,
  periodoAnterior,
  comparacaoDisponivel,
  onVoltar,
  rotuloVoltar,
}: {
  notas: VendaAgrupada[];
  anteriores: VendaAgrupada[];
  clientes: FrequenciaCliente[];
  selecionados: string[];
  onSelecionados: (nomes: string[]) => void;
  mes: string;
  onMes: (mes: string) => void;
  janela: "atual" | "anterior";
  onJanela: (janela: "atual" | "anterior") => void;
  contexto: ContextoExportacao;
  periodoAnterior: Periodo | null;
  comparacaoDisponivel: boolean;
  onVoltar: () => void;
  rotuloVoltar: string;
}) {
  const [visao, setVisao] = useState<"notas" | "produtos" | "mensal">("notas");
  const report = useReportContext();
  const fonte = janela === "anterior" ? anteriores : notas;
  const periodo =
    janela === "anterior" && periodoAnterior
      ? periodoAnterior
      : contexto.periodo;
  const contextoVisao = { ...contexto, periodo, periodoComparacao: undefined, modoComparacao: undefined };
  const rotulos = useMemo(() => new Map([...notas,...anteriores].map(nota => [identidadeCliente(nota.itens[0]), contexto.quantidadeEmpresas === 1 ? nota.cliente : `${nota.cliente} · ${nota.empresaNome ?? nota.itens[0].empresa_codigo}`])), [notas,anteriores,contexto.quantidadeEmpresas]);
  const nomes = useMemo(() => [...rotulos.keys()].sort((a,b)=>(rotulos.get(a)??a).localeCompare(rotulos.get(b)??b,"pt-BR")), [rotulos]);
  const meses = useMemo(() => {
    const resultado: string[] = [];
    const data = new Date(`${periodo.inicial.slice(0, 7)}-01T00:00:00Z`);
    while (data.toISOString().slice(0, 7) <= periodo.final.slice(0, 7)) {
      resultado.push(data.toISOString().slice(0, 7));
      data.setUTCMonth(data.getUTCMonth() + 1);
    }
    return resultado;
  }, [periodo]);
  const filtradas = useMemo(() => {
    const conjunto = new Set(selecionados);
    return fonte.filter(
      (nota) =>
        (!conjunto.size || conjunto.has(identidadeCliente(nota.itens[0]))) &&
        (!mes || dataCompraIso(nota.emissao)?.startsWith(mes)),
    );
  }, [fonte, selecionados, mes]);
  const produtos = useMemo(
    () => visao === "notas" ? [] : produtosDasNotas(filtradas, visao === "mensal"),
    [filtradas, visao],
  );
  const cliente =
    selecionados.length === 1
      ? clientes.find((item) => (item.chave ?? item.nome) === selecionados[0])
      : undefined;
  type Produto = ReturnType<typeof produtosDasNotas>[number];
  const colunas: ReportColumn<Produto>[] = [
    {id:"cliente",header:"Cliente",kind:"name",value:i=>i.cliente,cell:i=>i.cliente},
    {id:"empresa",header:"Empresa",kind:"name",value:i=>i.empresa,cell:i=>i.empresa},
    {id:"praca",header:"Praça",kind:"name",value:i=>i.praca,cell:i=>i.praca || "—"},
    ...(visao === "mensal" ? [{id:"mes",header:"Mês",kind:"month" as const,value:(i:Produto)=>i.mes,cell:(i:Produto)=>i.mes === "Sem data" ? i.mes : i.mes.slice(5)+"/"+i.mes.slice(0,4)}] : []),
    {id:"codigo",header:"Código",kind:"name",value:i=>i.codigo,cell:i=>i.codigo || "—"},
    {id:"produto",header:"Produto",kind:"name",value:i=>i.produto,cell:i=>i.produto},
    {id:"quantidade",header:"Quantidade",kind:"number",value:i=>i.quantidade,cell:i=>formatarNumero(i.quantidade,2)},
    {id:"unidade",header:"Unidade",kind:"name",value:i=>i.unidade,cell:i=>i.unidade},
    {id:"notas",header:"Notas",kind:"number",value:i=>i.notas,cell:i=>formatarNumero(i.notas,0)},
    {id:"descontos",header:"Descontos",kind:"currency",value:i=>i.descontos,cell:i=>formatarMoeda(i.descontos)},
    {id:"faturamento",header:"Faturamento",kind:"currency",value:i=>i.faturamento,cell:i=>formatarMoeda(i.faturamento)},
  ];
  return (
    <ReportContext.Provider value={report ? {...report,contexto:contextoVisao} : {titulo:"Clientes",contexto:contextoVisao,preferenceScope:"clientes"}}>
    <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
      {visao !== "notas" && <ReportIndicators itens={[
        {rotulo:"Faturamento do recorte",valor:formatarMoeda(filtradas.reduce((soma,n)=>soma+n.total,0)),definicao:"Valor líquido das notas do cliente e período selecionados, antes da paginação."},
        {rotulo:"Documentos",valor:formatarNumero(filtradas.length,0),definicao:"Documentos da seleção atual."},
        {rotulo:visao==="mensal" ? "Combinações produto/mês" : "Combinações de produtos",valor:formatarNumero(produtos.length,0),definicao:"Linhas consolidadas de produto na visão escolhida."},
      ]}/>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onVoltar}>
          <ArrowLeft data-icon="inline-start" />
          {rotuloVoltar}
        </Button>
        <SeletorMultiplo
          valores={nomes}
          rotulos={rotulos}
          selecionados={selecionados}
          onChange={(nomes) => {
            onSelecionados(nomes);
          }}
          rotulo="Cliente"
        />
        <FiltroRelatorio
          rotulo="Dados do detalhamento"
          valor={janela}
          onChange={(valor) => {
            onJanela(valor as "atual" | "anterior");
            onMes("");
          }}
          opcoes={[
            { valor: "atual", rotulo: "Período atual" },
            {
              valor: "anterior",
              rotulo: "Período comparado",
              disabled: !comparacaoDisponivel,
            },
          ]}
        />
        <FiltroRelatorio
          rotulo="Mês do detalhamento"
          valor={mes || "todos"}
          onChange={(valor) => {
            onMes(valor === "todos" ? "" : valor);
          }}
          opcoes={[
            { valor: "todos", rotulo: "Todos os meses" },
            ...meses.map((mes) => ({
              valor: mes,
              rotulo: `${mes.slice(5)}/${mes.slice(0, 4)}`,
            })),
          ]}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        {selecionados.length === 1
          ? (rotulos.get(selecionados[0]) ?? cliente?.nome ?? "Cliente")
          : `${selecionados.length || nomes.length} clientes`}{" "}
        · {formatarDataInputParaBR(periodo.inicial)} a{" "}
        {formatarDataInputParaBR(periodo.final)}
        {mes ? ` · Mês: ${mes.slice(5)}/${mes.slice(0, 4)}` : ""}
      </p>
      {cliente ? (
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">
            Faturamento atual: {formatarMoeda(cliente.faturamento)}
          </Badge>
          <Badge variant="outline">
            Comparado:{" "}
            {cliente.faturamentoAnterior === null
              ? "—"
              : formatarMoeda(cliente.faturamentoAnterior)}
          </Badge>
          <Badge variant="outline">
            Dias com compra: {cliente.diasComCompra} · comparado:{" "}
            {cliente.diasAnteriores ?? "—"}
          </Badge>
          <span className="text-xs text-muted-foreground">
            Totais das janelas completas.
          </span>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
      <ReportViewSelector
        view={visao}
        onViewChange={(valor) => {
          setVisao(valor);
        }}
        options={[
          { value: "notas", label: "Notas", icon: FileText },
          {
            value: "produtos",
            label: "Produtos consolidados",
            icon: PackageSearch,
          },
          { value: "mensal", label: "Produtos por mês", icon: CalendarDays },
        ]}
        ariaLabel="Visão do detalhamento"
      />
        </div>
      </div>
      {visao === "notas" ? (
        <VisaoAnaliticaNotas
          key={`${selecionados.join("|")}-${mes}-${janela}`}
          notas={filtradas}
          dimensaoChave="cliente"
          dimensaoRotulo="Cliente"
          selecionados={[]}
          onSelecionadosChange={() => {}}
          onVoltar={onVoltar}
          dimensaoTemColunaPropria
          contextoExportacao={contextoVisao}
          mostrarIndicadores={visao === "notas"}
          ocultarNavegacao
          expandirItens
        />
      ) : (
        <ReportTable<Produto> key={visao} preencherAltura listaDisponivel
          caption={visao==="mensal" ? "Produtos por mês e cliente" : "Produtos consolidados por cliente"}
          preferenceId={visao==="mensal" ? "clientes-produtos-mensais" : "clientes-produtos-consolidados"}
          data={produtos} columns={colunas} rowKey={i=>i.id} label="combinações de produtos"
          exportObservacoes={["Produtos agrupados por identidade de cliente, produto e unidade. Notas podem aparecer em várias combinações; quantidades de unidades diferentes não são somadas.",mes ? "Mês filtrado: "+mes : ""].filter(Boolean).join(" ")}
          resumo={linhas=>({label:linhas.length+" combinações",itens:[
            {rotulo:"Descontos",valor:formatarMoeda(linhas.reduce((s,i)=>s+i.descontos,0))},
            {rotulo:"Faturamento",valor:formatarMoeda(linhas.reduce((s,i)=>s+i.faturamento,0))}
          ]})}/>
      )}
    </div>
    </ReportContext.Provider>
  );
}
