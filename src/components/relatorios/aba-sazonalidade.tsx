import { useReportViewPreference } from "./use-report-view-preference";
import { ReportIndicators } from "./report-indicators";
import type { Periodo } from "@/lib/periodo";
import { Button } from "@/components/ui/button";
import { SeletorMultiplo } from "./seletor-multiplo";
import { ReportTable, type ReportColumn } from "./report-table";
import { useState } from "react";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import { ReportBarraVisao, ReportVisaoProvider } from "./report-barra";
import { FiltroRelatorio } from "./filtro-relatorio";

type AgrupamentoSazonalidade = "dia" | "dia-semana" | "quinzena" | "mes";

const NOMES_DIAS = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
];

/** AAAA-MM → "mmm/aa" (ex.: 2026-11 → nov/26). */
function formatarMes(mes: string): string {
  const [ano, numeroMes] = mes.split("-");
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const indice = Number(numeroMes) - 1;
  return `${nomes[indice] ?? mes}/${ano.slice(2)}`;
}

interface ItemSazonalidadeBase {
  pedidos: number;
  ticketMedio: number;
  faturamento: number;
  valorBruto?: number;
  acrescimos?: number;
  descontos?: number;
  percentual: number;
  custoReposicao: number;
  lucroBruto: number;
  margemBruta: number;
  faturamentoComCusto: number;
  coberturaCusto: number;
  ocorrencias?: number;
  faturamentoMedioPorOcorrencia?: number;
  pedidosMediosPorOcorrencia?: number;
}

interface AbaSazonalidadeProps {
  periodo: Periodo;
  relatorioSazonalidade: {
    porDiaSemana: Array<ItemSazonalidadeBase & { dia: string }>;
    porMesDiaSemana?: Array<ItemSazonalidadeBase & { dia: string; mes: string }>;
    porQuinzena: Array<ItemSazonalidadeBase & { quinzena: string }>;
  };
  relatorioEvolucao: {
    diario: ItemEvolucao[];
    mensal: ItemEvolucao[];
  };
}

interface ItemEvolucao extends ItemSazonalidadeBase {
  periodo: string;
  descontos: number;
}

const moeda = (valor: number | undefined) => formatarMoeda(valor ?? 0);

/**
 * Escada financeira padrão (ERP): pedidos → bruto → deduções → líquido →
 * custo → lucro → margem. A mesma ordem vale para dia, mês, quinzena e dia
 * da semana, para que a leitura seja sempre a mesma.
 */
function colunasFinanceiras<T extends ItemSazonalidadeBase>(): ReportColumn<T>[] {
  return [
    {
      id: "pedidos",
      className: "px-2",
      header: <>Pedidos</>,
      kind: "number",
      value: (linha) => linha.pedidos,
      cell: (linha) => <>{formatarNumero(linha.pedidos, 0)}</>,
    },
    {
      id: "ticketMedio",
      className: "px-2",
      header: <>Ticket médio</>,
      kind: "currency",
      value: (linha) => linha.ticketMedio,
      cell: (linha) => <>{formatarMoeda(linha.ticketMedio)}</>,
    },
    {
      id: "valorBruto",
      className: "px-2",
      header: <span title="Quantidade × preço unitário">Bruto</span>,
      kind: "currency",
      value: (linha) => linha.valorBruto ?? 0,
      cell: (linha) => <>{moeda(linha.valorBruto)}</>,
    },
    {
      id: "descontos",
      className: "px-2",
      header: <>Descontos</>,
      kind: "currency",
      value: (linha) => linha.descontos ?? 0,
      cell: (linha) => (
        <span className="text-muted-foreground">{moeda(linha.descontos)}</span>
      ),
    },
    {
      id: "acrescimos",
      className: "px-2",
      header: <>Acréscimos</>,
      kind: "currency",
      value: (linha) => linha.acrescimos ?? 0,
      cell: (linha) => <>{moeda(linha.acrescimos)}</>,
    },
    {
      id: "comercial",
      className: "px-2",
      header: <span title="Bruto − descontos + acréscimos (valor da nota, sem tributos)">Comercial</span>,
      kind: "currency",
      value: (linha) =>
        (linha.valorBruto ?? 0) - (linha.descontos ?? 0) + (linha.acrescimos ?? 0),
      cell: (linha) => (
        <>
          {formatarMoeda(
            (linha.valorBruto ?? 0) - (linha.descontos ?? 0) + (linha.acrescimos ?? 0),
          )}
        </>
      ),
    },
    {
      id: "faturamento",
      className: "px-2",
      header: (
        <span title="Total líquido informado pelo Syspro (após tributos/retenções)">
          Líquido
        </span>
      ),
      kind: "currency",
      value: (linha) => linha.faturamento,
      cell: (linha) => (
        <span className="font-medium">{formatarMoeda(linha.faturamento)}</span>
      ),
    },
    {
      id: "custoReposicao",
      className: "px-2",
      header: <span title="Custo de reposição × quantidade">Custo</span>,
      kind: "currency",
      value: (linha) => linha.custoReposicao,
      cell: (linha) => <>{formatarMoeda(linha.custoReposicao)}</>,
    },
    {
      id: "lucroBruto",
      className: "px-2",
      header: <>Lucro</>,
      kind: "currency",
      value: (linha) => linha.coberturaCusto > 0 ? linha.lucroBruto : null,
      cell: (linha) => (
        <span className={linha.lucroBruto < 0 ? "font-medium text-negativo" : ""}>
          {linha.coberturaCusto > 0 ? formatarMoeda(linha.lucroBruto) : "—"}
        </span>
      ),
    },
    {
      id: "margemBruta",
      className: "px-2",
      header: <span title="Lucro sobre o valor líquido dos itens com custo">Margem</span>,
      kind: "percent",
      value: (linha) => linha.faturamentoComCusto > 0 ? linha.margemBruta : null,
      cell: (linha) => {
        if (linha.faturamentoComCusto <= 0) return <span title="Sem receita com custo válido">—</span>;
        const cobertura = linha.coberturaCusto;
        const parcial = cobertura < 95;
        return (
          <span
            className={parcial ? "text-muted-foreground" : undefined}
            title={
              parcial
                ? `Margem calculada sobre ${formatarPercentual(cobertura, 0)} do valor com custo — os demais itens não têm custo confiável`
                : "Lucro sobre o valor líquido dos itens com custo"
            }
          >
            {formatarPercentual(linha.margemBruta, 1)}
            {parcial ? <sup className="ml-0.5 text-[length:var(--texto-2xs)]">*</sup> : null}
          </span>
        );
      },
    },
  ];
}

