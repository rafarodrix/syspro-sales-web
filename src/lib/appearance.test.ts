import { describe, expect, it } from "vitest";
import { PALETAS, validarPaleta, chavePaleta } from "./appearance";
describe("catálogo de aparência", () => {
  it.each(PALETAS)("aceita $id", ({ id }) => expect(validarPaleta(id)).toBe(id));
  it.each([null, undefined, "", "__proto__", "dark", {}])("rejeita valor não permitido %s", value => expect(validarPaleta(value)).toBe("blue"));
  it("separa contas e visitante", () => {
    expect(new Set([chavePaleta(), chavePaleta("guest"), chavePaleta("a"), chavePaleta("b")]).size).toBe(4);
  });
});
