import type { Periodo } from "@/lib/periodo";
import { Button } from "@/components/ui/button";
import { SeletorMultiplo } from "./seletor-multiplo";
import { ReportTable } from "./report-table";
import { useState } from "react";
import {
  formatarMoeda,
  formatarNumero,
  formatarPercentual,
} from "@/lib/formatters";
import { DataBarPercent } from "./data-bar-percent";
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
type MetricaSazonalidade = "faturamento" | "lucro";

interface ItemSazonalidadeBase {
  pedidos: number;
  ticketMedio: number;
  faturamento: number;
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

function TabelaSazonalidade({
  itens,
  rotulo,
  normalizarOcorrencia = false,
}: {
  itens: Array<ItemSazonalidadeBase & { rotulo: string }>;
  rotulo: string;
  normalizarOcorrencia?: boolean;
}) {
  return (
    <ReportTable
      caption={`Sazonalidade por ${rotulo.toLowerCase()}`}
      data={itens}
      rowKey={(item) => item.rotulo}
      columns={[
        {
          id: "rotulo",
          header: <>{rotulo}</>,
          kind: "name",
          value: (item) => item.rotulo,
          cell: (item) => <>{item.rotulo}</>,
        },
        ...(normalizarOcorrencia
          ? [
              {
                id: "ocorrencias",
                header: <>Ocorrências</>,
                kind: "number" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.ocorrencias ?? 0,
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <>{formatarNumero(item.ocorrencias ?? 0, 0)}</>
                ),
              },
              {
                id: "faturamentoMedio",
                header: <>Média / ocorrência</>,
                kind: "currency" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.faturamentoMedioPorOcorrencia ?? 0,
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <>{formatarMoeda(item.faturamentoMedioPorOcorrencia ?? 0)}</>
                ),
              },
              {
                id: "pedidosMedios",
                header: <>Pedidos / ocorrência</>,
                kind: "number" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.pedidosMediosPorOcorrencia ?? 0,
                exportValue: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  formatarNumero(item.pedidosMediosPorOcorrencia ?? 0, 2),
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <>{formatarNumero(item.pedidosMediosPorOcorrencia ?? 0, 2)}</>
                ),
              },
            ]
          : [
              {
                id: "pedidos",
                header: <>Pedidos / NF</>,
                kind: "number" as const,
                value: (item: ItemSazonalidadeBase & { rotulo: string }) =>
                  item.pedidos,
                cell: (item: ItemSazonalidadeBase & { rotulo: string }) => (
                  <>{formatarNumero(item.pedidos, 0)}</>
                ),
              },
            ]),
        {
          id: "ticketMedio",
          header: <>Ticket médio</>,
          kind: "currency",
          value: (item) => item.ticketMedio,
          cell: (item) => <>{formatarMoeda(item.ticketMedio)}</>,
        },
        {
          id: "faturamento",
          header: <>Faturamento</>,
          kind: "currency",
          value: (item) => item.faturamento,
          cell: (item) => <>{formatarMoeda(item.faturamento)}</>,
        },
        {
          id: "lucroBruto",
          header: <>Lucro bruto</>,
          kind: "currency",
          value: (item) => item.lucroBruto,
          cell: (item) => <>{formatarMoeda(item.lucroBruto)}</>,
        },
        {
          id: "margemBruta",
          header: <>Margem</>,
          kind: "percent",
          value: (item) => item.margemBruta,
          cell: (item) => <>{formatarPercentual(item.margemBruta, 1)}</>,
        },
        {
          id: "coberturaCusto",
          header: <>Cobertura custo</>,
          kind: "percent",
          value: (item) => item.coberturaCusto,
          cell: (item) => <>{formatarPercentual(item.coberturaCusto, 1)}</>,
        },
        {
          id: "percentual",
          header: <>Participação</>,
          kind: "percent",
          value: (item) => item.percentual,
          cell: (item) => (
            <>
              <DataBarPercent
                valor={formatarPercentual(item.percentual, 1)}
                percentual={item.percentual}
              />
            </>
          ),
        },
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
    <ReportTable
      caption={mensal ? "Evolução mensal" : "Evolução diária"}
      data={itens}
      rowKey={(item) => item.periodo}
      columns={[
        {
          id: "periodo",
          header: <>{rotulo}</>,
          kind: "name",
          value: (item) => item.periodo,
          cell: (item) => (
            <>
              {mensal
                ? `${item.periodo.slice(5, 7)}/${item.periodo.slice(0, 4)}`
                : item.periodo.split("-").reverse().join("/")}
            </>
          ),
        },
        {
          id: "pedidos",
          header: <>Pedidos / NF</>,
          kind: "number",
          value: (item) => item.pedidos,
          cell: (item) => <>{formatarNumero(item.pedidos, 0)}</>,
        },
        {
          id: "ticketMedio",
          header: <>Ticket médio</>,
          kind: "currency",
          value: (item) => item.ticketMedio,
          cell: (item) => <>{formatarMoeda(item.ticketMedio)}</>,
        },
        {
          id: "descontos",
          header: <>Descontos</>,
          kind: "currency",
          value: (item) => item.descontos,
          cell: (item) => <>{formatarMoeda(item.descontos)}</>,
        },
        {
          id: "faturamento",
          header: <>Faturamento</>,
          kind: "currency",
          value: (item) => item.faturamento,
          cell: (item) => <>{formatarMoeda(item.faturamento)}</>,
        },
        {
          id: "lucroBruto",
          header: <>Lucro bruto</>,
          kind: "currency",
          value: (item) => item.lucroBruto,
          cell: (item) => <>{formatarMoeda(item.lucroBruto)}</>,
        },
        {
          id: "margemBruta",
          header: <>Margem</>,
          kind: "percent",
          value: (item) => item.margemBruta,
          cell: (item) => <>{formatarPercentual(item.margemBruta, 1)}</>,
        },
        {
          id: "coberturaCusto",
          header: <>Cobertura custo</>,
          kind: "percent",
          value: (item) => item.coberturaCusto,
          cell: (item) => <>{formatarPercentual(item.coberturaCusto, 1)}</>,
        },
        {
          id: "percentual",
          header: <>Participação</>,
          kind: "percent",
          value: (item) => item.percentual,
          cell: (item) => (
            <>
              <DataBarPercent
                valor={formatarPercentual(item.percentual, 1)}
                percentual={item.percentual}
              />
            </>
          ),
        },
      ]}
    />
  );
}

