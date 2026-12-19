/** Metadata only: existing vendas.ts and metricas-negocio.ts own formulas. */
export type PeriodoAnalitico = { inicial: string; final: string };
export type Cobertura = "complete" | "partial" | "unknown";
export type Observacao = { status: "observed"; value: number } | { status: "missing" | "unavailable"; value: null };
export type SerieAnalitica = {
  metricId: string;
  formulaVersion: string;
  scope: { empresaId: string };
  periodo: PeriodoAnalitico;
  timezone: string;
  coverage: Cobertura;
  points: Array<{ at: string } & Observacao>;
};
export const METRICAS = {
  margemAposEdv: {id:"margemAposEdv",unit:"%",grain:"recorte",formulaVersion:"1",definition:"Lucro após devoluções dividido pela receita líquida com custo de reposição válido.",source:"analise-margens.ts:montarAnaliseMargens"},
  impactoLucroEdv: {id:"impactoLucroEdv",unit:"BRL",grain:"recorte",formulaVersion:"1",definition:"Lucro coberto após devoluções menos lucro coberto antes das devoluções.",source:"analise-margens.ts:montarAnaliseMargens"},
  clientesIdentificados: { id:"clientesIdentificados", unit:"clientes", grain:"recorte", formulaVersion:"1", definition:"Contagem de nomes distintos de clientes identificados, excluindo consumidores genéricos. Nome é uma aproximação da identidade cadastral.", source:"vendas.ts:resumoVendas" },
  produtosPorPedido: { id:"produtosPorPedido", unit:"produtos/documento", grain:"recorte", formulaVersion:"1", definition:"Média de códigos de produto distintos por documento faturado; indisponível sem documentos.", source:"vendas.ts:resumoVendas" },
  faturamento: { id: "faturamento", unit: "BRL", grain: "dia", formulaVersion: "1", definition: "Soma do valorItem no recorte de vendas autorizado.", source: "vendas.ts:resumoVendas/dadosPorMetrica" },
  notas: { id: "notas", unit: "documentos", grain: "dia", formulaVersion: "1", definition: "Contagem de chaves distintas de nota.", source: "vendas.ts:chaveDaNota" },
  ticket: { id: "ticket", unit: "BRL/documento", grain: "dia", formulaVersion: "1", definition: "Faturamento dividido pela contagem de notas; sem denominador não há ticket definido.", source: "vendas.ts:resumoVendas/dadosPorMetrica" },
  itens: { id: "itens", unit: "quantidade em unidades de venda", grain: "dia", formulaVersion: "1", definition: "Soma das quantidades dos itens; unidades heterogêneas não equivalem a uma medida física homogênea.", source: "vendas.ts:dadosPorMetrica" },
  lucroBruto: {"id":"lucroBruto","unit":"BRL","grain":"recorte","formulaVersion":"1","definition":"Receita das linhas com custo de reposição válido menos custo unitário da API Syspro multiplicado pela quantidade correspondente. Não infere conversão de embalagem pelo preço.","source":"vendas.ts:resumirMargens"},
  margemBruta: {"id":"margemBruta","unit":"%","grain":"recorte","formulaVersion":"1","definition":"Lucro bruto dividido pela receita com custo válido; não é média de margens.","source":"vendas.ts:finalizarRentabilidade"},
  coberturaCusto: {"id":"coberturaCusto","unit":"%","grain":"recorte","formulaVersion":"1","definition":"Receita com custo válido dividida pela receita do recorte.","source":"vendas.ts:finalizarRentabilidade"},
  demandaLiquida: {"id":"demandaLiquida","unit":"unidade do produto","grain":"produto","formulaVersion":"1","definition":"Máximo entre zero e quantidade vendida menos devolvida.","source":"metricas-negocio.ts:calcularDemandaLiquida"},
  estoqueAtual: {"id":"estoqueAtual","unit":"unidade do produto","grain":"produto","formulaVersion":"1","definition":"Último saldo de cada depósito no grupo configurado, somado.","source":"relatorio-compras.ts:montarRelatorioCompras"},
  coberturaDias: {"id":"coberturaDias","unit":"dias","grain":"produto","formulaVersion":"1","definition":"Saldo não negativo dividido pela demanda média diária sobre dias base.","source":"metricas-negocio.ts:calcularCoberturaEstoque"},
  custoAquisicaoMedio: {id:"custoAquisicaoMedio", unit:"BRL/unidade informada", grain:"produto", formulaVersion:"1", definition:"Média histórica ponderada dos custos unitários de aquisição positivos informados na venda, sem fallback de reposição; não é cotação atual de fornecedor.", source:"comercial-core.ts:calcularIndicadoresComerciais"},
  custoReposicaoMedio: {id:"custoReposicaoMedio", unit:"BRL/unidade informada", grain:"produto", formulaVersion:"1", definition:"Média histórica ponderada do custo unitário de reposição informado na venda, somente em linhas com custo válido; não é custo de compra atual nem CMV contábil.", source:"comercial-core.ts:calcularIndicadoresComerciais"},
  capitalEstoqueReposicao: {id:"capitalEstoqueReposicao", unit:"BRL", grain:"recorte", formulaVersion:"1", definition:"Soma estimada do saldo não negativo × custo médio de reposição conhecido; não usa aquisição como fallback.", source:"custos-syspro.ts:resumirCustosCompras"},
  cmvReposicaoEstimado: {id:"cmvReposicaoEstimado", unit:"BRL", grain:"recorte", formulaVersion:"1", definition:"Soma do custo médio de reposição × quantidade líquida real (inclusive EDV), apenas nos produtos com estimativa válida; não CMV contábil.", source:"custos-syspro.ts:resumirCustosCompras"},
  lucroComprasReposicaoEstimado: {id:"lucroComprasReposicaoEstimado", unit:"BRL", grain:"recorte", formulaVersion:"1", definition:"Receita líquida dos produtos com estimativa válida menos CMV de reposição da mesma base.", source:"custos-syspro.ts:resumirCustosCompras"},
  margemComprasReposicaoEstimada: {id:"margemComprasReposicaoEstimada", unit:"%", grain:"recorte", formulaVersion:"1", definition:"Lucro estimado dividido pela receita líquida positiva dos produtos com CMV de reposição; não inclui produtos sem custo.", source:"custos-syspro.ts:resumirCustosCompras"},
  valorVendaLiquida: {"id":"valorVendaLiquida","unit":"BRL","grain":"produto","formulaVersion":"1","definition":"Valor vendido menos valor devolvido.","source":"relatorio-compras.ts:montarRelatorioCompras"},
} as const;
export function observacao(valor: number | null | undefined): Observacao {
  return typeof valor === "number" && Number.isFinite(valor) ? { status: "observed", value: valor } : { status: "unavailable", value: null };
}
const FILTROS = ["busca", "departamento", "vendedor", "formaPagamento"] as const;
export function linkDetalheVendas(empresaId: string, periodo: PeriodoAnalitico | undefined, filtro: string, valor: string): string | undefined {
  if (!empresaId || !periodo || !FILTROS.some(f => f === filtro)) return undefined;
  return "/vendas?" + new URLSearchParams({ empresa: empresaId, periodoInicial: periodo.inicial, periodoFinal: periodo.final, [filtro]: valor }).toString();
}

