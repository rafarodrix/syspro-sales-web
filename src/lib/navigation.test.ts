import { describe, expect, it } from "vitest";
import { buscarComandos, criarLinkNavegacao } from "./navigation";

describe("Navigation Core", () => {
  it("preserva empresa, período e comparação personalizada", () => {
    const url = criarLinkNavegacao("/relatorios?aba=clientes", {
      pathname: "/vendas", empresa: "empresa-a",
      searchParams: new URLSearchParams({ periodoInicial: "2026-12-01", periodoFinal: "2026-12-11", comparacao: "personalizado", comparacaoInicial: "2026-11-01", comparacaoFinal: "2026-11-11" }),
    });
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("aba")).toBe("clientes");
    expect(params.get("empresa")).toBe("empresa-a");
    expect(params.get("periodoInicial")).toBe("2026-12-01");
    expect(params.get("comparacaoFinal")).toBe("2026-11-11");
  });
  it("não transporta filtros comerciais para administração", () => {
    expect(criarLinkNavegacao("/usuarios", { pathname: "/vendas", searchParams: new URLSearchParams({ periodoInicial: "2026-12-01", periodoFinal: "2026-12-11" }) })).toBe("/usuarios");
  });
  it("não transporta períodos incompletos", () => {
    expect(criarLinkNavegacao("/dashboard", { pathname: "/vendas", searchParams: new URLSearchParams({ periodoInicial: "2026-12-01" }) })).toBe("/dashboard");
  });
  it("pesquisa sem acentos e com múltiplos termos", () => {
    expect(buscarComandos("admin", "analise compras").map(i => i.id)).toEqual(["compras"]);
    expect(buscarComandos("admin", "sazonalidade evolucao").map(i => i.id)).toEqual(["sazonalidade"]);
  });
  it("não oferece atalhos sem permissão", () => {
    expect(buscarComandos("analise_compras", "").map(i => i.id)).toEqual(["compras"]);
    expect(buscarComandos("vendas", "usuarios")).toEqual([]);
    expect(buscarComandos("desconhecido", "")).toEqual([]);
  });
});
