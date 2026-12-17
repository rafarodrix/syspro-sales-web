import {test,expect} from "@playwright/test";
test("manifesto e contingência públicos sem sessão",async({playwright,baseURL})=>{
 const req=await playwright.request.newContext({baseURL,storageState:{cookies:[],origins:[]}});
 try{
  const manifesto=await req.get("/manifest.webmanifest",{maxRedirects:0});
  expect(manifesto.ok()).toBe(true);
  const dados = await manifesto.json();
  expect(dados).toMatchObject({short_name:"Syspro Reports",id:"/",start_url:"/",scope:"/",display:"standalone"});
  const sw=await req.get("/sw.js",{maxRedirects:0});
  expect(sw.ok()).toBe(true);
  expect(sw.headers()["cache-control"]).toContain("no-store");
  const offline=await req.get("/offline.html",{maxRedirects:0});
  expect(offline.ok()).toBe(true);
  expect(await offline.text()).toContain("Nenhum dado empresarial");
 }finally{await req.dispose();}
});
