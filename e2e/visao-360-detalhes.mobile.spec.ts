import {test,expect} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import type {VendaComEmpresa} from "../src/lib/syspro-api";

test("Dashboard: dados completos, foco, reflow e CSV analítico",async({page,browserName},testInfo)=>{
 test.setTimeout(120_000);
 if(process.env.DATABASE_URL!=="file:./e2e.db")throw Error("Banco E2E isolado obrigatório");
 const fixture=(operation:string)=>execFileSync(process.execPath,["--import","tsx","scripts/e2e-empresa.ts",operation],{encoding:"utf8"}).trim();
 const empresaId=fixture("create-dashboard");
 try{
  await page.route("**/api/vendas",route=>{
   const {dtInicial}=route.request().postDataJSON() as {dtInicial:string};
   const [ano,mes]=dtInicial.split("-");
   const vendas:VendaComEmpresa[]=Array.from({length:130},(_,i)=>({
    empresa_codigo:"99998",empresa_id:empresaId,empresa_nome:"Fixture E2E Dashboard",nf_numero:String(i+1),cliente_nome:"Cliente "+i,cliente_cidade:"Cidade",cliente_uf:"MG",produto_id:String(i+1),produto_descricao:"Produto teste "+String(i+1).padStart(3,"0"),produto_departamento:"Departamento "+i%20,produto_un:"UN",produto_qtde:1,produto_vlr_item:100,produto_vlr_total_item:100,produto_vlr_icms_stb:0,produto_vlr_desconto:0,produto_vlr_frete:0,produto_vlr_custo_reposicao:i%2===0?60:0,vendedor_nome:"Vendedor",nf_dt_emissao:"01/"+mes+"/"+ano,nf_modelo:"55",nf_forma_pagto:"PIX"
   }));
   return route.fulfill({json:{vendas}});
  });
  for(const pattern of ["**/api/relatorios/compras","**/api/pedidos?*","**/api/financeiro/titulos"]){
   await page.route(pattern,route=>route.fulfill({status:503,json:{error:"Domínio indisponível na fixture"}}));
  }
  await page.goto("/dashboard?empresa="+encodeURIComponent(empresaId)+"&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
  const filtros=page.getByRole("button",{name:"Filtros e período",exact:true});
  await filtros.click();
  const dialogo=page.getByRole("dialog",{name:"Filtros e período",exact:true});
  await expect(dialogo).toBeVisible();
  const inicio=Date.now();
  await dialogo.getByRole("button",{name:"Aplicar filtros",exact:true}).click();
  await expect(dialogo).not.toBeVisible();
  await expect(filtros).toBeFocused();
  await expect(page.getByText("Atualizando o recorte aplicado.",{exact:false})).not.toBeVisible();
  await expect(page.getByText("Carregando comparativo…",{exact:true})).not.toBeVisible();
  await expect(page.getByText("Evolução diária",{exact:true})).toBeVisible();
  const tempoConsulta=Date.now()-inicio;
  const indicadores=page.getByRole("region",{name:"Indicadores principais",exact:true});
  await expect(indicadores).toContainText("comparação requer cobertura completa");
  await expect(indicadores.getByText("Base de custo parcial ou não confirmada",{exact:true})).toBeVisible();
  const evolucao=page.getByRole("group",{name:"Métrica da evolução diária",exact:true});
  await evolucao.getByRole("button",{name:"Faturamento",exact:true}).click();
  await expect(evolucao.getByRole("button",{name:"Faturamento",exact:true})).toHaveAttribute("aria-pressed","true");
  const pontos=page.locator("[data-ponto-evolucao]");
  await expect(page.locator("[data-ponto-evolucao][tabindex='0']")).toHaveCount(1);
  await pontos.first().focus();
  await expect(pontos.first()).toBeFocused();
  await pontos.first().press("ArrowRight");
  await expect(pontos.nth(1)).toBeFocused();
  await expect(page.locator("[data-chart-inspection]")).toContainText("02/12/2026");
  const plot=page.locator("[data-evolution-plot]");
  const box=await plot.boundingBox();
  if(!box)throw Error("Gráfico de evolução indisponível");
  await plot.click({position:{x:Math.floor(box.width*.99),y:Math.floor(box.height/2)}});
  await expect(pontos.last()).toBeFocused();
  await expect(page.locator("[data-chart-inspection]")).toContainText("17/12/2026");
  for(const rotulo of ["Vendedor com maior faturamento","Departamento líder","Forma de pagamento predominante"])await expect(page.getByText(rotulo,{exact:true})).toBeVisible();
  const diagnostico=page.getByRole("heading",{name:"Diagnóstico avançado"}).locator("../..");
  const expandir=diagnostico.getByRole("button",{name:"Expandir",exact:true});
  if(await expandir.isVisible())await expandir.click();
  const rentabilidade=page.getByRole("heading",{name:"Rentabilidade diária",exact:true}).locator("..");
  const metricasRentabilidade=rentabilidade.getByRole("group",{name:"Métrica de rentabilidade",exact:true});
  await metricasRentabilidade.getByRole("button",{name:"Margem bruta coberta",exact:true}).click();
  await expect(metricasRentabilidade.getByRole("button",{name:"Margem bruta coberta",exact:true})).toHaveAttribute("aria-pressed","true");
  await metricasRentabilidade.getByRole("button",{name:"Lucro bruto coberto",exact:true}).click();
  await rentabilidade.getByText(/Dados do gráfico/).click();
  const dadosRentabilidade=rentabilidade.getByRole("region",{name:"Rentabilidade diária",exact:true});
  await expect(dadosRentabilidade.getByRole("columnheader",{name:"Lucro bruto coberto"})).toBeVisible();
  await expect(dadosRentabilidade.locator("tbody tr").first()).toContainText("50,0%");
  await expect(dadosRentabilidade.locator("tbody tr").first()).toContainText("Parcial");
  await expect(dadosRentabilidade.locator("tbody tr").first()).toContainText("R$ 2.600,00");
  const painel=page.getByRole("heading",{name:"Pareto de produtos",exact:true}).locator("..");
  const t=Date.now();
  await painel.locator("summary").click();
  const tabela=painel.getByRole("region",{name:"Pareto de produtos",exact:true});
  await expect(tabela.locator("tbody tr")).toHaveCount(25);
  const tempoTabela=Date.now()-t;
  const paginacao=painel.getByRole("navigation",{name:"Paginação de registros"});
  await expect(paginacao).toContainText("1–25 de 130 registros");
  await paginacao.getByRole("button",{name:"Próxima página",exact:true}).click();
  await expect(paginacao).toContainText("26–50 de 130 registros");
  for(const width of [390,320]){
   await page.setViewportSize({width,height:844});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
  const root=page.locator("html"),modoInicial=await root.getAttribute("data-mode");
  const mudarModo=async(modo:string,rotulo:string)=>{
   if(await root.getAttribute("data-mode")!==modo){
    await page.getByRole("button",{name:/Menu da conta de/}).filter({visible:true}).click();
    // Em mobile os modos ficam no menu principal, sem submenu lateral.
    await page.getByRole("menuitemradio",{name:rotulo,exact:true}).click();
    await expect(page.getByRole("menuitemradio",{name:rotulo,exact:true})).not.toBeVisible();
    await expect(page.getByRole("button",{name:/Menu da conta de/}).filter({visible:true})).toBeEnabled();
   }
   await expect(root).toHaveAttribute("data-mode",modo);
  };
  for(const [modo,rotulo] of [["light","Claro"],["dark","Escuro"]]){
   await mudarModo(modo,rotulo);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
   await testInfo.attach("dashboard-"+modo,{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  }
  if(modoInicial==="system"||modoInicial==="light")await mudarModo(modoInicial,modoInicial==="system"?"Sistema":"Claro");
  await page.getByRole("button",{name:"Exportar dashboard",exact:true}).click();
  const csv=page.getByRole("menuitem",{name:/CSV de análises/});
  await expect(csv).toBeEnabled();
  await csv.click();
  const [download]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Baixar CSV",exact:true}).click()]);
  const path=await download.path();if(!path)throw Error("CSV ausente");
  const conteudo=readFileSync(path,"utf8");
  expect(conteudo).toContain("Produto teste 130");
  expect(conteudo).toContain("Lucro bruto coberto");
  expect(conteudo).toContain("Vendedor com maior faturamento");
  expect(conteudo).toContain("Pareto de produtos — detalhes");
  expect(conteudo).toContain("2026-12-01 a 2026-12-17");
  await testInfo.attach("observacao-dashboard",{body:JSON.stringify({browserName,registros:130,tempoConsultaMs:tempoConsulta,tempoAberturaTabelaMs:tempoTabela,escopo:"observação E2E; não é INP"},null,2),contentType:"application/json"});
 }finally{fixture("delete-dashboard");}
});
