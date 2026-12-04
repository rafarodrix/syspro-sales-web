import {test,expect} from "@playwright/test";
test("manifesto e contingência públicos sem sessão",async({playwright,baseURL})=>{
 const req=await playwright.request.newContext({baseURL,storageState:{cookies:[],origins:[]}});
 try{
  const manifesto=await req.get("/manifest.webmanifest",{maxRedirects:0});
  expect(manifesto.ok()).toBe(true);
  expect((await manifesto.json()).short_name).toBe("Syspro ERP");
  const sw=await req.get("/sw.js",{maxRedirects:0});
  expect(sw.ok()).toBe(true);
  expect(sw.headers()["cache-control"]).toContain("no-store");
  const offline=await req.get("/offline.html",{maxRedirects:0});
  expect(offline.ok()).toBe(true);
  expect(await offline.text()).toContain("Nenhum dado empresarial");
 }finally{await req.dispose();}
});
