import {test,expect} from "@playwright/test";
for(const width of [320,390,1440])test("Visão 360 sem overflow "+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto("/dashboard");
 await expect(page.getByRole("heading",{name:"Visão 360°",exact:true})).toBeVisible();
 const exportar = page.getByRole("button",{name:"Exportar dashboard",exact:true});
 await expect(exportar).toBeVisible();
 await expect(exportar).toBeEnabled();
 await expect(page.getByRole("button",{name:"PDF executivo",exact:true})).toHaveCount(0);
 await exportar.click();
 await expect(page.getByRole("menuitem",{name:/PDF executivo/})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:"CSV executivo",exact:true})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:"Excel executivo (.xlsx)",exact:true})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:"PDF de vendas",exact:true})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:/CSV de análises/})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:/Excel de análises/})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:/PDF de análises/})).toBeVisible();
 await expect(page.getByRole("menuitem",{name:"Imprimir",exact:true})).toBeVisible();
 await page.keyboard.press("Escape");
 await expect(exportar).toBeFocused();
 await expect(page.locator("main")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("Preferências do dashboard são restauradas sem alterar o recorte",async({page})=>{
 await page.goto("/dashboard?periodoInicial=2026-12-01&periodoFinal=2026-12-17");
 await page.getByRole("button",{name:"Preferências do dashboard"}).click();
 const rankings=page.getByRole("checkbox",{name:"Exibir rankings e distribuições comerciais"});
 await rankings.uncheck();
 await page.getByRole("button",{name:"Concluir",exact:true}).click();
 await page.reload();
 await page.getByRole("button",{name:"Preferências do dashboard"}).click();
 await expect(rankings).not.toBeChecked();
 await page.getByRole("button",{name:"Restaurar padrão",exact:true}).click();
 await expect(rankings).toBeChecked();
 await page.getByRole("button",{name:"Concluir",exact:true}).click();
 expect(new URL(page.url()).searchParams.get("periodoInicial")).toBe("2026-12-01");
});
