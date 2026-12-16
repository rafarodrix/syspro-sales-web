import { VisaoParticipantes } from "./visao-participantes";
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
import { COLUNAS_ITENS_CLIENTE, indexarContatos, montarItensPorCliente, normalizarNomeCliente } from "@/lib/itens-por-cliente";
import { exportarParaCSV } from "@/lib/exportar-csv";
import { toast } from "sonner";
import { Table2, Users } from "lucide-react";
import { FiltroRelatorio } from "./filtro-relatorio";
import { DataFilterBar } from "@/components/data-filter-bar";

interface AbaClientesProps {
  clientesFiltrados: ItemClienteAnalise[];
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
  const [visao, setVisao] = useState<"sintetico" | "analitico" | "frequencia" | "rfm" | "mix" | "participantes">(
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
    () => new Map(frequencia.itens.map((item) => [item.nome, item])),
    [frequencia],
  );
  const clientesOrdenados = useMemo(
    () =>
      [...clientesFiltrados].sort((a, b) => {
        if (ordem === "ticket") return b.ticketMedio - a.ticketMedio;
        if (ordem === "frequencia")
          return (
            (frequenciaPorNome.get(b.nome)?.diasComCompra ?? -1) -
            (frequenciaPorNome.get(a.nome)?.diasComCompra ?? -1)
          );
        if (ordem === "ultima")
          return (
            frequenciaPorNome.get(b.nome)?.ultimaCompra ?? ""
          ).localeCompare(frequenciaPorNome.get(a.nome)?.ultimaCompra ?? "");
        return b.faturamento - a.faturamento;
      }),
    [clientesFiltrados, ordem, frequenciaPorNome],
  );
  const nomesFiltrados = useMemo(
    () => new Set(clientesFiltrados.map((item) => item.nome)),
    [clientesFiltrados],
  );
  const notasAnterioresFiltradas = useMemo(() => {
    const termo = busca.toLocaleUpperCase("pt-BR").trim();
    return notasAnteriores.filter(
      (nota) =>
        (classe === "todas" || nomesFiltrados.has(nota.cliente)) &&
        (!termo ||
          [nota.cliente, nota.cidade, nota.uf].some((valor) =>
            valor.toLocaleUpperCase("pt-BR").includes(termo),
          )),
    );
  }, [notasAnteriores, nomesFiltrados, classe, busca]);
  const notasFiltradas = useMemo(
    () => notasAgrupadas.filter((item) => nomesFiltrados.has(item.cliente)),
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
        { value: "sintetico", label: "Resumo", icon: LayoutList },
        {
          value: "frequencia",
          label: "Frequência",
          icon: CalendarDays,
        },
        { value: "analitico", label: "Detalhamento", icon: FileText },
        { value: "rfm", label: "RFM", icon: Users },
        { value: "mix", label: "Pagamentos", icon: FileText },
        { value: "participantes", label: "Participantes", icon: Users },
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
      // Código e telefone não vêm na rota de vendas: buscamos no cadastro.
      let contatos: Awaited<ReturnType<typeof indexarContatos>> | undefined;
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
        if (resposta.ok && json.clientes) contatos = indexarContatos(json.clientes);
        else toast.warning(json.error ?? "Cadastro de clientes indisponível: exportando sem telefone.");
      } catch {
        toast.warning("Cadastro de clientes indisponível: exportando sem telefone.");
      }

      const nomes = new Set([...nomesFiltrados].map(normalizarNomeCliente));
      const linhas = montarItensPorCliente(
        vendas.filter((venda) => nomes.has(normalizarNomeCliente(venda.cliente_nome))),
        contatos,
      );
      if (linhas.length === 0) {
        toast.warning("Nenhum item para exportar com os filtros atuais.");
        return;
      }
      const semTelefone = linhas.filter((linha) => !String(linha[2]).trim()).length;
      exportarParaCSV(
        `vendas-por-cliente-itens-${contexto.periodo.inicial}-a-${contexto.periodo.final}`,
        COLUNAS_ITENS_CLIENTE,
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
    <ReportBarraVisao>{seletorVisao}</ReportBarraVisao>
  );

  return (
    <ReportVisaoProvider>
    <div className="flex flex-col gap-4">
      {barraVisao}
      {visao !== "participantes" && <DataFilterBar busca={busca} onBuscaChange={onBuscaChange} placeholder="Pesquisar cliente..." temFiltrosAtivos={Boolean(busca.trim()) || classe !== "todas"} onLimpar={() => { onBuscaChange(""); onClasseChange("todas"); }}>
        {visao !== "rfm" && <FiltroRelatorio rotulo="Classe ABC" valor={classe} onChange={valor => onClasseChange(valor as "todas" | "A" | "B" | "C")} opcoes={["todas", "A", "B", "C"].map(valor => ({valor, rotulo: valor === "todas" ? "Todas as classes" : `Classe ${valor}`}))} />}
        {visao === "sintetico" && <FiltroRelatorio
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

      {visao !== "participantes" && <p className="text-xs text-muted-foreground">Identificação por nome; consumidor genérico fora da frequência.</p>}
      {visao === "participantes" && <VisaoParticipantes vendas={vendas} empresaId={empresaId} contexto={contexto} busca={busca} onBuscaChange={onBuscaChange}/> }

      {visao === "mix" && <VisaoComposicaoVendas vendas={notasFiltradas.flatMap(nota => nota.itens)} visao="clientes" />}
      {visao === "sintetico" ? (<div>
        <div className="flex flex-col gap-3">
          {/* Ranking de clientes no padrão único de relatórios */}
          <ReportTable
            exportExtras={exportExtras}
            data={clientesOrdenados}
            rowKey={(cli) => cli.nome}
            label="clientes"
            caption="Ranking de clientes"
              hiddenColumnIds={["praca","dias-compra","produtosDistintos","descontos","lucroBruto","coberturaCusto","acumulado"]}
            exportObservacoes="Classe e participação calculadas sobre toda a carteira do período. Dias com compra excluem consumidor genérico. Clientes agrupados pelo nome. Acumulado segue o ranking original de faturamento."
            columns={[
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
                    onClick={() => abrirAnaliticoDoCliente(cli.nome)}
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
                value: (cli) => frequenciaPorNome.get(cli.nome)?.diasComCompra ?? null,
                cell: (cli) => <>{frequenciaPorNome.get(cli.nome)?.diasComCompra ?? "—"}</>,
              },
              {
                id: "ultima-compra",
                header: "Última compra",
                kind: "date",
                value: (cli) => frequenciaPorNome.get(cli.nome)?.ultimaCompra ?? null,
                exportValue: (cli) => {
                  const data = frequenciaPorNome.get(cli.nome)?.ultimaCompra;
                  return data ? formatarDataInputParaBR(data) : "—";
                },
                cell: (cli) => {
                  const data = frequenciaPorNome.get(cli.nome)?.ultimaCompra;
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
