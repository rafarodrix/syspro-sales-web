"use client";

import { useMemo } from "react";
import { usePresentationPreference } from "@/hooks/use-presentation-preference";
import { scopedPresentationKey } from "@/lib/presentation-preferences";
import { ReportTable, type ReportColumn } from "./report-table";
import { FiltroRelatorio } from "./filtro-relatorio";
import { useReportContext } from "./report-context";
import { ReportIndicators } from "./report-indicators";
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

// Identificadores históricos congelados: não derivar de texto da interface.
type DimensaoComparavel = "cliente" | "vendedor" | "fornecedor" | "marca" | "departamento" | "produto" | "uf" | "cidade" | "pagamento" | "documento";
const DIMENSOES_LEGADAS: Partial<Record<DimensaoComparavel,string>> = {
  cliente: "Cliente", vendedor: "Vendedor", fornecedor: "Fornecedor",
  marca: "Marca", departamento: "Departamento", produto: "Produto", uf: "UF", cidade: "Cidade",
} as const;

interface VisaoComparativoDimensaoProps {
  dimensaoId: DimensaoComparavel;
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
  dimensaoId,
  rotuloDimensao,
  itensAtuais,
  itensAnteriores,
  rotuloPeriodoAnterior,
  comparacaoDisponivel,
  metricas = [],
}: VisaoComparativoDimensaoProps) {
  const contexto = useReportContext();
  const chavePreferencia = contexto ? `syspro:comparativo:v2:${JSON.stringify([contexto.preferenceScope,contexto.contexto.cnpj??"consolidado",contexto.contexto.empresaNome,DIMENSOES_LEGADAS[dimensaoId] ?? dimensaoId])}` : null;
  const serverKey = contexto?.userId ? scopedPresentationKey(contexto.preferenceScope, contexto.userId, "comparativo:" + dimensaoId, contexto.companyIds ?? []) : null;
  const [preferenciaSalva, salvarPreferencia] = usePresentationPreference(contexto?.userId, serverKey, chavePreferencia);
  const { ordenacao, metrica } = useMemo(() => {
    const padrao: { ordenacao: OrdenacaoComparativo; metrica: MetricaComparativa | "faturamento" } = {ordenacao:"impacto",metrica:"faturamento"};
    try {
      const p = JSON.parse(preferenciaSalva ?? "{}");
      return {
        ordenacao: ORDENACOES_COMPARATIVO.some(i=>i.valor===p.ordenacao) ? p.ordenacao as OrdenacaoComparativo : padrao.ordenacao,
        metrica: ["quantidade","pedidos","ticket","lucro","margem","cobertura","faturamento"].includes(p.metrica) ? p.metrica as MetricaComparativa | "faturamento" : padrao.metrica,
      };
    } catch { return padrao; }
  }, [preferenciaSalva]);
  const salvar = (o:OrdenacaoComparativo,m:MetricaComparativa|"faturamento") => salvarPreferencia(JSON.stringify({ordenacao:o,metrica:m}));
  const linhas = useMemo(() => compararDimensao(itensAtuais,itensAnteriores),[itensAtuais,itensAnteriores]);
  const ordenadas = useMemo(() => ordenarComparativo(linhas,ordenacao),[linhas,ordenacao]);
  const resumo = useMemo(() => resumirComparativo(ordenadas),[ordenadas]);
  const disponiveis = itensAtuais.some(i=>i.metricas?.cobertura!=null)||itensAnteriores.some(i=>i.metricas?.cobertura!=null) ? [...new Set<MetricaComparativa>([...metricas,"cobertura"])] : metricas;
  const ativa = metrica !== "faturamento" && disponiveis.includes(metrica) ? metrica : null;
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
    <div className="flex min-w-0 flex-col gap-3 lg:flex-1">
      <ReportIndicators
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
        ]}
      />

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        {disponiveis.length > 0 && <FiltroRelatorio rotulo="Métrica adicional" valor={ativa ?? "faturamento"} opcoes={[{valor:"faturamento",rotulo:"Somente faturamento"},...disponiveis.map(m=>({valor:m,rotulo:rotulos[m]}))]} onChange={v=>{const m=v as MetricaComparativa|"faturamento";salvar(ordenacao,m);}}/>}
        <FiltroRelatorio
          rotulo="Ordenar por"
          valor={ordenacao}
          opcoes={ORDENACOES_COMPARATIVO.map((item) => ({
            valor: item.valor,
            rotulo: item.rotulo,
          }))}
          onChange={(valor) => {const o=valor as OrdenacaoComparativo;salvar(o,metrica);}}
        />
        <span className="text-xs text-muted-foreground">
          {rotuloPeriodoAnterior ? `Comparado com ${rotuloPeriodoAnterior}` : ""}
        </span>
      </div>

      <ReportTable preencherAltura listaDisponivel
        data={ordenadas}
        caption={`Comparativo — ${rotuloDimensao}`}
        preferenceId={`comparativo-${dimensaoId}-${ativa ?? "faturamento"}`}
        legacyPreferenceId={DIMENSOES_LEGADAS[dimensaoId] ? `comparativo-${DIMENSOES_LEGADAS[dimensaoId]}-${ativa ?? "faturamento"}` : undefined}
        exportObservacoes={`Período anterior: ${rotuloPeriodoAnterior ?? "ver cabeçalho"}. Totais do recorte filtrado. Participação calculada antes da seleção de quedas. Margens e tickets não são somados; ausência de custo ou base é indicada por traço.`}
        resumo={lista=>{
          const t=resumirComparativo(lista);
          const a=resumirMetricasComparativas(lista.flatMap(i=>i.baseAtual??[]));
          const b=resumirMetricasComparativas(lista.flatMap(i=>i.baseAnterior??[]));
          const par=(rotulo:string,atual:number|null,anterior:number|null,formatar:(v:number)=>string)=>({rotulo,valor:`${atual===null?"—":formatar(atual)} / ${anterior===null?"—":formatar(anterior)}`});
          const adicionais=[
            par("Documentos (atual / anterior)",a.pedidos,b.pedidos,v=>formatarNumero(v,0)),
            par("Ticket médio (atual / anterior)",a.ticket,b.ticket,formatarMoeda),
            par("Lucro (atual / anterior)",a.lucro,b.lucro,formatarMoeda),
            par("Margem ponderada (atual / anterior)",a.margem,b.margem,v=>formatarPercentual(v,1)),
            par("Cobertura de custos (atual / anterior)",a.cobertura,b.cobertura,v=>formatarPercentual(v,1)),
          ].filter(i=>i.valor!=="— / —");
          return {label:`${lista.length} registros`,itens:[{rotulo:"Atual",valor:formatarMoeda(t.totalAtual)},{rotulo:"Anterior",valor:formatarMoeda(t.totalAnterior)},{rotulo:"Variação",valor:formatarMoeda(t.variacaoTotal)},...adicionais]};
        }}
        rowKey={(linha) => linha.chave}
        label={rotuloDimensao.toLowerCase()}
        columns={[
          {
            id: "nome",
            header: <>{rotuloDimensao}</>,
            kind: "name",
            value: (linha) => linha.nome,
            cell: (linha) => (
              <span className="min-w-0 break-words">
                {linha.nome}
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
