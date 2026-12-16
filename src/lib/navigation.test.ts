import { describe, expect, it } from "vitest";
import { buscarComandos, criarLinkNavegacao, breadcrumbNavegacao, rotaAtiva, gruposRelatoriosPermitidos } from "./navigation";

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

describe("catálogo e navegação ativa", () => {
  it("distingue abas do mesmo relatório", () => {
    expect(rotaAtiva("/relatorios?aba=clientes", "/relatorios", "clientes")).toBe(true);
    expect(rotaAtiva("/relatorios?aba=clientes", "/relatorios", "margens")).toBe(false);
  });
  it("resolve entrega e breadcrumbs pelo catálogo", () => {
    expect(breadcrumbNavegacao("/dashboard", "")).toEqual({ secao: "Visão Geral", pagina: "Visão 360°" });
    expect(breadcrumbNavegacao("/relatorios/pedidos", "")).toEqual({ secao: "Relatórios / Pedidos", pagina: "Análise de Entrega" });
    expect(breadcrumbNavegacao("/relatorios", "clientes")).toEqual({ secao: "Relatórios", pagina: "Clientes" });
  });
  it("exibe exclusivamente grupos autorizados", () => {
    const grupos = gruposRelatoriosPermitidos("analise_compras", "/relatorios/compras", "");
    expect(grupos.map(g => g.label)).toEqual(["Compras"]);
    expect(grupos[0].links[0].ativo).toBe(true);
  });
});

it("isola atalhos de separação e entrega", () => {
  expect(buscarComandos("analise_separacao","").map(i=>i.id)).toEqual(["separacao"]);
  expect(buscarComandos("analise_entregas","").map(i=>i.id)).toEqual(["entregas"]);
});
