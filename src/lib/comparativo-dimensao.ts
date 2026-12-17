/**
 * Comparativo de uma dimensão de vendas (departamento, UF, cidade, forma de pagamento)
 * entre o período atual e o período anterior equivalente.
 *
 * Responde a duas perguntas que a tabela simples não responde:
 * 1) quem cresceu/caiu em valor;
 * 2) quem ganhou ou perdeu participação dentro do total (mix).
 */

export type MetricaComparativa = "quantidade" | "pedidos" | "ticket" | "lucro" | "margem" | "cobertura";
export type MetricasComparativas = Partial<Record<MetricaComparativa, number | null>>;
export function compararMetrica(atual: number | null, anterior: number | null) {
  const delta = atual === null || anterior === null ? null : atual - anterior;
  return { atual, anterior, delta, percentual: delta !== null && anterior !== null && anterior > 0 ? delta / anterior * 100 : null };
}

export interface ItemDimensaoFaturamento {
  nome: string;
  chave?: string;
  faturamento: number;
  metricas?: MetricasComparativas;
  faturamentoComCusto?: number;
  documentos?: readonly string[];
}

export interface LinhaComparativoDimensao {
  chave: string;
  nome: string;
  atual: number;
  anterior: number;
  variacaoValor: number;
  /** null quando não havia faturamento no período anterior (item novo). */
  variacaoPercentual: number | null;
  participacaoAtual: number;
  participacaoAnterior: number;
  /** Variação da participação em pontos percentuais. */
  variacaoParticipacao: number;
  novo: boolean;
  semMovimentoAtual: boolean;
  metricasAtuais?: MetricasComparativas;
  metricasAnteriores?: MetricasComparativas;
  baseAtual?: ItemDimensaoFaturamento[];
  baseAnterior?: ItemDimensaoFaturamento[];
}

export type OrdenacaoComparativo =
  | "impacto"
  | "crescimento"
  | "queda"
  | "participacao"
  | "faturamento";

export const ORDENACOES_COMPARATIVO: { valor: OrdenacaoComparativo; rotulo: string }[] = [
  { valor: "impacto", rotulo: "Maior impacto no total" },
  { valor: "crescimento", rotulo: "Maior crescimento (%)" },
  { valor: "queda", rotulo: "Maior queda (%)" },
  { valor: "participacao", rotulo: "Maior ganho de participação" },
  { valor: "faturamento", rotulo: "Maior faturamento" },
];

function normalizarChave(nome: string): string {
  return nome.trim().toLowerCase();
}

export function compararDimensao(
  atual: ItemDimensaoFaturamento[],
  anterior: ItemDimensaoFaturamento[],
): LinhaComparativoDimensao[] {
  const totalAtual = atual.reduce((soma, item) => soma + item.faturamento, 0);
  const totalAnterior = anterior.reduce((soma, item) => soma + item.faturamento, 0);

  const mapa = new Map<string, { chave: string; nome: string; atual: number; anterior: number; presenteAtual: boolean; presenteAnterior: boolean; metricasAtuais?: MetricasComparativas; metricasAnteriores?: MetricasComparativas; baseAtual: ItemDimensaoFaturamento[]; baseAnterior: ItemDimensaoFaturamento[] }>();

  for (const item of atual) {
    const chave = item.chave ?? normalizarChave(item.nome);
    if (!chave) continue;
    const registro = mapa.get(chave) ?? { chave, nome: item.nome, atual: 0, anterior: 0, presenteAtual: false, presenteAnterior: false, metricasAtuais: undefined, metricasAnteriores: undefined, baseAtual: [], baseAnterior: [] };
    registro.baseAtual.push(item);
    registro.metricasAtuais = registro.presenteAtual ? undefined : item.metricas;
    registro.atual += item.faturamento;
    registro.presenteAtual = true;
    mapa.set(chave, registro);
  }

  for (const item of anterior) {
    const chave = item.chave ?? normalizarChave(item.nome);
    if (!chave) continue;
    const registro = mapa.get(chave) ?? { chave, nome: item.nome, atual: 0, anterior: 0, presenteAtual: false, presenteAnterior: false, metricasAtuais: undefined, metricasAnteriores: undefined, baseAtual: [], baseAnterior: [] };
    registro.baseAnterior.push(item);
    registro.metricasAnteriores = registro.presenteAnterior ? undefined : item.metricas;
    registro.anterior += item.faturamento;
    registro.presenteAnterior = true;
    mapa.set(chave, registro);
  }

  return [...mapa.values()].map((registro) => {
    const variacaoValor = registro.atual - registro.anterior;
    const participacaoAtual = totalAtual > 0 ? (registro.atual / totalAtual) * 100 : 0;
    const participacaoAnterior = totalAnterior > 0 ? (registro.anterior / totalAnterior) * 100 : 0;
    return {
      baseAtual: registro.baseAtual,
      baseAnterior: registro.baseAnterior,
      metricasAtuais: registro.metricasAtuais,
      metricasAnteriores: registro.metricasAnteriores,
      chave: registro.chave,
      nome: registro.nome,
      atual: registro.atual,
      anterior: registro.anterior,
      variacaoValor,
      variacaoPercentual:
        registro.anterior > 0 ? (variacaoValor / registro.anterior) * 100 : null,
      participacaoAtual,
      participacaoAnterior,
      variacaoParticipacao: participacaoAtual - participacaoAnterior,
      novo: !registro.presenteAnterior && registro.presenteAtual,
      semMovimentoAtual: !registro.presenteAtual && registro.presenteAnterior,
    };
  });
}