export function razaoObservada(numerador: number, denominador: number): number | null {
  if (!Number.isFinite(numerador) || !Number.isFinite(denominador) || denominador <= 0) return null;
  const resultado = numerador / denominador;
  return Number.isFinite(resultado) ? resultado : null;
}
export function coberturaRentabilidade(cobertura: number, receitaComCusto: number): Cobertura {
  if (!Number.isFinite(cobertura) || !Number.isFinite(receitaComCusto) || receitaComCusto <= 0 || cobertura <= 0 || cobertura > 100) return "unknown";
  return cobertura === 100 ? "complete" : "partial";
}
export function serieDiaria(metrica: "faturamento" | "notas" | "ticket" | "itens", empresaId: string, periodo: PeriodoAnalitico, pontos: readonly { data: string; total: number | null }[]): SerieAnalitica {
  return { metricId: metrica, formulaVersion: METRICAS[metrica].formulaVersion, scope: { empresaId }, periodo, timezone: "America/Sao_Paulo", coverage: "unknown", points: pontos.map(p => ({ at: p.data, ...observacao(p.total) })) };
}

/** Reconciliation requires identical applied context and independently supplied totals. */
export type EvidenciaMetrica = {
  metricId: keyof typeof METRICAS;
  formulaVersion: string;
  empresaId: string;
  periodo: PeriodoAnalitico;
  timezone: string;
  filtroKey: string;
  coverage: Cobertura;
  observation: Observacao;
};
export type ResultadoConciliacao =
  | { status: "not-comparable"; reason: "context" | "coverage" | "observation" }
  | { status: "matched" | "divergent"; difference: number; tolerance: number };