function resumoSazonalidade<T extends ItemSazonalidadeBase>(linhas: T[], label: string) {
  const soma = (campo: (linha: T) => number) =>
    linhas.reduce((total, linha) => total + campo(linha), 0);
  const liquido = soma((linha) => linha.faturamento);
  const comCusto = soma((linha) => linha.faturamentoComCusto);
  const custo = soma((linha) => linha.custoReposicao);
  const lucro = comCusto - custo;
  return {
    label,
    itens: [
      { rotulo: "Pedidos", valor: formatarNumero(soma((linha) => linha.pedidos), 0) },
      { rotulo: "Bruto", valor: formatarMoeda(soma((linha) => linha.valorBruto ?? 0)) },
      { rotulo: "Descontos", valor: formatarMoeda(soma((linha) => linha.descontos ?? 0)) },
      { rotulo: "Acréscimos", valor: formatarMoeda(soma((linha) => linha.acrescimos ?? 0)) },
      {
        rotulo: "Comercial",
        valor: formatarMoeda(
          soma((linha) => (linha.valorBruto ?? 0) - (linha.descontos ?? 0) + (linha.acrescimos ?? 0)),
        ),
      },
      { rotulo: "Líquido", valor: formatarMoeda(liquido) },
      { rotulo: "Custo repos.", valor: formatarMoeda(custo) },
      { rotulo: "Lucro", valor: comCusto > 0 ? formatarMoeda(lucro) : "—" },
      {
        rotulo: "Margem",
        valor: comCusto > 0 ? formatarPercentual((lucro / comCusto) * 100, 1) : "—",
      },
      {
        rotulo: "Cobertura de custo",
        valor: liquido > 0 ? formatarPercentual((comCusto / liquido) * 100, 0) : "—",
      },
    ],
  };
}