export function ordenarComparativo(
  linhas: LinhaComparativoDimensao[],
  ordenacao: OrdenacaoComparativo,
): LinhaComparativoDimensao[] {
  const copia = [...linhas];
  // Itens sem base no período anterior ficam sempre no fim das ordens por percentual.
  const percentual = (linha: LinhaComparativoDimensao): number | null => linha.variacaoPercentual;
  const porPercentual = (
    a: LinhaComparativoDimensao,
    b: LinhaComparativoDimensao,
    direcao: 1 | -1,
  ) => {
    const pa = percentual(a);
    const pb = percentual(b);
    if (pa === null && pb === null) return b.variacaoValor - a.variacaoValor;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return direcao * (pa - pb) || direcao * (a.variacaoValor - b.variacaoValor);
  };

  switch (ordenacao) {
    case "crescimento":
      return copia.sort((a, b) => porPercentual(a, b, -1));
    case "queda":
      return copia
        .filter((linha) => linha.variacaoValor < 0)
        .sort((a, b) => porPercentual(a, b, 1));
    case "participacao":
      return copia.sort((a, b) => b.variacaoParticipacao - a.variacaoParticipacao);
    case "faturamento":
      return copia.sort((a, b) => b.atual - a.atual);
    case "impacto":
    default:
      return copia.sort((a, b) => Math.abs(b.variacaoValor) - Math.abs(a.variacaoValor));
  }
}

export interface ResumoComparativoDimensao {
  totalAtual: number;
  totalAnterior: number;
  variacaoTotal: number;
  cresceram: number;
  cairam: number;
  novos: number;
  /** Dimensão que mais contribuiu positivamente no total. */
  maiorAlta?: LinhaComparativoDimensao;
  /** Dimensão que mais contribuiu negativamente no total. */
  maiorQueda?: LinhaComparativoDimensao;
}

export function resumirComparativo(linhas: LinhaComparativoDimensao[]): ResumoComparativoDimensao {
  const comVariacao = linhas.filter((linha) => linha.variacaoValor !== 0);
  const totalAtual = linhas.reduce((soma, linha) => soma + linha.atual, 0);
  const totalAnterior = linhas.reduce((soma, linha) => soma + linha.anterior, 0);
  const altas = comVariacao.filter((linha) => linha.variacaoValor > 0);
  const quedas = comVariacao.filter((linha) => linha.variacaoValor < 0);

  return {
    totalAtual,
    totalAnterior,
    variacaoTotal: totalAtual - totalAnterior,
    cresceram: altas.length,
    cairam: quedas.length,
    novos: linhas.filter((linha) => linha.novo).length,
    maiorAlta: [...altas].sort((a, b) => b.variacaoValor - a.variacaoValor)[0],
    maiorQueda: [...quedas].sort((a, b) => a.variacaoValor - b.variacaoValor)[0],
  };
}

/** Totais não aditivos: só calcula quando a base original necessária está disponível.
 * Documentos são deduplicados pela identidade comercial, nunca pela soma dos grupos.
 */
export function resumirMetricasComparativas(itens: readonly ItemDimensaoFaturamento[]) {
  const faturamento = itens.reduce((s,i)=>s+i.faturamento,0);
  const custosCompletos = itens.length > 0 && itens.every(i=>typeof i.faturamentoComCusto==="number" && Number.isFinite(i.faturamentoComCusto));
  const coberto = custosCompletos ? itens.reduce((s,i)=>s+i.faturamentoComCusto!,0) : null;
  const lucro = coberto!==null && coberto>0 && itens.every(i=>i.faturamentoComCusto===0 || (typeof i.metricas?.lucro==="number" && Number.isFinite(i.metricas.lucro))) ? itens.reduce((s,i)=>s+(i.faturamentoComCusto===0?0:i.metricas!.lucro!),0) : null;
  const pedidos = itens.every(i=>Array.isArray(i.documentos)) ? new Set(itens.flatMap(i=>i.documentos!)).size : null;
  return {faturamento, lucro, margem:lucro!==null && coberto!==null && coberto>0 ? lucro/coberto*100:null,cobertura:coberto!==null && faturamento>0?coberto/faturamento*100:null,pedidos,ticket:pedidos!==null&&pedidos>0?faturamento/pedidos:null};
}

/** Seleciona a identidade comercial uma única vez; mantém ambos os lados do par.
 * A elegibilidade pode vir de qualquer período (pesquisa ou classe).
 */
export function filtrarParesComparativos<T>(atual: readonly T[], anterior: readonly T[], chave: (item:T)=>string, corresponde:(item:T)=>boolean) {
  const ids=new Set([...atual,...anterior].filter(corresponde).map(chave));
  return {atual:atual.filter(i=>ids.has(chave(i))),anterior:anterior.filter(i=>ids.has(chave(i)))};
}
export function correspondePesquisaComparativa(busca:string, ...campos:(string|null|undefined)[]) {
  const normalizar=(v:string)=>v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").trim();
  const termos=normalizar(busca).split(/\s+/).filter(Boolean);
  const base=normalizar(campos.filter(Boolean).join(" "));
  return termos.every(t=>base.includes(t));
}
