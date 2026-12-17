import { describe, expect, it } from "vitest";
import { diasPeriodoInclusivo, erroPeriodo, erroPeriodoSemLimite, normalizarDataIso } from "./periodo";

describe("validação do período de BI", () => {
  it("aceita intervalo inclusivo de até 366 dias", () => {
    expect(erroPeriodo({ inicial: "2024-01-01", final: "2025-01-01" })).toBeNull();
  });

  it("recusa datas impossíveis, ordem inversa e intervalo acima do limite da API", () => {
    expect(erroPeriodo({ inicial: "2026-02-30", final: "2026-03-01" })).toBeTruthy();
    expect(erroPeriodo({ inicial: "2026-09-23", final: "2026-09-22" })).toBeTruthy();
    expect(erroPeriodo({ inicial: "2024-01-01", final: "2025-01-02" })).toBeTruthy();
  });

  it("permite períodos superiores a 366 dias quando a consulta não possui limite", () => {
    expect(erroPeriodoSemLimite({ inicial: "2020-01-01", final: "2026-10-27" })).toBeNull();
    expect(erroPeriodoSemLimite({ inicial: "2026-10-28", final: "2026-10-27" })).toBeTruthy();
  });

  it("normaliza datas brasileiras sem alterar datas ISO", () => {
    expect(normalizarDataIso("20/10/2026")).toBe("2026-10-20");
    expect(normalizarDataIso("2026-10-20")).toBe("2026-10-20");
  });
});

describe("dias civis inclusivos", () => {
  it.each([
    ["2024-02-28", "2024-03-01", 3],
    ["2026-12-31", "2027-01-01", 2],
    ["2026-12-11", "2026-12-11", 1],
    ["2026-02-30", "2026-03-01", 0],
    ["2026-12-12", "2026-12-11", 0],
  ] as const)("conta %s a %s", (inicial, final, dias) => {
    expect(diasPeriodoInclusivo({ inicial, final })).toBe(dias);
  });
});

import { periodoHistoricoXyz as gerarHistoricoXyz, diasPeriodoInclusivo as contarDiasXyz } from "./periodo";

describe("histórico XYZ",()=>{
  it.each([8,12,26])("mantém %i semanas completas inclusivas",(semanas)=>{
    const periodo=gerarHistoricoXyz("2026-03-01",semanas);
    expect(periodo).not.toBeNull();
    expect(contarDiasXyz(periodo!)).toBe(semanas*7);
    expect(periodo?.final).toBe("2026-03-01");
  });
  it.each(["","2026-02-30","2026-13-01","2026-01-01T10:00:00","texto"])("rejeita data inválida %s",final=>expect(gerarHistoricoXyz(final,12)).toBeNull());
  it("rejeita janela fora das opções",()=>expect(gerarHistoricoXyz("2026-03-01",7)).toBeNull());
});
