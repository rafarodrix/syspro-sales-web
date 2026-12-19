"use client";

import { prepararPesquisa } from "@/lib/global-search";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { buscarTitulosApi, ErroRelatorioApi, mesmoPeriodo, type RespostaTitulos } from "@/lib/relatorios-client";
import { periodoPadraoTitulos, normalizarDataIso } from "@/lib/periodo";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { ReportDiagnostics } from "@/components/relatorios/report-diagnostics";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { DataFilterBar } from "@/components/data-filter-bar";
import { Button } from "@/components/ui/button";
import { DateRangeFilter, periodoMesAtual, type Periodo } from "@/components/date-range-filter";
import { FiltroRelatorio } from "@/components/relatorios/filtro-relatorio";
import { FeedbackState } from "@/components/feedback-state";
import { StatusRelatorio } from "@/components/relatorios/ui/status-relatorio";
import { ReportBarraVisao, ReportVisaoProvider } from "./relatorios/report-barra";
import { ReportTable } from "@/components/relatorios/report-table";
import { SearchToolbar } from "@/components/ui/search-toolbar";
import { formatarDataInputParaBR } from "@/lib/vendas";
import { formatarMoeda, formatarNumero } from "@/lib/formatters";
import { prepararArquivoCsv } from "@/lib/exportar-csv";
import { diaCivilFinanceiro, faixasAging, rotuloTituloFinanceiro, type CategoriaTitulo, type TituloNormalizado } from "@/lib/titulos";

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
  const [prazo, setPrazo] = useState<"todos" | "vencidos" | "hoje" | "7dias" | "30dias" | "sem-data" | "saldo-zero" | "parcial">("todos");
  const [forma, setForma] = useState("todas");
  const [faixa, setFaixa] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  const hojeIso = diaCivilFinanceiro();
  const adicionarDias = (dias: number) => {
    const data = new Date(hojeIso + "T12:00:00Z");
    data.setUTCDate(data.getUTCDate() + dias);
    return data.toISOString().slice(0, 10);
  };
  // Inclui o dia de hoje: janelas de 7 e 30 dias civis.
  const seteDias = adicionarDias(6);
  const trintaDias = adicionarDias(29);
  // Saldos dos registros emitidos no período consultado, não previsão integral de caixa.
  const proximos7 = useMemo(() => itens.filter(item =>
    item.situacao !== "baixado" && item.saldo > 0 && item.vencimento &&
    item.vencimento >= hojeIso && item.vencimento <= seteDias,
  ).reduce((acc, item) => ({valor: acc.valor + item.saldo, quantidade: acc.quantidade + 1}), {valor:0,quantidade:0}), [itens,hojeIso,seteDias]);
  const proximos30 = useMemo(() => itens.filter(item =>
    item.situacao !== "baixado" && item.vencimento &&
    item.vencimento >= hojeIso && item.vencimento <= trintaDias,
  ).reduce((total,item) => total + item.saldo,0), [itens,hojeIso,trintaDias]);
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
      if (dados?.modo !== "pagos") {
        if (prazo === "vencidos" && (item.situacao !== "vencido" || item.saldo <= 0)) return false;
        if (prazo === "sem-data" && (item.situacao === "baixado" || item.saldo <= 0 || item.vencimento)) return false;
        if (prazo === "saldo-zero" && (item.situacao === "baixado" || item.saldo > 0)) return false;
        if (prazo === "parcial" && (item.situacao === "baixado" || item.saldo <= 0 || item.valorPago <= 0)) return false;
        if (prazo === "hoje" && (item.situacao === "baixado" || item.saldo <= 0 || item.vencimento !== hojeIso)) return false;
        if (prazo === "7dias" && (item.situacao === "baixado" || item.saldo <= 0 || !item.vencimento || item.vencimento < hojeIso || item.vencimento > seteDias)) return false;
        if (prazo === "30dias" && (item.situacao === "baixado" || item.saldo <= 0 || !item.vencimento || item.vencimento < hojeIso || item.vencimento > trintaDias)) return false;
      }
      if (faixa) {
        const dias = item.diasAtraso;
        const emFaixa =
          faixa === "Sem vencimento"
            ? item.situacao !== "baixado" && item.saldo > 0 && !item.vencimento
            : faixa === "A vencer"
            ? item.situacao === "aberto" && item.saldo > 0 && Boolean(item.vencimento)
            : item.situacao === "vencido" && item.saldo > 0 &&
              (faixa === "0 a 30 dias" ? dias <= 30
                : faixa === "31 a 60 dias" ? dias > 30 && dias <= 60
                  : faixa === "61 a 90 dias" ? dias > 60 && dias <= 90
                    : dias > 90);
        if (!emFaixa) return false;
      }
      return corresponde([{valor:item.participante},{valor:item.numero,tipo:"codigo"},{valor:item.formaPagto}]);
    });
  }, [busca, faixa, itens, prazo, forma, dados?.modo, hojeIso, seteDias, trintaDias]);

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
            rotulo="Situação dos títulos"
            valor={modo}
            largura="w-52"
            opcoes={[
              { valor: "aberto", rotulo: "Em aberto (inclusive sem vencimento)" },
              { valor: "pagos", rotulo: "Baixas registradas (inclusive parciais)" },
              { valor: "todos", rotulo: "Todos" },
            ]}
            onChange={(valor) => { setModo(valor as "aberto" | "pagos" | "todos"); setPrazo("todos"); setFaixa(null); setForma("todas"); }}
          />
          <Button
            type="button"
            size="sm"
            variant={personalizado ? "secondary" : "outline"}
            className="min-h-11 sm:min-h-9 text-xs"
            aria-pressed={personalizado}
            onClick={() => setPersonalizado((atual) => !atual)}
          >
            {personalizado ? "Período personalizado" : "Escolher período"}
          </Button>
          {personalizado ? (
            <DateRangeFilter
              value={periodo}
              onChange={setPeriodo}
              onConsultar={consultar}
              loading={loading}
            />
          ) : (
            <Button size="sm" type="button" className="min-h-11 sm:min-h-9" disabled={loading} onClick={() => consultar()}>
              {loading ? "Consultando..." : "Consultar"}
            </Button>
          )}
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
                detalhe: `${formatarNumero(proximos7.quantidade, 0)} registros · até 30 dias: ${formatarMoeda(proximos30)}`,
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

          <p className="text-xs leading-relaxed text-muted-foreground">Base: títulos emitidos no período consultado. A projeção considera apenas saldos desses registros, não todo o fluxo de caixa. Baixas parciais podem aparecer em linhas separadas e não comprovam quitação do documento.</p>
          <ReportBarraVisao><h2 className="titulo-secao">{dados.modo === "pagos" ? "Baixas de títulos emitidos no período" : "Saldos por vencimento dos títulos emitidos no período"}</h2></ReportBarraVisao>
          {dados.modo !== "pagos" && aging.some(item => item.quantidade > 0) && <div className="flex max-w-full flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 sm:flex-wrap sm:overflow-visible" role="group" aria-label="Faixas de vencimento">
            <Button
              type="button"
              size="sm"
              variant={faixa === null && prazo === "todos" ? "secondary" : "ghost"}
              aria-pressed={faixa === null && prazo === "todos"}
              className="min-h-11 shrink-0 sm:min-h-8 text-xs"
              onClick={() => { setFaixa(null); setPrazo("todos"); }}
            >
              Todas as faixas
            </Button>
            {aging.filter(faixaItem => faixaItem.quantidade > 0 || faixa === faixaItem.rotulo).map((faixaItem) => (
              <Button
                key={faixaItem.rotulo}
                type="button"
                size="sm"
                variant={faixa === faixaItem.rotulo ? "secondary" : "ghost"}
                aria-pressed={faixa === faixaItem.rotulo}
                className="min-h-11 shrink-0 sm:min-h-8 gap-2 text-xs"
                title={`${faixaItem.quantidade} registro(s) · filtrar a tabela por ${faixaItem.rotulo}` }
                onClick={() => { setPrazo("todos"); setFaixa((atual) => (atual === faixaItem.rotulo ? null : faixaItem.rotulo)); }}
              >
                <span>{faixaItem.rotulo}</span>
                <span className="font-mono font-bold">{formatarMoeda(faixaItem.valor)}</span>
              </Button>
            ))}
          </div>}

          <DataFilterBar
              busca={busca}
              onBuscaChange={setBusca}
              placeholder="Buscar participante, documento ou forma..."
              temFiltrosAtivos={prazo !== "todos" || forma !== "todas" || faixa !== null}
              onLimpar={() => { setBusca(""); setPrazo("todos"); setForma("todas"); setFaixa(null); }}
            >
              {dados.modo !== "pagos" && <FiltroRelatorio
                rotulo="Situação e vencimento"
                valor={prazo}
                largura="w-full sm:w-44"
                opcoes={[
                  {valor:"todos",rotulo:"Todos os prazos"},
                  {valor:"vencidos",rotulo:"Vencidos"},
                  {valor:"hoje",rotulo:"Vence hoje"},
                  {valor:"7dias",rotulo:"Próximos 7 dias"},
                  {valor:"30dias",rotulo:"Próximos 30 dias"},
                  {valor:"sem-data",rotulo:"Sem vencimento"},
                  {valor:"saldo-zero",rotulo:"Saldo zero sem baixa"},
                  {valor:"parcial",rotulo:"Pagamento parcial informado"},
                ]}
                onChange={valor => { setPrazo(valor as typeof prazo); setFaixa(null); }}
              />}
              <FiltroRelatorio
                rotulo="Forma de pagamento ou baixa"
                valor={forma}
                largura="w-full sm:w-44"
                opcoes={[
                  {valor:"todas",rotulo:"Todas as formas"},
                  {valor:"sem-forma",rotulo:"Sem forma informada"},
                  ...formas.map(valor => ({valor,rotulo:valor})),
                ]}
                onChange={setForma}
              />
          </DataFilterBar>

          <p role="status" aria-live="polite" className="text-xs text-muted-foreground">{formatarNumero(itensVisiveis.length,0)} de {formatarNumero(itens.length,0)} registros visíveis · saldo no recorte: <span className="font-semibold tabular-nums text-foreground">{formatarMoeda(itensVisiveis.reduce((total,item) => total + item.saldo,0))}</span>. Indicadores acima consideram o universo consultado, antes dos filtros locais.</p>
          <ReportTable<TituloNormalizado> listaDisponivel
            label="títulos"
            caption={`${titulo}: registros por data de emissão, com vencimentos e baixas exibidos separadamente`}
            preferenceId={`titulos:${categoria}:${empresaId}`}
            controlesTabela
            stickyFirst
            data={itensVisiveis}
            ordenacaoInicial={dados.modo === "pagos" ? {id:"baixa",descending:true} : {id:"vencimento",descending:false}}
            rowKey={(item, index) => `${item.empresaCodigo}-${item.numero}-${item.vencimento ?? ""}-${item.baixa ?? "aberto"}-${index}`}
            resumo={() => {
              const total = itensVisiveis.reduce(
                (acc, item) => ({
                  valor: acc.valor + item.valor,
                  pago: acc.pago + item.valorPago,
                  saldo: acc.saldo + item.saldo,
                }),
                { valor: 0, pago: 0, saldo: 0 },
              );
              return {
                label: `${formatarNumero(itensVisiveis.length, 0)} registro(s)`,
                itens: [
                  { rotulo: "Valor das linhas", valor: formatarMoeda(total.valor) },
                  { rotulo: "Baixas", valor: formatarMoeda(total.pago) },
                  { rotulo: "Saldo", valor: formatarMoeda(total.saldo) },
                ],
              };
            }}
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
