import { test, expect, type Route } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { VendaComEmpresa } from "../src/lib/syspro-api";

test("Curva ABC: rodapé curto, ações complementares únicas e paginação recuperável", async ({ page, browser }) => {
  test.setTimeout(120_000);
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create-dashboard");
  try {
    if ((page.viewportSize()?.width ?? 0) >= 1024) await page.setViewportSize({ width: 1440, height: 960 });
    const responderVendas = (route: Route) => {
      const { dtInicial } = route.request().postDataJSON() as { dtInicial: string };
      const [ano, mes] = dtInicial.split("-");
      const vendas: VendaComEmpresa[] = Array.from({ length: 27 }, (_, i) => ({
        empresa_codigo: "99998", empresa_id: empresaId, empresa_nome: "Fixture E2E Dashboard",
        nf_numero: String(i + 1), cliente_nome: "Cliente " + i, cliente_cidade: "Cidade", cliente_uf: "MG",
        fornecedor_nome: "Fornecedor " + i, produto_id: String(i + 1), produto_descricao: "Produto " + i,
        produto_departamento: "Departamento", produto_un: "UN", produto_qtde: 1, produto_vlr_item: 100,
        produto_vlr_total_item: 100, produto_vlr_icms_stb: 0, produto_vlr_desconto: 0, produto_vlr_frete: 0,
        produto_vlr_custo_reposicao: 60, vendedor_nome: "Vendedor", nf_dt_emissao: "01/" + mes + "/" + ano,
        nf_modelo: "55", nf_forma_pagto: "PIX",
      }));
      return route.fulfill({ json: { vendas } });
    };
    await page.route("**/api/vendas", responderVendas);
    await page.goto("/relatorios?aba=curva-abc&empresa=" + encodeURIComponent(empresaId) + "&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    await page.getByRole("region", { name: "Consulta e filtros" }).getByRole("button", { name: "Consultar", exact: true }).click();
    await page.getByRole("group", { name: "Curva ABC por" }).getByRole("button", { name: "Fornecedores", exact: true }).click();
    await page.getByRole("button", { name: "Sintético", exact: true }).click();
    const tabela = page.getByRole("region", { name: /Curva ABC sintética/ });
    const total = page.getByRole("status", { name: "Total de classes" });
    await expect(tabela.locator("tbody tr")).toHaveCount(3);
    await expect(total).toContainText("1–3 de 3 classes");
    await expect(page.getByLabel("Registros por página")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Paginação de classes" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Favoritar visão", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remover favorito", exact: true })).toHaveCount(0);

    const rodape = page.locator("main footer");
    const ajuda = rodape.getByRole("button", { name: /Ajuda e definições/ });
    const analise = rodape.getByRole("button", { name: "Análise complementar", exact: true });
    await expect(ajuda).toBeVisible();
    await expect(analise).toBeVisible();
    await expect(page.getByRole("button", { name: "Análise complementar", exact: true })).toHaveCount(1);
    if ((page.viewportSize()?.width ?? 0) >= 1024) {
      const dados = await tabela.boundingBox(), contagem = await total.boundingBox(), footer = await rodape.boundingBox();
      if (!dados || !contagem || !footer) throw Error("Geometria do relatório indisponível");
      expect(contagem.y - (dados.y + dados.height)).toBeGreaterThan(80);
      expect(footer.y - (contagem.y + contagem.height)).toBeLessThanOrEqual(60);
    }
    await ajuda.focus();
    await page.keyboard.press("Tab");
    await expect(analise).toBeFocused();
    await page.keyboard.press("Enter");
    const dialogo = page.getByRole("dialog", { name: "Análise complementar", exact: true });
    await expect(dialogo).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialogo).not.toBeVisible();
    await expect(analise).toBeFocused();

    await page.getByRole("button", { name: "Analítico", exact: true }).click();
    const paginacao = page.getByRole("navigation", { name: "Paginação de registros" });
    const tamanho = paginacao.getByLabel("Registros por página");
    await expect(tamanho).toBeEnabled();
    await tamanho.selectOption("5");
    await expect(paginacao.getByRole("button", { name: "Próxima página" })).toBeEnabled();
    await page.getByRole("button", { name: "Sintético", exact: true }).click();
    await expect(total).toContainText("1–3 de 3 classes");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    const modos=page.getByRole("group",{name:"Detalhamento da curva ABC"});
    await modos.getByRole("button",{name:"Comparativo",exact:true}).click();
    await expect(modos.getByRole("button",{pressed:true})).toHaveCount(1);
    await expect(page.getByRole("region",{name:"Evolução das classes ABC"})).toBeVisible();
    await expect(tabela).toHaveCount(0);
    // A comparação é transitória: recarregar recupera o sintético salvo.
    await page.reload();
    await page.getByRole("region", { name: "Consulta e filtros" }).getByRole("button", { name: "Consultar", exact: true }).click();
    await expect(page.getByRole("group", { name: "Curva ABC por" }).getByRole("button", { name: "Fornecedores", exact: true })).toHaveAttribute("aria-pressed","true");
    await expect(page.getByRole("button", { name: "Sintético", exact: true })).toHaveAttribute("aria-pressed","true");
    await expect(total).toContainText("1–3 de 3 classes");

    // A mesma conta em outro dispositivo, sem nenhuma preferência no localStorage.
    const outro = await browser.newContext({
      storageState: { cookies: await page.context().cookies(), origins: [] },
      viewport: page.viewportSize() ?? { width: 1440, height: 960 },
    });
    try {
      await outro.route("**/api/vendas", responderVendas);
      const segunda = await outro.newPage();
      await segunda.goto(page.url());
      await segunda.getByRole("region", { name: "Consulta e filtros" }).getByRole("button", { name: "Consultar", exact: true }).click();
      await expect(segunda.getByRole("group", { name: "Curva ABC por" }).getByRole("button", { name: "Fornecedores", exact: true })).toHaveAttribute("aria-pressed", "true");
      await expect(segunda.getByRole("group", { name: "Detalhamento da curva ABC" }).getByRole("button", { name: "Sintético", exact: true })).toHaveAttribute("aria-pressed", "true");
    } finally {
      await outro.close();
    }
  } finally {
    fixture("delete-dashboard");
  }
});
