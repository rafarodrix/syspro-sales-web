"use client";

import { prepararPesquisa } from "@/lib/global-search";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarTitulosApi, ErroRelatorioApi, mesmoPeriodo, type RespostaTitulos } from "@/lib/relatorios-client";
import { periodoPadraoTitulos, normalizarDataIso, erroPeriodo } from "@/lib/periodo";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { ReportDiagnostics } from "@/components/relatorios/report-diagnostics";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { Button } from "@/components/ui/button";
import { DateRangeFilter, periodoMesAtual, type Periodo } from "@/components/date-range-filter";
import { FiltroRelatorio } from "@/components/relatorios/filtro-relatorio";
import { FiltrosPopover } from "@/components/ui/filtros-popover";
import { FiltrosAtivos, type FiltroAtivo } from "@/components/ui/filtros-ativos";
import { FeedbackState } from "@/components/feedback-state";
import { StatusRelatorio } from "@/components/relatorios/ui/status-relatorio";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { ReportTable } from "@/components/relatorios/report-table";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { prepararArquivoCsv } from "@/lib/exportar-csv";
import { diaCivilFinanceiro, faixasAging, projetarSaldoVencimentos, rotuloTituloFinanceiro, totaisRecorteTitulos, tituloEmFaixaAging, tituloNoPrazo, type PrazoTitulo, type CategoriaTitulo, type TituloNormalizado } from "@/lib/titulos";