function TabelaSazonalidade({
  itens,
  rotulo,
  dimensao,
  normalizarOcorrencia = false,
}: {
  itens: Array<ItemSazonalidadeBase & { rotulo: string }>;
  rotulo: string;
  dimensao: "mes-dia" | "dia-semana" | "quinzena";
  normalizarOcorrencia?: boolean;
}) {
  return (
    <ReportTable preencherAltura
      caption={`Sazonalidade por ${rotulo.toLowerCase()}`}
      preferenceId={`sazonalidade-${dimensao}`}
      legacyPreferenceId={{ "mes-dia": "Sazonalidade por mês · dia", "dia-semana": "Sazonalidade por dia da semana", quinzena: "Sazonalidade por quinzena" }[dimensao]}
              hiddenColumnIds={["valorBruto","descontos","acrescimos","comercial","custoReposicao"]}
      data={itens}
      rowKey={(item) => item.rotulo}
      resumo={(linhas) =>
        resumoSazonalidade(
          linhas,
          `${formatarNumero(linhas.length, 0)} ${rotulo.toLowerCase()}`,
        )
      }
      columns={[
        {
          id: "rotulo",
          header: <>{rotulo}</>,
          kind: "name",
          className: "min-w-[180px]",
          value: (item) => item.rotulo,
          cell: (item) => <span className="font-medium">{item.rotulo}</span>,
        },
        ...(normalizarOcorrencia
          ? [
              {
                id: "ocorrencias",
                header: <span title="Quantas vezes esse dia ocorreu no período">Ocorr.</span>,
                kind: "number" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.ocorrencias ?? 0,
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <span className="text-muted-foreground">
                    {formatarNumero(item.ocorrencias ?? 0, 0)}
                  </span>
                ),
              },
              {
                id: "porOcorrencia",
                header: (
                  <span title="Faturamento médio por ocorrência deste dia">Média/ocorr.</span>
                ),
                kind: "currency" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.faturamentoMedioPorOcorrencia ?? 0,
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <>{formatarMoeda(item.faturamentoMedioPorOcorrencia ?? 0)}</>
                ),
              },
            ]
          : []),
        ...colunasFinanceiras<ItemSazonalidadeBase & { rotulo: string }>(),
      ]}
    />
  );
}

function TabelaEvolucao({
  itens,
  rotulo,
  mensal,
}: {
  itens: ItemEvolucao[];
  rotulo: string;
  mensal: boolean;
}) {
  return (
    <ReportTable preencherAltura
      caption={mensal ? "Evolução mensal" : "Evolução diária"}
      preferenceId={mensal ? "sazonalidade-evolucao-mensal" : "sazonalidade-evolucao-diaria"}
      legacyPreferenceId={mensal ? "Evolução mensal" : "Evolução diária"}
      hiddenColumnIds={["valorBruto","descontos","acrescimos","comercial","custoReposicao"]}
      data={itens}
      rowKey={(item) => item.periodo}
      resumo={(linhas) =>
        resumoSazonalidade(
          linhas,
          `${formatarNumero(linhas.length, 0)} ${mensal ? "meses" : "dias"}`,
        )
      }
      columns={[
        {
          id: "periodo",
          header: <>{rotulo}</>,
          kind: "name",
          className: "min-w-[120px]",
          value: (item) => item.periodo,
          cell: (item) => (
            <span className="font-medium">
              {mensal
                ? `${item.periodo.slice(5, 7)}/${item.periodo.slice(0, 4)}`
                : item.periodo.split("-").reverse().join("/")}
            </span>
          ),
        },
        ...colunasFinanceiras<ItemEvolucao>(),
      ]}
    />
  );
}