export function conciliarMetrica(
  reports: EvidenciaMetrica,
  erp: EvidenciaMetrica,
): ResultadoConciliacao {
  if (reports.metricId !== erp.metricId ||
      reports.formulaVersion !== erp.formulaVersion ||
      reports.formulaVersion !== METRICAS[reports.metricId].formulaVersion ||
      !reports.empresaId || reports.empresaId !== erp.empresaId ||
      reports.periodo.inicial !== erp.periodo.inicial ||
      reports.periodo.final !== erp.periodo.final ||
      reports.timezone !== erp.timezone || reports.filtroKey !== erp.filtroKey) {
    return { status: "not-comparable", reason: "context" };
  }
  if (reports.coverage !== "complete" || erp.coverage !== "complete") {
    return { status: "not-comparable", reason: "coverage" };
  }
  if (reports.observation.status !== "observed" || erp.observation.status !== "observed" ||
      !Number.isFinite(reports.observation.value) || !Number.isFinite(erp.observation.value)) {
    return { status: "not-comparable", reason: "observation" };
  }
  const tolerance = TOLERANCIA_METRICA[reports.metricId];
  const difference = reports.observation.value - erp.observation.value;
  if (!Number.isFinite(difference)) return { status: "not-comparable", reason: "observation" };
  return {
    status: Math.abs(difference) <= tolerance + (tolerance ? 1e-9 : 0) ? "matched" : "divergent",
    difference,
    tolerance,
  };
}

/** Provisional acceptance thresholds in the declared metric unit, not display rounding. */
export const TOLERANCIA_METRICA: Record<keyof typeof METRICAS, number> = {
  margemAposEdv: 0.01,
  impactoLucroEdv: 0.01,
  clientesIdentificados: 0,
  produtosPorPedido: 0.01,
  faturamento: 0.01,
  notas: 0,
  ticket: 0.01,
  itens: 0.000001,
  lucroBruto: 0.01,
  margemBruta: 0.01,
  coberturaCusto: 0.01,
  demandaLiquida: 0.000001,
  estoqueAtual: 0.000001,
  coberturaDias: 0.01,
  valorVendaLiquida: 0.01,
  custoAquisicaoMedio: 0.01,
  custoReposicaoMedio: 0.01,
  capitalEstoqueReposicao: 0.01,
  cmvReposicaoEstimado: 0.01,
  lucroComprasReposicaoEstimado: 0.01,
  margemComprasReposicaoEstimada: 0.01,
};

/** Presentation adapter: the existing sales engine remains the formula owner. */
export function indicadoresComerciais(resumo: Pick<import("./vendas").ResumoVendas,
  "faturamento" | "notas" | "quantidadeItens" | "lucroBruto" | "margemBruta" | "faturamentoComCusto" | "coberturaCusto"> & Partial<Pick<import("./vendas").ResumoVendas, "clientesIdentificados" | "skusPorNota">>) {
  const temCusto = Number.isFinite(resumo.faturamentoComCusto) && resumo.faturamentoComCusto > 0;
  return {
    clientesIdentificados: observacao(resumo.clientesIdentificados),
    produtosPorPedido: observacao(resumo.notas > 0 ? resumo.skusPorNota : null),
    faturamento: observacao(resumo.faturamento),
    notas: observacao(resumo.notas),
    itens: observacao(resumo.quantidadeItens),
    ticket: observacao(razaoObservada(resumo.faturamento, resumo.notas)),
    lucroBruto: observacao(temCusto ? resumo.lucroBruto : null),
    margemBruta: observacao(temCusto ? resumo.margemBruta : null),
    coberturaCusto: observacao(resumo.faturamento > 0 ? resumo.coberturaCusto : null),
  };
}

