import { test, expect } from "@playwright/test";

test("Central de oportunidades: indicadores compactos, filtros e toque", async ({ page }) => {
  await page.goto("/oportunidades");
  const carteira=page.getByRole("region",{name:"Carteira de oportunidades",exact:true}).first();
  await expect(carteira).toBeVisible();
  await expect(carteira.locator("[data-metrics-strip=relatorio] [data-metric-label]")).toHaveCount(4);
  const barra=carteira.getByRole("region",{name:"Controles da visão",exact:true});
  const acoes=barra.getByRole("button",{name:"Ações",exact:true});
  const viewport=page.viewportSize();
  if (!viewport) throw Error("Viewport ausente");
  if (viewport.width < 640) {
    await expect(acoes).toHaveAttribute("aria-expanded","false");
    await acoes.click();
    await expect(acoes).toHaveAttribute("aria-expanded","true");
  } else {
    await expect(acoes).toBeHidden();
  }
  await expect(barra.getByRole("button",{name:"Visualizar lista",exact:true})).toBeVisible();
  const busca=carteira.getByRole("region",{name:"Busca e filtros dos resultados",exact:true});
  await expect.poll(async()=>{const a=await barra.boundingBox(),b=await busca.boundingBox();return Boolean(a&&b&&a.y+a.height<=b.y+1);}).toBe(true);
  const filtros=carteira.getByRole("button",{name:"Filtros da carteira",exact:true});
  await expect(filtros).toBeEnabled();
  await filtros.tap();
  const dialogo=page.getByRole("dialog",{name:"Filtros da carteira",exact:true});
  await expect(dialogo).toBeVisible();
  // The modal hides the background from the accessibility tree while open.
  const acionador = page.getByRole("button",{name:"Filtros da carteira",exact:true,includeHidden:true});
  await expect(acionador).toHaveAttribute("aria-expanded","true");
  await expect(dialogo.getByLabel("Domínio",{exact:true})).toBeVisible();
  await expect(dialogo.getByLabel("Responsável",{exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogo).not.toBeVisible();
  await expect(filtros).toBeFocused();
  await expect(filtros).toHaveAttribute("aria-expanded","false");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
