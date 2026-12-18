import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { VendaComEmpresa } from "../src/lib/syspro-api";

test("Detalhe da nota: diálogo acessível, contexto e retorno de foco", async ({ page }) => {
  test.setTimeout(120_000);
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create-dashboard");
  try {
    await page.route("**/api/vendas", route => {
      const { dtInicial } = route.request().postDataJSON() as { dtInicial: string };
      const [ano, mes] = dtInicial.split("-");
      const vendas: VendaComEmpresa[] = Array.from({ length: 27 }, (_, i) => ({
        empresa_codigo: "99998", empresa_id: empresaId, empresa_nome: "Fixture E2E Dashboard",
        nf_numero: String(i + 1), cliente_nome: "Cliente detalhe " + i, cliente_cidade: "Cidade", cliente_uf: "MG",
        produto_id: String(i + 1), produto_descricao: "Produto detalhe " + i, produto_departamento: "Departamento",
        produto_un: "UN", produto_qtde: 1, produto_vlr_item: 100, produto_vlr_total_item: 100,
        produto_vlr_icms_stb: 0, produto_vlr_desconto: 0, produto_vlr_frete: 0, produto_vlr_custo_reposicao: 60,
        vendedor_nome: "Vendedor", nf_dt_emissao: "01/" + mes + "/" + ano, nf_modelo: "55", nf_forma_pagto: "PIX",
      }));
      return route.fulfill({ json: { vendas } });
    });
    await page.goto("/vendas?empresa=" + encodeURIComponent(empresaId) + "&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    // A entrada com recorte aplicado já consulta a base compartilhada. O teste
    // de detalhe aguarda a tabela, sem repetir a consulta nem depender do colapso mobile.

    const barra=page.getByRole("region",{name:"Controles da visão",exact:true});
    const acoes=barra.getByRole("button",{name:"Ações",exact:true});
    const exportar=barra.getByRole("button",{name:"Exportar",exact:true});
    const viewport = page.viewportSize();
    if (!viewport) throw Error("Viewport ausente");
    // ReportToolbar recolhe ações abaixo de sm, independentemente do projeto Playwright.
    // A mesma spec cobre Chromium mobile e WebKit/iPhone.
    if (viewport.width < 640) {
      await expect(acoes).toHaveAttribute("aria-expanded","false");
      await expect(exportar).toBeHidden();
      await acoes.click();
      await expect(acoes).toHaveAttribute("aria-expanded","true");
    } else {
      await expect(acoes).toBeHidden();
    }
    await expect(exportar).toBeVisible();
    const busca=page.getByRole("region",{name:"Busca e filtros dos resultados",exact:true});
    await expect.poll(async()=>{const a=await barra.boundingBox(),b=await busca.boundingBox();return Boolean(a&&b&&a.y+a.height<=b.y+1);}).toBe(true);
    const tabela = page.getByRole("region", { name: "Notas fiscais emitidas", exact: true });
    const abrir = tabela.getByRole("button", { name: "Abrir detalhe", exact: true }).first();
    await expect(abrir).toBeVisible();
    await expect(abrir).toBeEnabled();
    await abrir.focus();
    await page.keyboard.press("Enter");
    const dialogo = page.getByRole("dialog", { name: /^NF / });
    await expect(dialogo).toBeVisible();
    await expect(dialogo).toHaveAttribute("data-detail-dialog", "");
    await expect(dialogo.getByRole("region", { name: "Itens da nota fiscal", exact: true })).toBeVisible();
    await expect.poll(async () => {
      const box = await dialogo.boundingBox();
      if (!box) return Infinity;
      return viewport.width >= 640
        ? Math.max(Math.abs(box.x + box.width / 2 - viewport.width / 2), Math.abs(box.y + box.height / 2 - viewport.height / 2))
        : Math.max(Math.abs(box.x), Math.abs(box.y + box.height - viewport.height));
    }).toBeLessThanOrEqual(3);
    await page.keyboard.press("Tab");
    await expect.poll(() => dialogo.evaluate(el => el.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialogo).not.toBeVisible();
    await expect(abrir).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  } finally {
    fixture("delete-dashboard");
  }
});