export type IndicadorComercialId = keyof ReturnType<typeof indicadoresComerciais>;
export type ContextoIndicador = { empresaId: string; empresaNome: string; periodo: PeriodoAnalitico; universo?: string };
export type RastreabilidadeIndicador = {
  metricId: keyof typeof METRICAS;
  contexto: ContextoIndicador;
  observation: Observacao;
  coberturaFonte: Cobertura;
  coberturaCusto: Observacao;
  bases: { rotulo: string; valor: Observacao; unidade: string }[];
  href?: string;
};

/** Only the applied context is passed here; never derive it from draft controls. */
export function rastrearIndicador(metricId: IndicadorComercialId, resumo: Parameters<typeof indicadoresComerciais>[0], contexto: ContextoIndicador, podeVerVendas: boolean): RastreabilidadeIndicador {
  const dados = indicadoresComerciais(resumo);
  const bases: RastreabilidadeIndicador["bases"] = [];
  if (metricId === "produtosPorPedido") bases.push({rotulo:"Documentos faturados",valor:dados.notas,unidade:"documentos"});
  if (metricId === "ticket") bases.push({rotulo:"Faturamento",valor:dados.faturamento,unidade:"BRL"},{rotulo:"Documentos faturados",valor:dados.notas,unidade:"documentos"});
  if (metricId === "lucroBruto" || metricId === "margemBruta" || metricId === "coberturaCusto") {
    bases.push({rotulo:"Receita com custo válido",valor:observacao(resumo.faturamentoComCusto),unidade:"BRL"});
    if (metricId === "margemBruta") bases.push({rotulo:"Lucro bruto coberto",valor:dados.lucroBruto,unidade:"BRL"});
    if (metricId === "coberturaCusto") bases.push({rotulo:"Faturamento",valor:dados.faturamento,unidade:"BRL"});
  }
  const href = podeVerVendas && contexto.empresaId && ["faturamento","notas","ticket","itens"].includes(metricId)
    ? "/vendas?" + new URLSearchParams({empresa:contexto.empresaId,periodoInicial:contexto.periodo.inicial,periodoFinal:contexto.periodo.final}).toString()
    : undefined;
  return {metricId,contexto,observation:dados[metricId],coberturaFonte:"unknown",coberturaCusto:dados.coberturaCusto,bases,href};
}

/** Separate EDV/Kardex model; never substitute the commercial sales margin. */
export function rastrearMargemEdv(metricId: "margemAposEdv" | "impactoLucroEdv", resumo: import("./analise-margens").ResumoAnaliseMargens, temCusto: boolean, contexto: ContextoIndicador): RastreabilidadeIndicador {
  const valor = metricId === "margemAposEdv"
    ? temCusto && resumo.faturamentoComCustoDepoisEdv > 0 ? resumo.margemDepoisEdv : null
    : temCusto ? resumo.impactoLucroEdv : null;
  const bases = [
    {rotulo:"Lucro coberto antes das devoluções",valor:observacao(temCusto ? resumo.lucroAntesEdv : null),unidade:"BRL"},
    {rotulo:"Lucro coberto após devoluções",valor:observacao(temCusto ? resumo.lucroDepoisEdv : null),unidade:"BRL"},
    {rotulo:"Receita líquida com custo",valor:observacao(resumo.faturamentoComCustoDepoisEdv),unidade:"BRL"},
    {rotulo:"Devoluções",valor:observacao(resumo.devolucoesEdv),unidade:"BRL"},
  ];
  return {metricId,contexto,observation:observacao(valor),coberturaFonte:"unknown",coberturaCusto:observacao(resumo.faturamentoDepoisEdv > 0 ? resumo.coberturaCusto : null),bases};
}
