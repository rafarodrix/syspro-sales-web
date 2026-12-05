import {test,expect,type Route} from "@playwright/test";
test("worker cacheia exclusivamente contingência pública",async({page,context})=>{
 await page.goto("/dashboard");
 await page.evaluate(async()=>{await navigator.serviceWorker.register("/sw.js",{scope:"/"});await navigator.serviceWorker.ready;});
 await page.goto("/dashboard");
 await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true);
 const entradas=await page.evaluate(async()=>{const nomes=(await caches.keys()).filter(k=>k.startsWith("syspro-public-offline-"));return (await Promise.all(nomes.map(async n=>(await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname)))).flat();});
 expect(entradas).toEqual(["/offline.html"]);
 // Simulate a failed upstream connection at the worker-owned fetch, rather
 // than relying on page offline emulation to reach the worker's network stack.
 const alvo = new URL("/dashboard?offline-test=1",page.url()).href;
 let interrupcoes = 0;
 const interromper = async (route: Route) => {
   if (route.request().serviceWorker()) {
     interrupcoes++;
     await route.abort("internetdisconnected");
   } else {
     await route.continue();
   }
 };
 await context.route(alvo, interromper);
 try {
   const resposta = await page.goto("/dashboard?offline-test=1");
   expect(interrupcoes).toBeGreaterThan(0);
   expect(resposta?.fromServiceWorker()).toBe(true);
   expect(resposta?.status()).toBe(503);
   await expect(page.getByRole("heading",{name:"Sem conexão com o servidor"})).toBeVisible();
   expect(resposta?.headers()["cache-control"]).toContain("no-store");
   await expect(page.getByText("Nenhum dado empresarial é armazenado nesta tela.")).toBeVisible();
 } finally { await context.unroute(alvo, interromper); }
 const recuperada = await page.goto(alvo);
 expect(recuperada?.status()).toBe(200);
 await expect(page.getByRole("heading",{name:"Sem conexão com o servidor"})).toHaveCount(0);
 await expect(page.locator("main")).toBeVisible();
});
test("navegação autenticada não permite cache HTTP",async({page})=>{
 const r=await page.goto("/dashboard");
 expect(r?.headers()["cache-control"]).toContain("no-store");
});
