import { describe, expect, it } from "vitest";
import { resolverEmpresaSelecionada } from "./empresa-selecao";

describe("contexto de empresa autorizado", () => {
  const empresas = [{ id: "A" }, { id: "B" }];
  it("normaliza a seleção sem repetir empresas", () => {
    expect(resolverEmpresaSelecionada("B, A, B", empresas)).toBe("B,A");
  });
  it("não inclui empresas não autorizadas", () => {
    expect(resolverEmpresaSelecionada("B,C", empresas)).toBe("A");
    expect(resolverEmpresaSelecionada("C", [])).toBe("");
  });
  it("preserva a seleção consolidada para resolução no servidor", () => {
    expect(resolverEmpresaSelecionada("todas", empresas)).toBe("todas");
  });
});
