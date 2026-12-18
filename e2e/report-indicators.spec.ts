import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { VendaComEmpresa } from "../src/lib/syspro-api";

test("Indicadores: faixa superior única acompanha a dimensão e preserva o espaço de leitura", async ({ page }) => {
  test.setTimeout(120_000);
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create-dashboard");
  try {
    if ((page.viewportSize()?.width ?? 0) >= 1024) await page.setViewportSize({ width: 1440, height: 960 });
    await page.route("**/api/vendas", route => {
      const { dtInicial } = route.request().postDataJSON() as { dtInicial: string };
      const [ano, mes] = dtInicial.split("-");
      const vendas: VendaComEmpresa[] = Array.from({ length: 27 }, (_, i) => ({
        empresa_codigo: "99998", empresa_id: empresaId, empresa_nome: "Fixture E2E Dashboard",
        nf_numero: String(i + 1), cliente_nome: "Cliente " + i, cliente_cidade: "Cidade", cliente_uf: "MG",
        fornecedor_nome: "Fornecedor " + i, produto_id: String(i + 1), produto_descricao: "Produto " + i,
        produto_departamento: "Departamento", produto_marca: "Marca " + (i % 2), produto_un: "UN", produto_qtde: 1, produto_vlr_item: 100,
        produto_vlr_total_item: 100, produto_vlr_icms_stb: 0, produto_vlr_desconto: 0, produto_vlr_frete: 0,
        produto_vlr_custo_reposicao: 60, vendedor_nome: "Vendedor", nf_dt_emissao: "01/" + mes + "/" + ano,
        nf_modelo: "55", nf_forma_pagto: "PIX",
      }));
      return route.fulfill({ json: { vendas } });
    });
    await page.goto("/relatorios?aba=departamentos&empresa=" + encodeURIComponent(empresaId) + "&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    const faixa = page.getByRole("region", { name: "Indicadores da visão" });
    const dimensao = page.getByRole("group", { name: "Dimensão de itens vendidos" });
    await expect(dimensao).toBeVisible();
    const produtos = dimensao.getByRole("button", {name:"Produtos", exact:true});
    await produtos.click();
    await expect(produtos).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("group", {name:"Detalhamento dos produtos"}).getByRole("button", {name:"Sintético", exact:true}).click();
    await expect(faixa.getByText("Produtos distintos", {exact:true})).toBeVisible();
    await expect(faixa.getByText("Faturamento", {exact:true})).toBeVisible();
    await expect(faixa.getByText("Margem bruta", {exact:true})).toBeVisible();
    await expect(page.locator('[data-metrics-strip="relatorio"]')).toHaveCount(1);
    await expect(faixa.locator("[data-metric-label]")).toHaveCount(3);
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      const boxes = await faixa.locator("[data-metric-label]").evaluateAll(items=>items.map(i=>i.getBoundingClientRect().top));
      expect(Math.max(...boxes)-Math.min(...boxes)).toBeLessThanOrEqual(1);
      const consulta = await page.getByRole("region",{name:"Consulta e filtros"}).boundingBox(), indicadores = await faixa.boundingBox(), barra = await dimensao.boundingBox();
      if (!consulta || !indicadores || !barra) throw Error("Geometria indisponível");
      expect(indicadores.y).toBeGreaterThanOrEqual(consulta.y + consulta.height - 1);
      expect(indicadores.y + indicadores.height).toBeLessThanOrEqual(barra.y + 1);
    }
    const detalhe=page.getByRole("group",{name:"Detalhamento dos produtos"});
    await detalhe.getByRole("button",{name:"Comparativo",exact:true}).click();
    await expect(detalhe.getByRole("button",{pressed:true})).toHaveCount(1);
    await expect(page.getByRole("region",{name:"Comparativo — Produto",exact:true})).toBeVisible();
    await expect(page.locator('[data-metrics-strip="relatorio"]')).toHaveCount(1);
    await dimensao.getByRole("button", {name:"Departamentos", exact:true}).click();
    await expect(faixa.getByText("Departamento líder", {exact:true})).toBeVisible();
    await expect(faixa.getByText("Produtos distintos", {exact:true})).toHaveCount(0);
    await expect(faixa.locator("[data-metric-label]")).toHaveCount(4);
    await dimensao.getByRole("button", {name:"Marcas", exact:true}).click();
    await expect(faixa.getByText("Marca líder", {exact:true})).toBeVisible();
    await expect(faixa.getByText("Departamento líder", {exact:true})).toHaveCount(0);
    await expect(page.locator('[data-metrics-strip="relatorio"]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    await page.goto("/relatorios?aba=clientes&empresa=" + encodeURIComponent(empresaId) + "&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    if ((page.viewportSize()?.width ?? 0) < 1024) {
      const clientes = page.getByRole("combobox", {name:"Dimensão de clientes",exact:true});
      await clientes.selectOption("clientes");
      await expect(clientes).toHaveValue("clientes");
    } else {
      const clientes = page.getByRole("group",{name:"Dimensão de clientes"}).getByRole("button",{name:"Clientes",exact:true});
      await clientes.click();
      await expect(clientes).toHaveAttribute("aria-pressed", "true");
    }
    await page.getByRole("group",{name:"Detalhamento de clientes"}).getByRole("button",{name:"Analítico",exact:true}).click();
    const detalhamento = page.getByRole("group",{name:"Visão do detalhamento"});
    await detalhamento.getByRole("button",{name:"Produtos consolidados",exact:true}).click();
    await expect(page.getByRole("region",{name:"Produtos consolidados por cliente",exact:true})).toBeVisible();
    await expect(page.getByRole("region",{name:"Notas por cliente",exact:true})).toHaveCount(0);
    await expect(page.locator('[data-metrics-strip="relatorio"]')).toHaveCount(1);
    await detalhamento.getByRole("button",{name:"Produtos por mês",exact:true}).click();
    await expect(page.getByRole("region",{name:"Produtos por mês e cliente",exact:true})).toBeVisible();
    await expect(page.getByRole("region",{name:"Produtos consolidados por cliente",exact:true})).toHaveCount(0);
  } finally {
    fixture("delete-dashboard");
  }
});
