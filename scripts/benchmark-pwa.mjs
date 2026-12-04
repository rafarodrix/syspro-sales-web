import { chromium } from "@playwright/test";
const base=process.env.REPORTS_BENCHMARK_URL;
if(!base)throw Error("Defina REPORTS_BENCHMARK_URL para um ambiente de teste autorizado.");
const browser=await chromium.launch();
try{for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:844}});
 const page=await context.newPage();
 for(let i=0;i<3;i++){
  await page.goto(new URL("/login",base).href,{waitUntil:"load"});
  const medidas=await page.evaluate(()=>{const n=performance.getEntriesByType("navigation")[0];return {dom:n.domContentLoadedEventEnd,load:n.loadEventEnd,transfer:n.transferSize,recursos:performance.getEntriesByType("resource").length};});
  console.log(JSON.stringify({width,rodada:i+1,...medidas}));
 }
 await context.close();
}}finally{await browser.close();}
