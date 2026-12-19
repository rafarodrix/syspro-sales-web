import { describe, expect, it } from "vitest";
import { numeroOpcionalSyspro } from "./numero-syspro";

describe("REP02 — interpretação numérica compartilhada do Syspro", () => {
  it.each([
    ["1.234,56", 1234.56],
    ["1,234.56", 1234.56],
    ["1234,56", 1234.56],
    ["1234.56", 1234.56],
    ["-1.234,56", -1234.56],
    ["-1,234.56", -1234.56],
    ["2,5", 2.5],
    ["2.5", 2.5],
    [" 1 234,56 ", 1234.56],
  ] as const)("interpreta %s sem alterar decimais", (entrada, esperado) => {
    expect(numeroOpcionalSyspro(entrada)).toBeCloseTo(esperado, 2);
  });
  it.each([null, undefined, "", "   ", "inválido", Infinity, -Infinity, NaN] as const)(
    "não inventa número válido quando entrada é %s",
    valor => expect(numeroOpcionalSyspro(valor)).toBeNull(),
  );
  it("distingue zero observado de ausência", () => {
    expect(numeroOpcionalSyspro(0)).toBe(0);
    expect(numeroOpcionalSyspro("0,00")).toBe(0);
    expect(numeroOpcionalSyspro(null)).toBeNull();
  });
});
