import {test,expect} from "@playwright/test";
for(const width of [320,390,1440])test("Visão 360 sem overflow "+width,async({page})=>{
 await page.setViewportSize({width,height:900});
 await page.goto("/dashboard");
 await expect(page.getByRole("heading",{name:"Visão 360°",exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"PDF executivo"})).toBeVisible();
 await expect(page.locator("main")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
