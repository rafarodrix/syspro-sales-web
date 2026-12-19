import { describe, expect, it } from "vitest";
import { linkDetalheVendas, observacao, METRICAS, razaoObservada, coberturaRentabilidade, serieDiaria, conciliarMetrica, TOLERANCIA_METRICA, indicadoresComerciais, rastrearIndicador, rastrearMargemEdv } from "./analytics-contract";
describe("contratos analíticos", () => {
  it("distingue zero observado de ausência", () => {
    expect(observacao(0)).toEqual({ status: "observed", value: 0 });
    expect(observacao(undefined)).toEqual({ status: "unavailable", value: null });
    expect(observacao(NaN)).toEqual({ status: "unavailable", value: null });
  });
  it("mantém escopo e período aplicado no detalhe", () => {
    const url = linkDetalheVendas("A", { inicial: "2026-11-01", final: "2026-11-30" }, "vendedor", "A & B");
    const params = new URL(url!, "https://example.test").searchParams;
    expect(Object.fromEntries(params)).toEqual({ empresa: "A", periodoInicial: "2026-11-01", periodoFinal: "2026-11-30", vendedor: "A & B" });
    expect(linkDetalheVendas("A", undefined, "vendedor", "B")).toBeUndefined();
    expect(linkDetalheVendas("A", { inicial: "2026-11-01", final: "2026-11-30" }, "empresa", "B")).toBeUndefined();
  });
  it("identifica métricas sem duplicar IDs", () => expect(new Set(Object.values(METRICAS).map(m => m.id)).size).toBe(Object.keys(METRICAS).length));
});

it("não inventa ticket sem documentos", () => { expect(razaoObservada(0, 0)).toBeNull(); expect(razaoObservada(0, 2)).toBe(0); });
it("distingue cobertura parcial e desconhecida", () => { expect(coberturaRentabilidade(80, 100)).toBe("partial"); expect(coberturaRentabilidade(0, 0)).toBe("unknown"); expect(coberturaRentabilidade(101, 100)).toBe("unknown"); });
it("não presume cobertura da fonte", () => expect(serieDiaria("ticket", "A", { inicial: "2026-12-01", final: "2026-12-01" }, [{ data: "2026-12-01", total: null }])).toMatchObject({coverage:"unknown",points:[{status:"unavailable",value:null}]}));

describe("conciliação independente", () => {
  const base: import("./analytics-contract").EvidenciaMetrica = {
    metricId: "faturamento", formulaVersion: "1", empresaId: "A",
    periodo: { inicial: "2026-11-01", final: "2026-11-30" },
    timezone: "America/Sao_Paulo", filtroKey: "todos",
    coverage: "complete", observation: observacao(100),
  };
  it("concilia valores e detecta divergência", () => {
    expect(conciliarMetrica(base, { ...base, observation: observacao(100.01) }).status).toBe("matched");
    expect(conciliarMetrica(base, { ...base, observation: observacao(101) }).status).toBe("divergent");
  });
  it("recusa escopo, fórmula e filtros diferentes", () => {
    for (const patch of [{ empresaId: "B" }, { formulaVersion: "2" }, { filtroKey: "outro" }]) {
      expect(conciliarMetrica(base, { ...base, ...patch })).toEqual({ status: "not-comparable", reason: "context" });
    }
  });
  it("recusa cobertura parcial e dados ausentes", () => {
    expect(conciliarMetrica(base, { ...base, coverage: "partial" })).toEqual({ status: "not-comparable", reason: "coverage" });
    expect(conciliarMetrica(base, { ...base, observation: observacao(null) })).toEqual({ status: "not-comparable", reason: "observation" });
  });
  it("não tolera diferença na contagem de documentos", () => {
    const notas = { ...base, metricId: "notas" as const };
    expect(conciliarMetrica(notas, { ...notas, observation: observacao(101) }).status).toBe("divergent");
  });
});

it("rejeita reconciliação de lucro de versões de fórmula distintas", () => {
  const atual: import("./analytics-contract").EvidenciaMetrica = {
    metricId: "lucroBruto", formulaVersion: METRICAS.lucroBruto.formulaVersion,
    empresaId: "01", periodo: { inicial: "2026-12-01", final: "2026-12-18" },
    timezone: "America/Sao_Paulo", filtroKey: "todas-linhas",
    coverage: "complete", observation: observacao(190.01),
  };
  expect(METRICAS.lucroBruto.formulaVersion).toBe("2");
  expect(conciliarMetrica(atual, { ...atual, observation: observacao(190.02) }).status).toBe("matched");
  expect(conciliarMetrica(atual, { ...atual, formulaVersion: "1" }))
    .toEqual({ status: "not-comparable", reason: "context" });
  expect(conciliarMetrica(atual, { ...atual, coverage: "partial" }))
    .toEqual({ status: "not-comparable", reason: "coverage" });
  expect(conciliarMetrica(atual, { ...atual, timezone: "UTC" }))
    .toEqual({ status: "not-comparable", reason: "context" });
});