export function AbaSazonalidade({
  relatorioSazonalidade,
  relatorioEvolucao,
  periodo,
}: AbaSazonalidadeProps) {
  const [agrupamento, setAgrupamento] = useState<AgrupamentoSazonalidade>("dia");
  const [diasSemana, setDiasSemana] = useState<string[]>([]);
  const [detalharMes, setDetalharMes] = useState(false);
  const [metrica, setMetrica] = useState<MetricaSazonalidade>("faturamento");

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

  return (
    <ReportVisaoProvider>
      <div className="space-y-4">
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
                  className="h-9 text-xs"
                  aria-pressed={detalharMes}
                  onClick={() => setDetalharMes((atual) => !atual)}
                >
                  Por mês
                </Button>
              ) : null}
              <FiltroRelatorio
                rotulo="Métrica do gráfico"
                largura="w-36"
                valor={metrica}
                opcoes={[
                  { valor: "faturamento", rotulo: "Faturamento" },
                  { valor: "lucro", rotulo: "Lucro bruto" },
                ]}
                onChange={(valor) => setMetrica(valor as MetricaSazonalidade)}
              />
            </>
          }
        >
          <FiltroRelatorio
            rotulo="Agrupar por"
            largura="w-40"
            valor={agrupamento}
            opcoes={[
              { valor: "dia", rotulo: "Dia" },
              { valor: "dia-semana", rotulo: "Dia da semana" },
              { valor: "quinzena", rotulo: "Quinzena" },
              { valor: "mes", rotulo: "Mês" },
            ]}
            onChange={(valor) => setAgrupamento(valor as AgrupamentoSazonalidade)}
          />
        </ReportBarraVisao>

        {agrupamento === "dia" ? (
          <TabelaEvolucao itens={evolucaoDiaria} rotulo="Emissão" mensal={false} />
        ) : null}

        {agrupamento === "mes" ? (
          <TabelaEvolucao itens={relatorioEvolucao.mensal} rotulo="Mês" mensal />
        ) : null}

        {agrupamento === "dia-semana" ? (
          detalharMes ? (
            <TabelaSazonalidade itens={porMesDiaSemana} rotulo="Mês · dia" normalizarOcorrencia />
          ) : (
            <TabelaSazonalidade
              itens={porDiaSemana}
              rotulo="Dia da semana"
              normalizarOcorrencia
            />
          )
        ) : null}

        {agrupamento === "quinzena" ? (
          <TabelaSazonalidade itens={porQuinzena} rotulo="Quinzena" />
        ) : null}
      </div>
    </ReportVisaoProvider>
  );
}