export function AbaSazonalidade({
  relatorioSazonalidade,
  relatorioEvolucao,
}: AbaSazonalidadeProps) {
  const [agrupamento,,setAgrupamento,agrupamentoPronto] = useReportViewPreference<AgrupamentoSazonalidade>("agrupamento",["dia","dia-semana","quinzena","mes"],"dia");
  const [diasSemana, setDiasSemana] = useState<string[]>([]);
  const [detalharMes, setDetalharMes] = useState(false);

  const filtraDia = (rotuloDia: string) =>
    diasSemana.length === 0 || diasSemana.includes(rotuloDia);

  const porDiaSemana = relatorioSazonalidade.porDiaSemana
    .filter((item) => filtraDia(item.dia))
    .map(({ dia, ...item }) => ({ ...item, rotulo: dia }));

  const porQuinzena = relatorioSazonalidade.porQuinzena.map(({ quinzena, ...item }) => ({
    ...item,
    rotulo: quinzena,
  }));

  const evolucaoDiaria = relatorioEvolucao.diario.filter((item) => {
    if (diasSemana.length === 0) return true;
    const data = new Date(`${item.periodo}T00:00:00Z`);
    // getUTCDay(): 0 = domingo. NOMES_DIAS começa em segunda.
    return filtraDia(NOMES_DIAS[(data.getUTCDay() + 6) % 7]);
  });

  const porMesDiaSemana = (relatorioSazonalidade.porMesDiaSemana ?? [])
    .filter((item) => filtraDia(item.dia))
    .map(({ mes, dia, ...item }) => ({ ...item, rotulo: `${formatarMes(mes)} · ${dia}` }));

  const usaDiasSemana = agrupamento === "dia" || agrupamento === "dia-semana";
  const porOcorrencia = agrupamento === "dia-semana";
  const recorte = agrupamento === "dia" ? evolucaoDiaria.map(i=>({...i,rotulo:i.periodo.split("-").reverse().join("/")})) : agrupamento === "mes" ? relatorioEvolucao.mensal.map(i=>({...i,rotulo:formatarMes(i.periodo)})) : agrupamento === "quinzena" ? porQuinzena : detalharMes ? porMesDiaSemana : porDiaSemana;
  const valorRanking = (i: ItemSazonalidadeBase) => porOcorrencia ? i.faturamentoMedioPorOcorrencia ?? 0 : i.faturamento;
  const melhor = recorte.reduce<typeof recorte[number] | undefined>((maior,i)=>valorRanking(i)>0 && (!maior || valorRanking(i)>valorRanking(maior)) ? i : maior, undefined);

  return (
    <ReportVisaoProvider>
      <div className="flex min-w-0 flex-col gap-4 lg:flex-1">
        <ReportBarraVisao
          controlesDireita={
            <>
              {usaDiasSemana ? (
                <div className="w-56">
                  <SeletorMultiplo
                    valores={NOMES_DIAS}
                    selecionados={diasSemana}
                    onChange={setDiasSemana}
                    rotulo="Dias da semana"
                    todosRotulo="Todos os dias"
                    pluralRotulo="dias"
                    limiteVisivel={7}
                  />
                </div>
              ) : null}
              {agrupamento === "dia-semana" ? (
                <Button
                  type="button"
                  size="sm"
                  variant={detalharMes ? "secondary" : "outline"}
                  className="min-h-11 sm:min-h-9 any-pointer-coarse:min-h-11 text-xs"
                  aria-pressed={detalharMes}
                  onClick={() => setDetalharMes((atual) => !atual)}
                >
                  Por mês
                </Button>
              ) : null}
            </>
          }
        >
          <FiltroRelatorio
            rotulo="Agrupar por"
            pronto={agrupamentoPronto}
            largura="w-40"
            valor={agrupamento}
            opcoes={[
              { valor: "dia", rotulo: "Dia" },
              { valor: "dia-semana", rotulo: "Dia da semana" },
              { valor: "quinzena", rotulo: "Quinzena" },
              { valor: "mes", rotulo: "Mês" },
            ]}
            onChange={(valor) => {setAgrupamento(valor as AgrupamentoSazonalidade); if (valor !== "dia" && valor !== "dia-semana") setDiasSemana([]); if (valor !== "dia-semana") setDetalharMes(false);}}
          />
        </ReportBarraVisao>
        <ReportIndicators itens={[
          {rotulo:"Faturamento do recorte",valor:formatarMoeda(recorte.reduce((soma,i)=>soma+i.faturamento,0)),definicao:"Faturamento das linhas do agrupamento e filtros escolhidos."},
          {rotulo:agrupamento==="dia" ? "Melhor dia" : agrupamento==="mes" ? "Melhor mês" : agrupamento==="quinzena" ? "Melhor quinzena" : "Melhor dia da semana",valor:melhor?.rotulo ?? "—",tipo:"texto",detalhe:melhor ? formatarMoeda(valorRanking(melhor))+(porOcorrencia ? " por ocorrência" : "") : undefined,definicao:porOcorrencia ? "Maior faturamento médio por ocorrência de dia da semana no recorte." : "Maior faturamento positivo no agrupamento escolhido."},
          {rotulo:"Períodos com vendas",valor:formatarNumero(recorte.filter(i=>i.faturamento>0).length,0),definicao:"Quantidade de grupos temporais com faturamento positivo no recorte."},
        ]}/>
        {agrupamento === "dia" ? (
          <TabelaEvolucao itens={evolucaoDiaria} rotulo="Emissão" mensal={false} />
        ) : null}

        {agrupamento === "mes" ? (
          <TabelaEvolucao itens={relatorioEvolucao.mensal} rotulo="Mês" mensal />
        ) : null}

        {agrupamento === "dia-semana" ? (
          detalharMes ? (
            <TabelaSazonalidade dimensao="mes-dia" itens={porMesDiaSemana} rotulo="Mês · dia" normalizarOcorrencia />
          ) : (
            <TabelaSazonalidade
              itens={porDiaSemana}
              dimensao="dia-semana"
              rotulo="Dia da semana"
              normalizarOcorrencia
            />
          )
        ) : null}

        {agrupamento === "quinzena" ? (
          <TabelaSazonalidade dimensao="quinzena" itens={porQuinzena} rotulo="Quinzena" />
        ) : null}
      </div>
    </ReportVisaoProvider>
  );
}
