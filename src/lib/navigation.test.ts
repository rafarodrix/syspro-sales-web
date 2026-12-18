import { describe, expect, it } from "vitest";
import { REPORT_DEFINITIONS } from "./report-definitions";
import { relatoriosVendas } from "./navigation";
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
  it("usa o mesmo catálogo no menu e nas visões de relatórios", () => {
    expect(relatoriosVendas.map(r=>r.id)).toEqual(REPORT_DEFINITIONS.map(r=>r.id));
    expect(new Set(relatoriosVendas.map(r=>r.href)).size).toBe(REPORT_DEFINITIONS.length);
    expect(buscarComandos("admin","financeiro fiscal").map(i=>i.id)).toEqual(["financeiro"]);
    expect(REPORT_DEFINITIONS.filter(r=>r.comparaPeriodo===false).map(r=>r.id)).toEqual(["sazonalidade"]);
  });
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

describe("Central de oportunidades",()=>{
 it("oferece a rota no catálogo autenticado e preserva o recorte aplicado nos dois sentidos",()=>{
  expect(buscarComandos("admin","central oportunidades").map(i=>i.id)).toEqual(["oportunidades"]);
  expect(buscarComandos("analise_compras","oportunidades")).toEqual([]);
  expect(rotaAtiva("/oportunidades","/oportunidades","")).toBe(true);
  expect(breadcrumbNavegacao("/oportunidades","")).toEqual({secao:"Visão Geral",pagina:"Central de oportunidades"});
  const searchParams=new URLSearchParams({periodoInicial:"2026-12-01",periodoFinal:"2026-12-17",comparacao:"personalizado",comparacaoInicial:"2026-11-01",comparacaoFinal:"2026-11-17"});
  for(const [pathname,destino] of [["/dashboard","/oportunidades"],["/oportunidades","/dashboard"]]){
   const destinoUrl=criarLinkNavegacao(destino,{pathname,empresa:"a",searchParams});
   expect(new URLSearchParams(destinoUrl.split("?")[1]).get("comparacaoFinal")).toBe("2026-11-17");
   expect(new URLSearchParams(destinoUrl.split("?")[1]).get("empresa")).toBe("a");
  }
 });
});

it("leva o período efetivo da abertura quando a URL ainda não o declara",()=>{
 const periodo={inicial:"2026-12-01",final:"2026-12-17"};
 const link=criarLinkNavegacao("/relatorios?aba=clientes",{pathname:"/vendas",empresa:"a",searchParams:new URLSearchParams(),periodo});
 expect(new URLSearchParams(link.split("?")[1]).get("periodoFinal")).toBe(periodo.final);
 const explicito=criarLinkNavegacao("/dashboard",{pathname:"/vendas",empresa:"a",searchParams:new URLSearchParams({periodoInicial:"2026-10-01",periodoFinal:"2026-10-15"}),periodo});
 expect(new URLSearchParams(explicito.split("?")[1]).get("periodoFinal")).toBe("2026-10-15");
});
