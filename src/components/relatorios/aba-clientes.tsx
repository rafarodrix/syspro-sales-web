import { filtrarParesComparativos, correspondePesquisaComparativa } from "@/lib/comparativo-dimensao";
import { analiseClientes as calcularBaseComparativa } from "@/lib/vendas";
import { VisaoComparativoDimensao, dimensaoComercial } from "./visao-comparativo-dimensao";
import { nomeArquivoRelatorio } from "@/lib/report-company-scope";
import type { VendaComEmpresa } from "@/lib/syspro-api";
import { identidadeCliente } from "@/lib/report-commercial-identity";
import { VisaoRfm } from "./visao-rfm";
import { ReportTable } from "./report-table";
import { useMemo, useState } from "react";
import { CalendarDays, FileText, LayoutList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import type { ItemClienteAnalise, VendaAgrupada } from "@/lib/vendas";
import { DataBarPercent } from "./data-bar-percent";
import { ReportViewSelector } from "./report-view-toggle";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { DetalhamentoClientes } from "./detalhamento-clientes";
import type { Periodo } from "@/lib/periodo";
import { formatarDataInputParaBR } from "@/lib/vendas";
import type { RelatorioFrequencia } from "@/lib/clientes-frequencia";
import { VisaoFrequenciaClientes } from "./visao-frequencia-clientes";
import type { ContextoExportacao } from "./exportar-visao";
import type { VendaProduto } from "@/lib/syspro-api";
import { VisaoComposicaoVendas } from "./visao-composicao-vendas";
import { COLUNAS_ITENS_CLIENTE, indexarContatos, montarItensPorCliente } from "@/lib/itens-por-cliente";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { toast } from "sonner";
import { Table2, Users } from "lucide-react";
import { FiltroRelatorio } from "./filtro-relatorio";
import { prepararPesquisa } from "@/lib/global-search";
import { DataFilterBar } from "@/components/data-filter-bar";

interface AbaClientesProps {
  clientesFiltrados: ItemClienteAnalise[];
  clientesAnteriores?: ItemClienteAnalise[];
  comparacaoDisponivel?: boolean;
  /** Linhas de venda (item a item) do período: base do "Exportar itens". */
  vendas: VendaProduto[];
  empresaId: string;
  notasAnteriores: VendaAgrupada[];
  intervaloAnterior: Periodo | null;
  /** Notas do período (agrupadas por NF), usadas na visão analítica. */
  notasAgrupadas: VendaAgrupada[];
  frequencia: RelatorioFrequencia;
  busca: string;
  classe: "todas" | "A" | "B" | "C";
  onBuscaChange: (valor: string) => void;
  onClasseChange: (valor: "todas" | "A" | "B" | "C") => void;
  contexto: ContextoExportacao;
  periodoAnterior?: string;
}

export function AbaClientes({
  clientesFiltrados,
  clientesAnteriores = [],
  comparacaoDisponivel = false,
  vendas,
  empresaId,
  notasAnteriores,
  intervaloAnterior,
  notasAgrupadas,
  frequencia,
  busca,
  classe,
  onBuscaChange,
  onClasseChange,
  contexto,
  periodoAnterior,
}: AbaClientesProps) {
  const [comparativo, setComparativo] = useState(false);
  const pares = useMemo(()=>comparativo ? filtrarParesComparativos(calcularBaseComparativa(vendas).itens,clientesAnteriores,i=>i.chave??i.nome,i=>(classe==="todas"||i.classe===classe)&&correspondePesquisaComparativa(busca,i.nome,i.cidade,i.uf,i.empresaNome)) : {atual:[],anterior:[]},[comparativo,vendas,clientesAnteriores,busca,classe]);
  const [visao, setVisao] = useState<"sintetico" | "analitico" | "frequencia" | "rfm" | "mix">(
    "sintetico",
  );
  const [origem, setOrigem] = useState<"sintetico" | "frequencia">("sintetico");
  const [mesDetalhe, setMesDetalhe] = useState("");
  const [janelaDetalhe, setJanelaDetalhe] = useState<"atual" | "anterior">(
    "atual",
  );
  const [ordem, setOrdem] = useState("faturamento");
  const [clientesSelecionados, setClientesSelecionados] = useState<string[]>(
    [],
  );
  const frequenciaPorNome = useMemo(
    () => new Map(frequencia.itens.map((item) => [item.chave ?? item.nome, item])),
    [frequencia],
  );
  const clientesOrdenados = useMemo(
    () =>
      [...clientesFiltrados].sort((a, b) => {
        if (ordem === "ticket") return b.ticketMedio - a.ticketMedio;
        if (ordem === "frequencia")
          return (
            (frequenciaPorNome.get(b.chave ?? b.nome)?.diasComCompra ?? -1) -
            (frequenciaPorNome.get(a.chave ?? a.nome)?.diasComCompra ?? -1)
          );
        if (ordem === "ultima")
          return (
            frequenciaPorNome.get(b.chave ?? b.nome)?.ultimaCompra ?? ""
          ).localeCompare(frequenciaPorNome.get(a.chave ?? a.nome)?.ultimaCompra ?? "");
        return b.faturamento - a.faturamento;
      }),
    [clientesFiltrados, ordem, frequenciaPorNome],
  );
  const nomesFiltrados = useMemo(
    () => new Set(clientesFiltrados.map((item) => item.chave ?? item.nome)),
    [clientesFiltrados],
  );
  const notasAnterioresFiltradas = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return notasAnteriores.filter(
      (nota) =>
        (classe === "todas" || nomesFiltrados.has(identidadeCliente(nota.itens[0]))) &&
        corresponde([{valor: nota.cliente}, {valor: nota.cidade}, {valor: nota.uf}]),
    );
  }, [notasAnteriores, nomesFiltrados, classe, busca]);
  const notasFiltradas = useMemo(
    () => notasAgrupadas.filter((item) => nomesFiltrados.has(identidadeCliente(item.itens[0]))),
    [notasAgrupadas, nomesFiltrados],
  );
  function abrirAnaliticoDoCliente(nome: string, mes?: string) {
    setClientesSelecionados([nome]);
    setOrigem(visao === "frequencia" ? "frequencia" : "sintetico");
    setMesDetalhe(mes ?? "");
    setJanelaDetalhe(
      !mes && frequenciaPorNome.get(nome)?.situacao === "sem-compra"
        ? "anterior"
        : "atual",
    );
    setVisao("analitico");
  }

  const seletorVisao = (
    <ReportViewSelector
      view={visao}
      options={[
        { value: "sintetico", label: "Sintético", icon: LayoutList },
        {
          value: "frequencia",
          label: "Frequência",
          icon: CalendarDays,
        },
        { value: "analitico", label: "Analítico", icon: FileText },
        { value: "rfm", label: "RFM", icon: Users },
        { value: "mix", label: "Pagamentos", icon: FileText },
      ]}
      onViewChange={(proximaVisao) => {
        if (proximaVisao === "analitico" && visao !== "analitico")
          setOrigem(visao === "frequencia" ? "frequencia" : "sintetico");
        setVisao(proximaVisao);
      }}
    />
  );

  const [exportandoItens, setExportandoItens] = useState(false);

  async function exportarItens() {
    setExportandoItens(true);
    try {
      const selecionadas = vendas.filter(v => nomesFiltrados.has(identidadeCliente(v)));
      const porUnidade = new Map<string, VendaProduto[]>();
      for (const venda of selecionadas) {
        const id = (venda as VendaComEmpresa).empresa_id || (contexto.quantidadeEmpresas === 1 && empresaId !== "todas" ? empresaId : "");
        const lista = porUnidade.get(id) ?? [];
        lista.push(venda);
        porUnidade.set(id, lista);
      }
      const linhas: (string | number)[][] = [];
      for (const [id, lista] of porUnidade) {
        let contatos: ReturnType<typeof indexarContatos> | undefined;
        if (id && !id.includes(",")) {
          try {
            const resposta = await fetch("/api/clientes/cadastro", {
              method: "POST", headers: {"Content-Type":"application/json"},
              body: JSON.stringify({empresaId:id,dtInicial:contexto.periodo.inicial,dtFinal:contexto.periodo.final})
            });
            const json = await resposta.json() as {clientes?: {codigo:string;nome:string;telefone:string}[]};
            if (resposta.ok && json.clientes) contatos = indexarContatos(json.clientes);
          } catch { /* mantém linhas sem enriquecimento */ }
        }
        const dados = montarItensPorCliente(lista,contatos);
        const unidade = (lista[0] as VendaComEmpresa).empresa_nome || lista[0].empresa_razao || id || "Unidade não identificada";
        linhas.push(...dados.map(l => contexto.quantidadeEmpresas === 1 ? l : [...l,unidade]));
      }
      if (linhas.length === 0) {
        toast.warning("Nenhum item para exportar com os filtros atuais.");
        return;
      }
      const semTelefone = linhas.filter((linha) => !String(linha[2]).trim()).length;
      exportarParaCSV(
        nomeArquivoRelatorio("vendas-por-cliente-itens",contexto.empresaNome,contexto.cnpj,contexto.periodo.inicial,contexto.periodo.final),
        contexto.quantidadeEmpresas === 1 ? COLUNAS_ITENS_CLIENTE : [...COLUNAS_ITENS_CLIENTE,"Empresa"],
        linhas,
      );
      toast.success(
        semTelefone > 0
          ? `${linhas.length} item(ns) exportados · ${semTelefone} sem telefone no cadastro.`
          : `${linhas.length} item(ns) exportados.`,
      );
    } finally {
      setExportandoItens(false);
    }
  }

  const exportExtras = [
    {
      id: "itens-por-cliente",
      titulo: "Itens por cliente (CSV)",
      descricao: "Cliente, produto, quantidade, unitário e total",
      icone: Table2,
      onSelect: exportarItens,
      disabled: exportandoItens,
    },
    {
      id: "cadastro-clientes",
      titulo: "Cadastro de clientes (CSV)",
      descricao: "Código, nome e telefone para cruzamento",
      icone: Users,
      onSelect: exportarCadastro,
      disabled: exportandoItens,
    },
  ];

  async function exportarCadastro() {
    setExportandoItens(true);
    try {
      const resposta = await fetch("/api/clientes/cadastro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empresaId,
          dtInicial: contexto.periodo.inicial,
          dtFinal: contexto.periodo.final,
        }),
      });
      const json = (await resposta.json().catch(() => ({}))) as {
        clientes?: { codigo: string; nome: string; telefone: string }[];
        error?: string;
      };
      if (!resposta.ok || !json.clientes) {
        toast.error(json.error ?? "Não foi possível ler o cadastro de clientes.");
        return;
      }
      const linhas = json.clientes.map((cliente) => [
        cliente.codigo,
        cliente.nome,
        cliente.telefone || "sem telefone",
      ]);
      exportarParaCSV(
        `cadastro-clientes-${contexto.periodo.inicial}-a-${contexto.periodo.final}`,
        ["Código do cliente", "Nome do cliente", "Telefone/WhatsApp"],
        linhas,
      );
      toast.success(`${linhas.length} cliente(s) exportados.`);
    } finally {
      setExportandoItens(false);
    }
  }

  const barraVisao = (
    <ReportBarraVisao controlesDireita={visao === "sintetico" ? <Button type="button" size="sm" className="min-h-11 sm:min-h-9" variant={comparativo ? "secondary" : "outline"} aria-pressed={comparativo} onClick={() => setComparativo(v => !v)}>Comparativo</Button> : null}>{seletorVisao}</ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="flex flex-col gap-4">
      {barraVisao}
      {<DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder="Pesquisar cliente..." temFiltrosAtivos={Boolean(busca.trim()) || classe !== "todas"} onLimpar={() => { onBuscaChange(""); onClasseChange("todas"); }}>
        {visao !== "rfm" && <FiltroRelatorio rotulo="Classe ABC" valor={classe} onChange={valor => onClasseChange(valor as "todas" | "A" | "B" | "C")} opcoes={["todas", "A", "B", "C"].map(valor => ({valor, rotulo: valor === "todas" ? "Todas as classes" : `Classe ${valor}`}))} />}
        {visao === "sintetico" && !comparativo && <FiltroRelatorio
              rotulo="Ordenar clientes"
              valor={ordem}
              onChange={(valor) => {
                setOrdem(valor);
              }}
              opcoes={[
                { valor: "faturamento", rotulo: "Maior faturamento" },
                { valor: "ticket", rotulo: "Maior ticket médio" },
                { valor: "frequencia", rotulo: "Mais dias com compra" },
                { valor: "ultima", rotulo: "Compra mais recente" },
              ]}
            />}
      </DataFilterBar>}

      {<p className="text-xs text-muted-foreground">Identificação estimada por empresa, nome e localização; consumidor genérico fora da frequência.</p>}

      {visao === "mix" && <VisaoComposicaoVendas vendas={notasFiltradas.flatMap(nota => nota.itens)} visao="clientes" />}
      {visao === "sintetico" && comparativo ? <VisaoComparativoDimensao
          rotuloDimensao="Cliente"
          itensAtuais={pares.atual.map(dimensaoComercial)}
          itensAnteriores={pares.anterior.map(dimensaoComercial)}
          comparacaoDisponivel={comparacaoDisponivel}
          rotuloPeriodoAnterior={periodoAnterior}
          metricas={["pedidos","ticket","lucro","margem"]}
        /> : visao === "sintetico" ? (<div>
        <div className="flex flex-col gap-3">
          {/* Ranking de clientes no padrão único de relatórios */}
          <ReportTable
            exportExtras={exportExtras}
            data={clientesOrdenados}
            rowKey={(cli) => cli.chave ?? cli.nome}
            label="clientes"
            caption="Ranking de clientes"
              hiddenColumnIds={["praca","dias-compra","produtosDistintos","descontos","lucroBruto","coberturaCusto","acumulado"]}
            exportObservacoes="Classe e participação calculadas sobre toda a carteira do período. Dias com compra excluem consumidor genérico. Clientes agrupados por empresa, nome e localização. Acumulado segue o ranking original de faturamento."
            columns={[
              { id: "empresa", header: "Empresa", kind: "name", value: cli => cli.empresaNome ?? "", cell: cli => cli.empresaNome ?? "—" },
              {
                id: "classe",
                header: "Classe",
                kind: "number",
                value: (cli) => cli.classe,
                cell: (cli) => (
                  <Badge
                    variant={
                      cli.classe === "A"
                        ? "default"
                        : cli.classe === "B"
                          ? "secondary"
                          : "outline"
                    }
                    className={`font-bold ${
                      cli.classe === "A"
                        ? "bg-emerald-600 text-white"
                        : cli.classe === "B"
                          ? "bg-blue-600 text-white"
                          : "text-amber-700 dark:text-amber-400 border-amber-500/40"
                    }`}
                  >
                    {cli.classe}
                  </Badge>
                ),
              },
              {
                id: "cliente",
                header: "Cliente",
                kind: "name",
                className: "max-w-[340px]",
                value: (cli) => cli.nome,
                cell: (cli) => (
                  <Button
                    variant="link"
                    size="sm"
                    title={cli.nome}
                    className="h-auto max-w-full justify-start truncate p-0 text-left"
                    onClick={() => abrirAnaliticoDoCliente(cli.chave ?? cli.nome)}
                  >
                    <span className="truncate">{cli.nome}</span>
                  </Button>
                ),
              },
              {
                id: "praca",
                header: "Praça (Cidade/UF)",
                kind: "name",
                value: (cli) => `${cli.cidade} / ${cli.uf}`,
                cell: (cli) => <>{cli.cidade} / {cli.uf}</>,
              },
              {
                id: "notas",
                header: "Notas",
                kind: "number",
                value: (cli) => cli.pedidos,
                cell: (cli) => <>{formatarNumero(cli.pedidos, 0)}</>,
              },
              {
                id: "dias-compra",
                header: "Dias com compra",
                kind: "number",
                value: (cli) => frequenciaPorNome.get(cli.chave ?? cli.nome)?.diasComCompra ?? null,
                cell: (cli) => <>{frequenciaPorNome.get(cli.chave ?? cli.nome)?.diasComCompra ?? "—"}</>,
              },
              {
                id: "ultima-compra",
                header: "Última compra",
                kind: "date",
                value: (cli) => frequenciaPorNome.get(cli.chave ?? cli.nome)?.ultimaCompra ?? null,
                exportValue: (cli) => {
                  const data = frequenciaPorNome.get(cli.chave ?? cli.nome)?.ultimaCompra;
                  return data ? formatarDataInputParaBR(data) : "—";
                },
                cell: (cli) => {
                  const data = frequenciaPorNome.get(cli.chave ?? cli.nome)?.ultimaCompra;
                  return <>{data ? formatarDataInputParaBR(data) : "—"}</>;
                },
              },
              {
                id: "produtosDistintos",
                header: "SKUs distintos",
                kind: "number",
                value: (cli) => cli.produtosDistintos,
                cell: (cli) => <>{formatarNumero(cli.produtosDistintos, 0)}</>,
              },
              {
                id: "ticket",
                header: "Ticket Médio",
                kind: "currency",
                value: (cli) => cli.ticketMedio,
                cell: (cli) => <>{formatarMoeda(cli.ticketMedio)}</>,
              },
              {
                id: "descontos",
                header: "Descontos",
                kind: "currency",
                value: (cli) => cli.descontos,
                cell: (cli) => <>{formatarMoeda(cli.descontos)}</>,
              },
              {
                id: "faturamento",
                header: "Total Faturado",
                kind: "currency",
                value: (cli) => cli.faturamento,
                cell: (cli) => <strong>{formatarMoeda(cli.faturamento)}</strong>,
              },
              {
                id: "lucroBruto",
                header: "Lucro bruto",
                kind: "currency",
                value: (cli) => cli.lucroBruto,
                cell: (cli) => <>{formatarMoeda(cli.lucroBruto)}</>,
              },
              {
                id: "margemBruta",
                header: "Margem",
                kind: "percent",
                value: (cli) => cli.margemBruta,
                cell: (cli) => cli.coberturaCusto > 0
                  ? <>{formatarPercentual(cli.margemBruta, 1)}</>
                  : <>—</>,
              },
              {
                id: "coberturaCusto",
                header: "Cobertura custo",
                kind: "percent",
                value: (cli) => cli.coberturaCusto,
                cell: (cli) => <>{formatarPercentual(cli.coberturaCusto, 1)}</>,
              },
              {
                id: "percentual",
                header: "% Fat.",
                kind: "percent",
                value: (cli) => cli.percentual,
                exportValue: (cli) => formatarPercentual(cli.percentual, 2),
                cell: (cli) => (
                  <DataBarPercent
                    valor={formatarPercentual(cli.percentual, 2)}
                    percentual={cli.percentual}
                    cor={
                      cli.classe === "A"
                        ? "bg-emerald-500/20"
                        : cli.classe === "B"
                          ? "bg-blue-500/20"
                          : "bg-amber-500/20"
                    }
                  />
                ),
              },
              {
                id: "acumulado",
                header: "% Acum.",
                kind: "percent",
                value: (cli) => cli.percentualAcumulado,
                exportValue: (cli) => formatarPercentual(cli.percentualAcumulado, 1),
                cell: (cli) => (
                  <span className="font-semibold text-primary">
                    {formatarPercentual(cli.percentualAcumulado, 1)}
                  </span>
                ),
              },
            ]}
          />
        </div>
      </div>
      ) : visao === "frequencia" ? (<div>
        <VisaoFrequenciaClientes
          relatorio={frequencia}
          busca={busca}
          classe={classe}
          contexto={contexto}
          periodoAnterior={periodoAnterior}
          onAbrirNotas={abrirAnaliticoDoCliente}
        />
      </div>
      ) : visao === "rfm" ? (<VisaoRfm vendas={vendas} periodo={contexto.periodo} busca={busca}/>) : visao === "analitico" ? (<div>
        <DetalhamentoClientes
          notas={notasFiltradas}
          anteriores={notasAnterioresFiltradas}
          clientes={frequencia.itens}
          contexto={contexto}
          periodoAnterior={intervaloAnterior}
          comparacaoDisponivel={frequencia.comparar}
          selecionados={clientesSelecionados}
          onSelecionados={setClientesSelecionados}
          mes={mesDetalhe}
          onMes={setMesDetalhe}
          janela={janelaDetalhe}
          onJanela={setJanelaDetalhe}
          onVoltar={() => setVisao(origem)}
          rotuloVoltar={
            origem === "frequencia" ? "Voltar à frequência" : "Voltar ao resumo"
          }
        />
      </div>
      ) : null}
    </div>
    </ReportVisaoProvider>
  );
}
