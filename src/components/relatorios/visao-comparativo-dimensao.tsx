"use client";

import { useMemo, useState, useEffect } from "react";
import { ReportTable, type ReportColumn } from "./report-table";
import { FiltroRelatorio } from "./filtro-relatorio";
import { Badge } from "@/components/ui/badge";
import { useReportContext } from "./report-context";
import { MetricsStrip } from "@/components/analytics/metrics-strip";
import { formatarMoeda, formatarNumero, formatarPercentual } from "@/lib/formatters";
import {
  compararDimensao,
  compararMetrica,
  type MetricaComparativa,
  type LinhaComparativoDimensao,
  ordenarComparativo,
  resumirComparativo,
  resumirMetricasComparativas,
  ORDENACOES_COMPARATIVO,
  type ItemDimensaoFaturamento,
  type OrdenacaoComparativo,
} from "@/lib/comparativo-dimensao";

export function dimensaoComercial(item: { nome:string; chave?:string; empresaNome?:string; faturamento:number; pedidos:number; ticketMedio:number; coberturaCusto:number; faturamentoComCusto?:number; documentos?:readonly string[]; lucroBruto:number; margemBruta:number }): ItemDimensaoFaturamento {
  return {
    chave:item.chave,
    nome:[item.nome,item.empresaNome].filter(Boolean).join(" · "),
    faturamento:item.faturamento,
    faturamentoComCusto:item.faturamentoComCusto,
    documentos:item.documentos,
    metricas:{cobertura:item.coberturaCusto,pedidos:item.pedidos,ticket:item.pedidos>0?item.ticketMedio:null,lucro:item.coberturaCusto>0?item.lucroBruto:null,margem:item.coberturaCusto>0?item.margemBruta:null},
  };
}

interface VisaoComparativoDimensaoProps {
  /** Rótulo da dimensão comparada (Departamento, UF, Forma de pagamento...). */
  rotuloDimensao: string;
  itensAtuais: ItemDimensaoFaturamento[];
  itensAnteriores: ItemDimensaoFaturamento[];
  rotuloPeriodoAnterior?: string;
  /**
   * Comparação disponível? Quando falso, a visão explica que ainda não há
   * período anterior consultado, em vez de mostrar uma tabela vazia.
   */
  comparacaoDisponivel: boolean;
  metricas?: MetricaComparativa[];
}

/**
 * Comparativo de uma dimensão de vendas contra o período anterior equivalente.
 * Mostra crescimento em valor, variação percentual e mudança de participação
 * (mix) — o que a tabela de participação simples não responde.
 */
