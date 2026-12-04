import { describe, expect, it } from "vitest";
import { linkDetalheVendas, observacao, METRICAS, razaoObservada, coberturaRentabilidade, serieDiaria } from "./analytics-contract";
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