export function TitulosView({
  empresaId,
  categoria,
  periodoInicial,
}: {
  empresaId: string;
  categoria: CategoriaTitulo;
  periodoInicial?: Periodo;
}) {
  const queryClient = useQueryClient();
  const consultaAtiva = useRef<AbortController | null>(null);
  useEffect(() => () => consultaAtiva.current?.abort(), [empresaId, categoria]);
  const [modo, setModo] = useState<"aberto" | "pagos" | "todos">("aberto");
  const [personalizado, setPersonalizado] = useState(Boolean(periodoInicial));
  const [periodo, setPeriodo] = useState<Periodo>(() => periodoInicial ?? periodoMesAtual());
  const [consultado, setConsultado] = useState<Periodo | null>(null);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [naoAutorizada, setNaoAutorizada] = useState(false);
  const [dados, setDados] = useState<RespostaTitulos | null>(null);

  const titulo = categoria === "pagar" ? "Contas a Pagar" : "Contas a Receber";
  const periodoEfetivo = personalizado ? periodo : periodoPadraoTitulos();

  async function consultar(alvo: Periodo = periodo) {
    consultaAtiva.current?.abort();
    const controller = new AbortController();
    consultaAtiva.current = controller;
    const efetivo = personalizado ? alvo : periodoEfetivo;
    setLoading(true);
    setErro(null);
    setNaoAutorizada(false);
    try {
      const json = await buscarTitulosApi(empresaId,efetivo,categoria,modo,{queryClient,signal:controller.signal,forcarAtualizacao:dados?.modo===modo && mesmoPeriodo(dados.periodo,efetivo)});
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setDados(json);
      if (json.modo === "pagos") { setPrazo("todos"); setFaixa(null); }
      setConsultado({inicial:normalizarDataIso(json.periodo.inicial),final:normalizarDataIso(json.periodo.final)});
      toast.success(`${json.itens.length} registro(s) consultado(s) em ${titulo.toLowerCase()}.`);
    } catch (causa) {
      if (controller.signal.aborted || consultaAtiva.current !== controller) return;
      setNaoAutorizada(causa instanceof ErroRelatorioApi && causa.rotaNaoAutorizada);
      setDados(null);
      setConsultado(null);
      setErro(causa instanceof Error ? causa.message : "Erro ao consultar títulos.");
    } finally {
      if (consultaAtiva.current === controller) { consultaAtiva.current = null; setLoading(false); }
    }
  }

  const itens = useMemo(() => dados?.itens ?? [], [dados]);
  const aging = useMemo(() => faixasAging(itens), [itens]);
  const [prazo, setPrazo] = useState<PrazoTitulo>("todos");
  const [forma, setForma] = useState("todas");
  const [faixa, setFaixa] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const hojeIso = diaCivilFinanceiro();
  // Projeção restrita ao conjunto consultado por emissão; base compartilhada.
  const proximos7 = useMemo(() => projetarSaldoVencimentos(itens, hojeIso, 7), [itens, hojeIso]);
  const proximos30 = useMemo(() => projetarSaldoVencimentos(itens, hojeIso, 30), [itens, hojeIso]);
  const formas = useMemo(() => [...new Set(itens.map(item => item.formaPagto).filter((valor): valor is string => Boolean(valor)))].sort((a,b) => a.localeCompare(b,"pt-BR")), [itens]);

  // Quem mais pesa no saldo em aberto.
  const topParticipantes = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const item of itens) {
      if (item.situacao === "baixado" || item.saldo <= 0) continue;
      mapa.set(item.participante, (mapa.get(item.participante) ?? 0) + item.saldo);
    }
    return [...mapa.entries()].filter(([,valor]) => valor > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [itens]);

  const itensVisiveis = useMemo(() => {
    const corresponde = prepararPesquisa(busca);
    return itens.filter((item) => {
      if (forma !== "todas" && (forma === "sem-forma" ? Boolean(item.formaPagto) : item.formaPagto !== forma)) return false;
      if (dados?.modo !== "pagos" && !tituloNoPrazo(item, prazo, hojeIso)) return false;
      if (faixa && !tituloEmFaixaAging(item, faixa)) return false;
      return corresponde([{valor:item.participante},{valor:item.numero,tipo:"codigo"},{valor:item.formaPagto}]);
    });
  }, [busca, faixa, itens, prazo, forma, dados?.modo, hojeIso]);

  const totaisVisiveis = useMemo(() => totaisRecorteTitulos(itensVisiveis), [itensVisiveis]);

  const limparFiltros = () => { setPrazo("todos"); setFaixa(null); setForma("todas"); };
  const filtrosAtivos: FiltroAtivo[] = [
    ...(prazo !== "todos" || faixa ? [{
      rotulo:"Prazo",
      valor: faixa ?? ({
        vencidos:"Vencidos",hoje:"Hoje","7dias":"7 dias","30dias":"30 dias",
        "sem-data":"Sem vencimento","saldo-zero":"Saldo zero","parcial":"Parcial",
      } as Record<string,string>)[prazo] ?? prazo,
      onRemover:() => { setPrazo("todos"); setFaixa(null); },
    }] : []),
    ...(forma !== "todas" ? [{rotulo:"Forma",valor:forma === "sem-forma" ? "Não informada" : forma,onRemover:() => setForma("todas")}] : []),
  ];

  function exportar() {
    if (!itensVisiveis.length) {
      toast.error("Nada para exportar.");
      return;
    }
    return prepararArquivoCsv(
      `${categoria}-${(dados?.empresaNome ?? "empresa").replace(/[^\w-]+/g, "-").toLowerCase()}-${consultado?.inicial ?? ""}-a-${consultado?.final ?? ""}`,
      [
        "Empresa",
        "Participante",
        "Título",
        "Emissão",
        "Vencimento",
        "Baixa",
        "Valor",
        "Acréscimo",
        "Desconto",
        "Valor baixado (inclusive haver)",
        "Saldo",
        "Situação",
        "Dias de atraso",
        "Forma de pagamento",
      ],
      itensVisiveis.map((item) => [
        item.empresaNome,
        item.participante,
        item.numero,
        item.emissao ?? "",
        item.vencimento ?? "",
        item.baixa ?? "",
        item.valor,
        item.acrescimo,
        item.desconto,
        item.valorPago,
        item.saldo,
        item.situacao,
        item.diasAtraso,
        item.formaPagto ?? "",
      ]),
    );

  }

  return (
    <ReportVisaoProvider><div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3">
        <PageHeader
          titulo={titulo}
          meta={dados && consultado ? `${dados.empresaNome} · Emissões de ${formatarDataInputParaBR(consultado.inicial)} a ${formatarDataInputParaBR(consultado.final)}` : "Títulos por emissão · saldos e baixas do Syspro"}
        />

        <SearchToolbar recolherMobile filtros={<>
          <FiltroRelatorio
            rotulo="Situação da consulta"
            valor={modo}
            largura="w-full sm:w-36"
            opcoes={[
              { valor: "aberto", rotulo: "Em aberto" },
              { valor: "pagos", rotulo: "Baixas" },
              { valor: "todos", rotulo: "Todos" },
            ]}
            onChange={(valor) => { setModo(valor as "aberto" | "pagos" | "todos"); setPrazo("todos"); setFaixa(null); setForma("todas"); }}
          />
          <FiltrosPopover rotulo={personalizado ? "Emissão: personalizado" : "Emissão: ±6 meses"} ativos={personalizado ? 1 : 0}>
            <p className="text-xs font-medium text-muted-foreground">Período de emissão da API</p>
            <FiltroRelatorio
              rotulo="Janela de emissão"
              valor={personalizado ? "personalizado" : "padrao"}
              largura="w-full"
              opcoes={[
                {valor:"padrao",rotulo:"Janela padrão · ±6 meses"},
                {valor:"personalizado",rotulo:"Escolher datas"},
              ]}
              onChange={valor => setPersonalizado(valor === "personalizado")}
            />
            {personalizado && <DateRangeFilter
              value={periodo}
              onChange={setPeriodo}
              loading={loading}
              compact
              persistirCookie={false}
            />}
            <p className="text-xs text-muted-foreground">A consulta usa a data de emissão. Os vencimentos são analisados apenas dentro desse período.</p>
          </FiltrosPopover>
          <Button size="sm" type="button" className="min-h-11 sm:min-h-9" disabled={loading || (personalizado && Boolean(erroPeriodo(periodo)))} onClick={() => consultar()}>
            {loading ? "Consultando..." : "Consultar"}
          </Button>
        </>} />
      </div>

      {!loading && dados && (dados.modo !== modo || !mesmoPeriodo(dados.periodo,periodoEfetivo)) && <p role="status" className="text-xs text-muted-foreground">Filtros alterados. Consulte para atualizar os resultados.</p>}
      {erro ? (
        <FeedbackState
          variant={naoAutorizada ? "unavailable" : "error"}
          title={naoAutorizada ? "Rota ainda não liberada no Syspro" : "Não foi possível consultar"}
          description={erro}
          onRetry={naoAutorizada ? undefined : () => consultar()}
        />
      ) : null}

      {loading ? (
        <FeedbackState variant="loading" title="Consultando títulos" />
      ) : dados ? (
        <>
          <MetricsStrip layout="relatorio"
            itens={dados.modo === "pagos" ? [
              {rotulo: "Valores das linhas", valor: formatarMoeda(dados.resumo.valorTotal), definicao: "Soma do valor de cada registro de baixa antes da operação; não é o valor original de títulos únicos."},
              {rotulo: "Valor das baixas", valor: formatarMoeda(dados.resumo.valorPago), definicao: "Soma do valor de baixa informado pelo Syspro; pode incluir haver, não equivale necessariamente à entrada de caixa."},
              {rotulo: "Baixas", valor: formatarNumero(dados.resumo.quantidade, 0), definicao: "Quantidade de registros de baixa; um título pode aparecer mais de uma vez."},
              {rotulo: "Participantes", valor: formatarNumero(dados.resumo.participantes, 0), definicao: "Participantes distintos no período consultado."},
            ] : [
              {
                rotulo: "Vence em 7 dias",
                valor: formatarMoeda(proximos7.valor),
                detalhe: `${formatarNumero(proximos7.quantidade, 0)} registros · até 30 dias: ${formatarMoeda(proximos30.valor)}`,
                attention: false,
                definicao: "Saldo ainda aberto com vencimento entre hoje e os próximos 7 dias, apenas dos títulos emitidos no período consultado. Não é o fluxo de caixa completo.",
              },
              {
                rotulo: "Em aberto",
                valor: formatarMoeda(dados.resumo.emAberto),
                detalhe: `${formatarNumero(dados.resumo.quantidadeVencidos, 0)} vencido(s)`,
                definicao: "Saldo dos títulos sem baixa (valor + acréscimo − desconto − pago).",
                attention: dados.resumo.emAberto > 0 && dados.resumo.vencido > 0,
              },
              {
                rotulo: "Vencido",
                valor: formatarMoeda(dados.resumo.vencido),
                detalhe: `atraso médio ${formatarNumero(dados.resumo.atrasoMedioDias, 0)} dia(s)`,
                definicao:
                  "Saldo em aberto com vencimento anterior a hoje. O atraso médio é ponderado pelo valor.",
                attention: dados.resumo.vencido > 0,
              },
              {
                rotulo: "A vencer",
                valor: formatarMoeda(dados.resumo.aVencer),
                detalhe: dados.resumo.proximoVencimento
                  ? `próximo ${formatarDataInputParaBR(dados.resumo.proximoVencimento)}`
                  : undefined,
                definicao: "Saldo em aberto com vencimento hoje ou à frente. Registros sem vencimento são apresentados separadamente.",
              },
            ]}
          />

          <p className="text-xs text-muted-foreground" title="Indicadores de vencimento são estimativas limitadas a títulos emitidos no período consultado. As baixas registradas, inclusive parciais, não comprovam quitação integral do documento.">Emissões consultadas · Projeção parcial · Baixa não comprova quitação.</p>
          <ReportBarraVisao><h2 className="titulo-secao">{dados.modo === "pagos" ? "Baixas registradas" : "Títulos e saldos"}</h2></ReportBarraVisao>
          <DataFilterBar
            busca={busca}
            onBuscaChange={setBusca}
            placeholder="Buscar participante, documento ou forma..."
          >
            <FiltrosPopover
              ativos={Number(prazo !== "todos" || faixa !== null) + Number(forma !== "todas")}
              rotulo="Filtros"
            >
              {dados.modo !== "pagos" && <>
                <p className="text-xs font-medium text-muted-foreground">Situação e vencimento</p>
                <FiltroRelatorio
                  rotulo="Situação e vencimento"
                  valor={faixa ? "faixa:" + faixa : prazo}
                  largura="w-full"
                  opcoes={[
                    {valor:"todos",rotulo:"Todos"},
                    {valor:"vencidos",rotulo:"Vencidos"},
                    {valor:"hoje",rotulo:"Vence hoje"},
                    {valor:"7dias",rotulo:"Próximos 7 dias"},
                    {valor:"30dias",rotulo:"Próximos 30 dias"},
                    {valor:"sem-data",rotulo:"Sem vencimento"},
                    {valor:"saldo-zero",rotulo:"Saldo zero sem baixa"},
                    {valor:"parcial",rotulo:"Parcial informado"},
                    ...aging.filter(item => item.quantidade > 0 || faixa === item.rotulo)
                      .map(item => ({valor:"faixa:" + item.rotulo,rotulo:item.rotulo + " · " + formatarNumero(item.quantidade,0)})),
                  ]}
                  onChange={valor => {
                    if (valor.startsWith("faixa:")) { setFaixa(valor.slice(6)); setPrazo("todos"); }
                    else { setPrazo(valor as PrazoTitulo); setFaixa(null); }
                  }}
                />
              </>}
              <p className="text-xs font-medium text-muted-foreground">Forma</p>
              <FiltroRelatorio
                rotulo="Forma de pagamento ou baixa"
                valor={forma}
                largura="w-full"
                opcoes={[
                  {valor:"todas",rotulo:"Todas"},
                  {valor:"sem-forma",rotulo:"Não informada"},
                  ...formas.map(valor => ({valor,rotulo:valor})),
                ]}
                onChange={setForma}
              />
            </FiltrosPopover>
          </DataFilterBar>
          <FiltrosAtivos filtros={filtrosAtivos} onLimparTodos={limparFiltros} />
          <p role="status" aria-live="polite" className="text-xs text-muted-foreground">
            {formatarNumero(itensVisiveis.length,0)} de {formatarNumero(itens.length,0)} registros
            {" · "}{dados.modo === "pagos" ? "Baixas" : "Saldo"}: <span className="font-semibold tabular-nums text-foreground">{formatarMoeda(dados.modo === "pagos" ? totaisVisiveis.baixado : totaisVisiveis.saldo)}</span>
          </p>
          <ReportTable<TituloNormalizado> listaDisponivel
            label="títulos"
            caption={`${titulo}: registros por data de emissão, com vencimentos e baixas exibidos separadamente`}
            preferenceId={`titulos:${categoria}:${empresaId}`}
            controlesTabela
            stickyFirst
            data={itensVisiveis}
            ordenacaoInicial={dados.modo === "pagos" ? {id:"baixa",descending:true} : {id:"vencimento",descending:false}}
            rowKey={(item, index) => `${item.empresaCodigo}-${item.numero}-${item.vencimento ?? ""}-${item.baixa ?? "aberto"}-${index}`}
            resumo={() => ({
              label: `${formatarNumero(itensVisiveis.length, 0)} registro(s)`,
              itens: dados.modo === "pagos"
                ? [
                    { rotulo: "Valor das linhas", valor: formatarMoeda(totaisVisiveis.valor) },
                    { rotulo: "Valor baixado", valor: formatarMoeda(totaisVisiveis.baixado) },
                  ]
                : [
                    { rotulo: "Saldo aberto", valor: formatarMoeda(totaisVisiveis.saldo) },
                    { rotulo: "Valor baixado", valor: formatarMoeda(totaisVisiveis.baixado) },
                    { rotulo: "Valor das linhas", valor: formatarMoeda(totaisVisiveis.valor) },
                  ],
            })}
            exportacao={{titulo,contexto:{empresaNome:dados.empresaNome,quantidadeEmpresas:1,periodo:dados.periodo}}}
            exportObservacoes="Indicadores usam todo o universo consultado; tabela e rodapé usam os filtros locais. Período de emissão. Uma baixa pode ser parcial e gerar várias linhas para o mesmo título. A projeção usa apenas saldos em aberto do recorte; sem identificador de lote/parcela não comprova quitação. Valores informados pelo Syspro."
            exportExtras={[{id:"titulos-csv-completo",titulo:"CSV completo de títulos",descricao:"Campos específicos, todas as linhas filtradas",prepararArquivo:async()=>exportar()}]}
            hiddenColumnIds={dados.modo === "pagos" ? ["emissao","forma","acrescimo","desconto"] : ["emissao","baixa","forma","acrescimo","desconto"]}
            columns={[
              {
                id: "participante",
                header: <>Participante</>,
                kind: "name",
                value: (item) => item.participante,
                cell: (item) => <span className="text-xs font-medium">{item.participante}</span>,
              },
              {
                id: "numero",
                header: <>Documento</>,
                kind: "name",
                value: (item) => item.numero,
                cell: (item) => <span className="font-mono text-xs">{item.numero}</span>,
              },
              {
                id: "emissao",
                header: <>Emissão</>,
                kind: "date",
                value: (item) => item.emissao,
                cell: (item) => <span className="text-xs">{item.emissao ? formatarDataInputParaBR(item.emissao) : "—"}</span>,
              },
              {
                id: "vencimento",
                header: <>Vencimento</>,
                kind: "date",
                value: (item) => item.vencimento,
                cell: (item) => <span className="text-xs">{item.vencimento ? formatarDataInputParaBR(item.vencimento) : "—"}</span>,
              },
              {
                id: "baixa",
                header: <>Baixa</>,
                kind: "date",
                value: (item) => item.baixa,
                cell: (item) => <span className="text-xs">{item.baixa ? formatarDataInputParaBR(item.baixa) : "—"}</span>,
              },
              {
                id: "valor",
                header: <>Valor na linha</>,
                kind: "currency",
                value: (item) => item.valor,
                cell: (item) => <>{formatarMoeda(item.valor)}</>,
              },
              {
                id: "acrescimo",
                header: <>Acréscimos</>,
                kind: "currency",
                value: (item) => item.acrescimo,
                cell: (item) => <>{formatarMoeda(item.acrescimo)}</>,
              },
              {
                id: "desconto",
                header: <>Descontos</>,
                kind: "currency",
                value: (item) => item.desconto,
                cell: (item) => <>{formatarMoeda(item.desconto)}</>,
              },
              {
                id: "pago",
                header: <>Valor baixado</>,
                kind: "currency",
                value: (item) => item.valorPago,
                cell: (item) => <>{formatarMoeda(item.valorPago)}</>,
              },
              {
                id: "saldo",
                header: <>Saldo aberto</>,
                kind: "currency",
                value: (item) => item.saldo,
                cell: (item) => <span className="font-semibold tabular-nums">{formatarMoeda(item.saldo)}</span>,
              },
              {
                id: "situacao",
                header: <>Situação</>,
                kind: "name",
                value: (item) => item.situacao,
                cell: (item) => (
                  <span
                    className={
                      item.situacao === "baixado"
                        ? "text-xs font-semibold text-positivo"
                        : item.situacao === "vencido"
                          ? "text-xs font-semibold text-negativo"
                          : "text-xs text-muted-foreground"
                    }
                  >
                    {rotuloTituloFinanceiro(item, hojeIso)}
                  </span>
                ),
              },
              {
                id: "forma",
                header: <>Forma</>,
                kind: "name",
                value: (item) => item.formaPagto ?? "",
                cell: (item) => <span className="text-xs text-muted-foreground">{item.formaPagto ?? "—"}</span>,
              },
            ]}
          />

          {dados.modo !== "pagos" && dados.resumo.quantidadeSemVencimento > 0 && <p className="text-xs text-muted-foreground">{formatarNumero(dados.resumo.quantidadeSemVencimento,0)} registros sem vencimento representam {formatarMoeda(dados.resumo.semVencimento)} de saldo fora da projeção.</p>}
          {dados.modo !== "pagos" && <ReportDiagnostics tema="Universo consultado, antes dos filtros locais" metricas={[
            {label:"Registros",value:formatarNumero(dados.resumo.quantidade,0),detail:formatarNumero(dados.resumo.participantes,0)+" participante(s)",definicao:"Quantidade de linhas retornadas; um mesmo documento pode aparecer mais de uma vez."},
            {label:"Soma das linhas",value:formatarMoeda(dados.resumo.valorTotal),detail:"baixas "+formatarMoeda(dados.resumo.valorPago),definicao:"Soma do valor de cada linha retornada; baixas parciais repetem o valor remanescente antes de cada baixa. Não representa o valor original de títulos únicos."},
          ]}>
            {topParticipantes.length > 0 && <section className="space-y-2 border-t border-linha pt-3">
              <h3 className="titulo-secao">Maiores saldos em aberto</h3>
              <ul className="divide-y divide-linha">
                {topParticipantes.map(([nome, valor]) => (
                  <li key={nome} className="flex min-w-0 flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0 break-words">{nome}</span>
                    <span className="font-semibold tabular-nums">{formatarMoeda(valor)}</span>
                  </li>
                ))}
              </ul>
            </section>}
          </ReportDiagnostics>}
          <StatusRelatorio
            itens={[
              {
                rotulo: "Universo",
                valor: `${formatarNumero(dados.itens.length, 0)} registro(s) · ${dados.empresaNome}`,
                definicao: "Títulos devolvidos pela API de exportação para a empresa selecionada.",
              },
              {
                rotulo: "Consulta",
                valor: new Date(dados.consultadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
              },
              ...(dados.avisoEmpresa
                ? [
                    {
                      rotulo: "Atenção",
                      valor: "base devolveu outra empresa_codigo",
                      destaque: true,
                      definicao:
                        "O Syspro retornou registros com empresa_codigo diferente da empresa selecionada. Os dados foram exibidos para não deixar a tela vazia — confira se a filial está correta no cadastro da empresa.",
                    },
                  ]
                : []),
              ...(dados.ignoradosPorEmpresa > 0
                ? [
                    {
                      rotulo: "Descartados",
                      valor: `${formatarNumero(dados.ignoradosPorEmpresa, 0)} de outra empresa`,
                      destaque: true,
                      definicao:
                        "Registros devolvidos com empresa_codigo diferente da selecionada foram descartados para não misturar dados entre empresas.",
                    },
                  ]
                : []),
            ]}
          />
        </>
      ) : !erro ? <FeedbackState variant="empty" title="Consulte os títulos" description="Selecione a situação e o período para consultar." /> : null}
    </div></ReportVisaoProvider>
  );
}