it("defines explicit tolerances for every catalog metric",()=>{
 expect(Object.keys(TOLERANCIA_METRICA).sort()).toEqual(Object.keys(METRICAS).sort());
 expect(TOLERANCIA_METRICA.notas).toBe(0);
 expect(TOLERANCIA_METRICA.estoqueAtual).toBeLessThan(TOLERANCIA_METRICA.faturamento);
});
it.each(["faturamento","lucroBruto","margemBruta","estoqueAtual","demandaLiquida","coberturaDias","valorVendaLiquida"] as const)("reconciles independent observations for %s",metricId=>{
 const base: import("./analytics-contract").EvidenciaMetrica = {
  metricId,formulaVersion:METRICAS[metricId].formulaVersion,empresaId:"A",
  periodo:{inicial:"2026-11-01",final:"2026-11-30"},timezone:"America/Sao_Paulo",
  filtroKey:"todos",coverage:"complete",observation:observacao(100),
 };
 expect(conciliarMetrica(base,{...base,observation:observacao(100)}).status).toBe("matched");
 expect(conciliarMetrica(base,{...base,observation:observacao(100+TOLERANCIA_METRICA[metricId]*2)}).status).toBe("divergent");
 expect(conciliarMetrica(base,{...base,coverage:"unknown"}).status).toBe("not-comparable");
});

it("preserva zero observado e suprime ticket e margem sem denominador",()=>{
 const base={faturamento:0,notas:0,quantidadeItens:0,lucroBruto:0,margemBruta:0,faturamentoComCusto:0,coberturaCusto:0};
 expect(indicadoresComerciais(base)).toMatchObject({faturamento:{status:"observed",value:0},ticket:{status:"unavailable",value:null},margemBruta:{status:"unavailable",value:null}});
 expect(indicadoresComerciais({...base,faturamento:100,notas:2}).ticket).toEqual(observacao(50));
 expect(indicadoresComerciais({...base,faturamento:100}).coberturaCusto).toEqual(observacao(0));
});

it("rastreia o valor observado e restringe o detalhe ao contexto aplicado",()=>{
 const resumo={faturamento:100,notas:2,quantidadeItens:3,lucroBruto:20,margemBruta:25,faturamentoComCusto:80,coberturaCusto:80};
 const contexto={empresaId:"A,B",empresaNome:"Consolidado",periodo:{inicial:"2026-11-01",final:"2026-11-30"}};
 const dados=rastrearIndicador("ticket",resumo,contexto,true);
 expect(dados.observation).toEqual(indicadoresComerciais(resumo).ticket);
 expect(dados.bases.map(b=>b.valor)).toEqual([observacao(100),observacao(2)]);
 expect(dados.coberturaFonte).toBe("unknown");
 expect(Object.fromEntries(new URL(dados.href!,"https://example.test").searchParams)).toEqual({empresa:"A,B",periodoInicial:"2026-11-01",periodoFinal:"2026-11-30"});
 expect(rastrearIndicador("ticket",resumo,contexto,false).href).toBeUndefined();
 expect(rastrearIndicador("margemBruta",resumo,contexto,true).href).toBeUndefined();
});

it("separa margem com devoluções da margem comercial",()=>{
 const resumo={faturamentoAntesEdv:1000,devolucoesEdv:100,faturamentoDepoisEdv:900,faturamentoComCustoAntesEdv:800,faturamentoComCustoDepoisEdv:700,faturamentoSemCusto:200,custoAntesEdv:500,custoDepoisEdv:450,lucroAntesEdv:300,lucroDepoisEdv:250,margemAntesEdv:37.5,margemDepoisEdv:250/700*100,impactoLucroEdv:-50,coberturaCusto:700/900*100,produtosMargemNegativa:0,produtosMargemBaixa:0};
 const contexto={empresaId:"A",empresaNome:"Empresa A",periodo:{inicial:"2026-11-01",final:"2026-11-30"}};
 expect(rastrearMargemEdv("margemAposEdv",resumo,true,contexto).observation).toEqual(observacao(resumo.margemDepoisEdv));
 expect(rastrearMargemEdv("impactoLucroEdv",resumo,true,contexto).observation).toEqual(observacao(-50));
 expect(rastrearMargemEdv("margemAposEdv",resumo,false,contexto).observation).toEqual(observacao(null));
});
