import { test, expect } from "@playwright/test";
test("Oportunidades é uma página independente e preserva o período na navegação",async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto("/dashboard?periodoInicial=2026-12-01&periodoFinal=2026-12-17");
 await expect(page.getByRole("heading",{name:"Visão 360°",exact:true})).toBeVisible();
 await expect(page.getByRole("region",{name:"Central de oportunidades",exact:true})).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Central de oportunidades",exact:true})).toHaveCount(0);
 await expect(page.getByRole("link",{name:"Ver oportunidades",exact:true})).toHaveCount(0);
 await page.getByRole("link",{name:"Oportunidades",exact:true}).filter({visible:true}).click();
 await expect(page).toHaveURL(/\/oportunidades\?/);
 await expect(page.getByRole("heading",{name:"Central de oportunidades",exact:true})).toBeVisible();
 expect(new URL(page.url()).searchParams.get("periodoInicial")).toBe("2026-12-01");
 await expect(page.getByRole("region",{name:"Carteira de oportunidades",exact:true}).first()).toBeVisible();
 await expect(page.getByText("Evolução diária",{exact:true})).toHaveCount(0);
 const carteira=page.getByRole("region",{name:"Carteira de oportunidades",exact:true}).first();
 await expect(carteira.locator("[data-metrics-strip=relatorio] [data-metric-label]")).toHaveCount(4);
 const atalhos=carteira.getByRole("group",{name:"Atalhos da carteira"});
 await atalhos.getByRole("button",{name:"Alta prioridade",exact:true}).click();
 await expect(atalhos.getByRole("button",{name:"Alta prioridade",exact:true})).toHaveAttribute("aria-pressed","true");
 await atalhos.getByRole("button",{name:"Vencidas",exact:true}).click();
 await expect(atalhos.getByRole("button",{name:"Vencidas",exact:true})).toHaveAttribute("aria-pressed","true");
 await atalhos.getByRole("button",{name:"Todas",exact:true}).click();
 await expect(atalhos.getByRole("button",{name:"Todas",exact:true})).toHaveAttribute("aria-pressed","true");
 for(const width of [320,390,1440]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
 }
});
