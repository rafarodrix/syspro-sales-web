import { identidadeCliente } from "@/lib/report-commercial-identity";
import { ReportIndicators } from "./report-indicators";
import { ReportTableFrame } from "./report-table";
import { useMemo, useState } from "react";
import { ArrowLeft, FileText, PackageSearch, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TablePagination } from "@/components/table-pagination";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { formatarDataInputParaBR, type VendaAgrupada } from "@/lib/vendas";
import { produtosDasNotas } from "@/lib/clientes-produtos";
import {
  dataCompraIso,
  type FrequenciaCliente,
} from "@/lib/clientes-frequencia";
import type { Periodo } from "@/lib/periodo";
import { ExportarVisao, type ContextoExportacao } from "./exportar-visao";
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
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(25);
  const fonte = janela === "anterior" ? anteriores : notas;
  const periodo =
    janela === "anterior" && periodoAnterior
      ? periodoAnterior
      : contexto.periodo;
  const contextoVisao = { ...contexto, periodo };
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
    () => produtosDasNotas(filtradas, visao === "mensal"),
    [filtradas, visao],
  );
  const paginaSegura = Math.min(
    pagina,
    Math.max(1, Math.ceil(produtos.length / porPagina)),
  );
  const exibidos = produtos.slice(
    (paginaSegura - 1) * porPagina,
    paginaSegura * porPagina,
  );
  const cliente =
    selecionados.length === 1
      ? clientes.find((item) => (item.chave ?? item.nome) === selecionados[0])
      : undefined;
  const colunas = [
    "Cliente",
    ...(contexto.quantidadeEmpresas === 1 ? [] : ["Empresa"]),
    ...(visao === "mensal" ? ["Mês"] : []),
    "Código",
    "Produto",
    "Quantidade",
    "Unidade",
    "Notas",
    "Descontos",
    "Faturamento",
  ];
  const linhas = produtos.map((item) => [
    item.cliente,
    ...(contexto.quantidadeEmpresas === 1 ? [] : [item.empresa]),
    ...(visao === "mensal" ? [item.mes] : []),
    item.codigo,
    item.produto,
    formatarNumero(item.quantidade, 2),
    item.unidade,
    item.notas,
    formatarMoeda(item.descontos),
    formatarMoeda(item.faturamento),
  ]);
  return (
    <div className="flex flex-col gap-3">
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
            setPagina(1);
          }}
          rotulo="Cliente"
        />
        <FiltroRelatorio
          rotulo="Dados do detalhamento"
          valor={janela}
          onChange={(valor) => {
            onJanela(valor as "atual" | "anterior");
            onMes("");
            setPagina(1);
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
            setPagina(1);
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
          setPagina(1);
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
        {visao !== "notas" ? (
          <ExportarVisao
            titulo={`Clientes - ${visao === "mensal" ? "Produtos por mês" : "Produtos consolidados"}`}
            contexto={contextoVisao}
            colunas={colunas}
            linhas={linhas}
            observacoes={mes ? `Mês filtrado: ${mes}` : undefined}
          />
        ) : null}
      </div>
      <div hidden={visao !== "notas"}>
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
      </div>
      {visao !== "notas" ? (
        <>
          <ReportTableFrame>
              <thead>
                <tr className="border-b bg-muted/40 text-left">
                  {colunas.map((coluna) => (
                    <th key={coluna} className="whitespace-nowrap p-3">
                      {coluna}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {exibidos.length ? (
                  exibidos.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="p-3">{item.cliente}</td>
                      {contexto.quantidadeEmpresas !== 1 && <td className="p-3">{item.empresa}</td>}
                      {visao === "mensal" ? (
                        <td className="whitespace-nowrap p-3">
                          {item.mes === "Sem data"
                            ? item.mes
                            : `${item.mes.slice(5)}/${item.mes.slice(0, 4)}`}
                        </td>
                      ) : null}
                      <td className="p-3">{item.codigo}</td>
                      <td className="min-w-40 p-3">{item.produto}</td>
                      <td className="p-3 text-right">
                        {formatarNumero(item.quantidade, 2)}
                      </td>
                      <td className="p-3">{item.unidade}</td>
                      <td className="p-3 text-right">{item.notas}</td>
                      <td className="whitespace-nowrap p-3 text-right">
                        {formatarMoeda(item.descontos)}
                      </td>
                      <td className="whitespace-nowrap p-3 text-right">
                        {formatarMoeda(item.faturamento)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={colunas.length}
                      className="p-8 text-center text-muted-foreground"
                    >
                      Nenhum produto neste recorte.
                    </td>
                  </tr>
                )}
              </tbody>
            </ReportTableFrame>
          <TablePagination
            paginaAtual={paginaSegura}
            totalItens={produtos.length}
            itensPorPagina={porPagina}
            onPaginaChange={setPagina}
            onItensPorPaginaChange={(valor) => {
              setPorPagina(valor);
              setPagina(1);
            }}
            labelItens="produtos"
          />
        </>
      ) : null}
    </div>
  );
}
