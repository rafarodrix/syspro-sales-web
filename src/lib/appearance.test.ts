import { describe, expect, it } from "vitest";
import { PALETAS, BASES, validarPaleta, validarModo, validarBase } from "./appearance";
it.each(["light", "dark", "system"])("aceita modo %s", modo => expect(validarModo(modo)).toBe(modo));
it.each([null, undefined, "blue", {}, "DARK"])("normaliza modo inválido %s", modo => expect(validarModo(modo)).toBe("system"));
describe("catálogo de aparência", () => {
  it.each(PALETAS)("aceita $id", ({ id }) => expect(validarPaleta(id)).toBe(id));
  it.each([null, undefined, "", "__proto__", "dark", {}])("rejeita valor não permitido %s", value => expect(validarPaleta(value)).toBe("blue"));
});

it.each(BASES)("aceita base $id", ({id}) => expect(validarBase(id)).toBe(id));
it.each([null, "blue", "__proto__", {}])("rejeita base inválida %s", valor => expect(validarBase(valor)).toBe("original"));