export function VisaoComparativoDimensao({
  rotuloDimensao,
  itensAtuais,
  itensAnteriores,
  rotuloPeriodoAnterior,
  comparacaoDisponivel,
  metricas = [],
}: VisaoComparativoDimensaoProps) {
  const [ordenacao, setOrdenacao] = useState<OrdenacaoComparativo>("impacto");

  const linhas = useMemo(
    () => compararDimensao(itensAtuais, itensAnteriores),
    [itensAtuais, itensAnteriores],
  );
  const ordenadas = useMemo(() => ordenarComparativo(linhas, ordenacao), [linhas, ordenacao]);
  const resumo = useMemo(() => resumirComparativo(ordenadas), [ordenadas]);

  const [metrica, setMetrica] = useState<MetricaComparativa | "faturamento">("faturamento");
  const contexto = useReportContext();
  const chavePreferencia = contexto ? `syspro:comparativo:${contexto.preferenceScope}:${rotuloDimensao}` : null;
  useEffect(()=>{if(!chavePreferencia)return;try{const p=JSON.parse(localStorage.getItem(chavePreferencia)??"{}");setOrdenacao(ORDENACOES_COMPARATIVO.some(i=>i.valor===p.ordenacao)?p.ordenacao:"impacto");setMetrica(["quantidade","pedidos","ticket","lucro","margem","cobertura","faturamento"].includes(p.metrica)?p.metrica:"faturamento");}catch{setOrdenacao("impacto");setMetrica("faturamento");}},[chavePreferencia]);
  const salvar = (o:OrdenacaoComparativo,m:MetricaComparativa|"faturamento")=>{try{if(chavePreferencia)localStorage.setItem(chavePreferencia,JSON.stringify({ordenacao:o,metrica:m}));}catch{/* storage unavailable */}};
  const disponiveis = itensAtuais.some(i=>i.metricas?.cobertura!=null)||itensAnteriores.some(i=>i.metricas?.cobertura!=null) ? [...new Set<MetricaComparativa>([...metricas,"cobertura"])] : metricas;
  const ativa = metrica !== "faturamento" && disponiveis.includes(metrica) ? metrica : null;
  const totalA = useMemo(()=>resumirMetricasComparativas(ordenadas.flatMap(i=>i.baseAtual??[])),[ordenadas]);
  const totalB = useMemo(()=>resumirMetricasComparativas(ordenadas.flatMap(i=>i.baseAnterior??[])),[ordenadas]);
  const rotulos: Record<MetricaComparativa, string> = { quantidade:"Quantidade", pedidos:"Pedidos / NF", ticket:"Ticket médio", lucro:"Lucro bruto", margem:"Margem", cobertura:"Cobertura de custos" };
  const colunasExtras: ReportColumn<LinhaComparativoDimensao>[] = ativa ? (() => {
    const tipo = ativa === "margem" || ativa === "cobertura" ? "percent" : ativa === "quantidade" || ativa === "pedidos" ? "number" : "currency";
    const formato = (v: number | null) => v === null ? "—" : tipo === "percent" ? formatarPercentual(v,1) : tipo === "number" ? formatarNumero(v, ativa === "pedidos" ? 0 : 2) : formatarMoeda(v);
    const valores = (l: LinhaComparativoDimensao) => compararMetrica(l.metricasAtuais?.[ativa] ?? null,l.metricasAnteriores?.[ativa] ?? null);
    return [
      {id:ativa+"Atual",header:rotulos[ativa]+" atual",kind:tipo,value:l=>valores(l).atual,cell:l=>formato(valores(l).atual)},
      {id:ativa+"Anterior",header:rotulos[ativa]+" anterior",kind:tipo,value:l=>valores(l).anterior,cell:l=>formato(valores(l).anterior)},
      {id:ativa+"Delta",header:rotulos[ativa]+((ativa==="margem"||ativa==="cobertura")?" Δ (p.p.)":" Δ"),kind:(ativa==="margem"||ativa==="cobertura")?"number":tipo,value:l=>valores(l).delta,cell:l=>(ativa==="margem"||ativa==="cobertura")&&valores(l).delta!==null?formatarNumero(valores(l).delta!,1)+" p.p.":formato(valores(l).delta)},
    ];
  })() : [];

  if (!comparacaoDisponivel) {
    return (
      <p className="text-sm text-muted-foreground">
        Selecione um período de comparação para ver o que cresceu, o que caiu e como mudou o mix de{" "}
        {rotuloDimensao.toLowerCase()}.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <MetricsStrip
        itens={[
          {
            rotulo: "Faturamento do recorte",
            valor: formatarMoeda(resumo.totalAtual),
            detalhe: `anterior: ${formatarMoeda(resumo.totalAnterior)}`,
            definicao: "Faturamento das linhas exibidas, após os filtros comparativos.",
          },
          {
            rotulo: "Variação total",
            valor: formatarMoeda(resumo.variacaoTotal),
            detalhe:
              resumo.totalAnterior > 0
                ? `${formatarPercentual((resumo.variacaoTotal / resumo.totalAnterior) * 100, 1)} vs período anterior`
                : undefined,
            attention: resumo.variacaoTotal < 0,
            definicao: "Diferença de faturamento entre o período atual e o anterior.",
          },
          {
            rotulo: "Cresceram",
            valor: formatarNumero(resumo.cresceram, 0),
            detalhe: `${formatarNumero(resumo.cairam, 0)} caíram · ${formatarNumero(resumo.novos, 0)} novos`,
            definicao:
              "Quantidade de dimensões com faturamento maior que no período anterior (inclui as que não existiam antes).",
          },
          {
            rotulo: "Maior alta",
            valor: resumo.maiorAlta?.nome ?? "—",
            detalhe: resumo.maiorAlta ? formatarMoeda(resumo.maiorAlta.variacaoValor) : undefined,
            definicao: "Dimensão que mais somou faturamento no período atual.",
          },
          {
            rotulo: "Maior queda",
            valor: resumo.maiorQueda?.nome ?? "—",
            detalhe: resumo.maiorQueda ? formatarMoeda(resumo.maiorQueda.variacaoValor) : undefined,
            attention: Boolean(resumo.maiorQueda),
            definicao: "Dimensão que mais perdeu faturamento em relação ao período anterior.",
          },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        {disponiveis.length > 0 && <FiltroRelatorio rotulo="Métrica adicional" valor={ativa ?? "faturamento"} opcoes={[{valor:"faturamento",rotulo:"Somente faturamento"},...disponiveis.map(m=>({valor:m,rotulo:rotulos[m]}))]} onChange={v=>{const m=v as MetricaComparativa|"faturamento";setMetrica(m);salvar(ordenacao,m);}}/>}
        <FiltroRelatorio
          rotulo="Ordenar por"
          valor={ordenacao}
          opcoes={ORDENACOES_COMPARATIVO.map((item) => ({
            valor: item.valor,
            rotulo: item.rotulo,
          }))}
          onChange={(valor) => {const o=valor as OrdenacaoComparativo;setOrdenacao(o);salvar(o,metrica);}}
        />
        <span className="text-xs text-muted-foreground">
          {ordenadas.length} {rotuloDimensao.toLowerCase()}(s)
          {rotuloPeriodoAnterior ? ` · comparado com ${rotuloPeriodoAnterior}` : ""}
        </span>
      </div>

      {(totalA.cobertura!==null || totalB.cobertura!==null) && <p className="text-xs text-muted-foreground">Cobertura de custos do recorte: atual {totalA.cobertura===null?"—":formatarPercentual(totalA.cobertura,1)} · anterior {totalB.cobertura===null?"—":formatarPercentual(totalB.cobertura,1)}. Margem ponderada: {totalA.margem===null?"—":formatarPercentual(totalA.margem,1)} / {totalB.margem===null?"—":formatarPercentual(totalB.margem,1)}.</p>}
      {(totalA.pedidos!==null || totalB.pedidos!==null) && <p className="text-xs text-muted-foreground">Documentos distintos: atual {totalA.pedidos===null?"—":formatarNumero(totalA.pedidos,0)} · anterior {totalB.pedidos===null?"—":formatarNumero(totalB.pedidos,0)}. Ticket médio: {totalA.ticket===null?"—":formatarMoeda(totalA.ticket)} / {totalB.ticket===null?"—":formatarMoeda(totalB.ticket)}.</p>}
      <ReportTable listaDisponivel
        data={ordenadas}
        caption={`Comparativo — ${rotuloDimensao}`}
        preferenceId={`comparativo-${rotuloDimensao}-${ativa ?? "faturamento"}`}
        exportObservacoes={`Período anterior: ${rotuloPeriodoAnterior ?? "ver cabeçalho"}. Totais do recorte filtrado. Participação calculada antes da seleção de quedas. Margens e tickets não são somados; ausência de custo ou base é indicada por traço.`}
        resumo={lista=>{const t=resumirComparativo(lista);return {label:`${lista.length} registros`,itens:[{rotulo:"Atual",valor:formatarMoeda(t.totalAtual)},{rotulo:"Anterior",valor:formatarMoeda(t.totalAnterior)},{rotulo:"Variação",valor:formatarMoeda(t.variacaoTotal)}]};}}
        rowKey={(linha) => linha.chave}
        label={rotuloDimensao.toLowerCase()}
        columns={[
          {
            id: "nome",
            header: <>{rotuloDimensao}</>,
            kind: "name",
            value: (linha) => linha.nome,
            cell: (linha) => (
              <span className="flex items-center gap-2">
                {linha.nome}
                {linha.novo ? <Badge variant="secondary">novo</Badge> : linha.semMovimentoAtual ? <Badge variant="outline">sem movimento atual</Badge> : null}
              </span>
            ),
          },
          {id:"situacao",header:"Situação",value:l=>l.novo?"Só no atual":l.semMovimentoAtual?"Só no anterior":"Nos dois períodos",cell:l=>l.novo?"Só no atual":l.semMovimentoAtual?"Só no anterior":"Nos dois períodos"},
          {
            id: "atual",
            header: <>Faturamento atual</>,
            kind: "currency",
            value: (linha) => linha.atual,
            cell: (linha) => <>{formatarMoeda(linha.atual)}</>,
          },
          {
            id: "anterior",
            header: <>Faturamento anterior</>,
            kind: "currency",
            value: (linha) => linha.anterior,
            cell: (linha) => <>{formatarMoeda(linha.anterior)}</>,
          },
          {
            id: "variacao",
            header: <>Variação</>,
            kind: "currency",
            value: (linha) => linha.variacaoValor,
            cell: (linha) => (
              <span className={linha.variacaoValor<0?"text-negativo":linha.variacaoValor>0?"text-positivo":""}>{formatarMoeda(linha.variacaoValor)}</span>
            ),
          },
          { id: "variacaoPercentual", header: "Variação (%)", kind: "percent", value: linha => linha.variacaoPercentual, cell: linha => linha.variacaoPercentual === null ? "—" : formatarPercentual(linha.variacaoPercentual, 1) },
          ...colunasExtras,
          {
            id: "participacaoAtual",
            header: <>Participação atual</>,
            kind: "percent",
            value: (linha) => linha.participacaoAtual,
            cell: (linha) => <>{formatarPercentual(linha.participacaoAtual, 1)}</>,
          },
          {
            id: "participacaoAnterior",
            header: <>Participação anterior</>,
            kind: "percent",
            value: (linha) => linha.participacaoAnterior,
            cell: (linha) => <>{formatarPercentual(linha.participacaoAnterior, 1)}</>,
          },
          {
            id: "variacaoParticipacao",
            header: <>Δ participação</>,
            kind: "number",
            value: (linha) => linha.variacaoParticipacao,
            cell: (linha) => (
              <span
                className={
                  linha.variacaoParticipacao > 0
                    ? "font-mono text-positivo"
                    : linha.variacaoParticipacao < 0
                      ? "font-mono text-negativo"
                      : "font-mono text-muted-foreground"
                }
              >
                {linha.variacaoParticipacao > 0 ? "+" : ""}
                {formatarNumero(linha.variacaoParticipacao, 1)} p.p.
              </span>
            ),
          },
        ]}
      />

      <p className="text-xs text-muted-foreground">
        Variação compara com o período anterior equivalente. Δ participação é a diferença em pontos
        percentuais do peso da dimensão no faturamento total: positivo significa que ela ganhou espaço
        no mix, mesmo que o valor absoluto tenha caído.
      </p>
    </div>
  );
}
