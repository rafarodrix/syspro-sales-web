import { test, expect } from "@playwright/test";

test("Central de oportunidades: indicadores compactos, filtros e toque", async ({ page }) => {
  await page.goto("/oportunidades");
  const carteira=page.getByRole("region",{name:"Carteira de oportunidades",exact:true}).first();
  await expect(carteira).toBeVisible();
  await expect(carteira.locator("[data-metrics-strip=relatorio] [data-metric-label]")).toHaveCount(4);
  const filtros=carteira.getByRole("button",{name:"Filtros da carteira",exact:true});
  await expect(filtros).toBeEnabled();
  await filtros.tap();
  await expect(filtros).toHaveAttribute("aria-expanded","true");
  const dialogo=page.getByRole("dialog",{name:"Filtros da carteira",exact:true});
  await expect(dialogo).toBeVisible();
  await expect(dialogo.getByLabel("Domínio",{exact:true})).toBeVisible();
  await expect(dialogo.getByLabel("Responsável",{exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogo).not.toBeVisible();
  await expect(filtros).toBeFocused();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
