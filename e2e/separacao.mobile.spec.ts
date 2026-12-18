import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { PedidoSyspro } from "../src/lib/pedidos";

test("Separação: todos os pedidos, filtros de atendimento e situação sem nova consulta", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], {encoding:"utf8"}).trim();
  const empresaId = fixture("create");
  const pedido: PedidoSyspro = {numero:"1",tipoPedido:"PV",origem:"BALCAO",entrega:true,valor:100,cliente:"Cliente entrega",dataVenda:"2026-12-01",horaVenda:"08:00",horaSeparacao:null,horaConferido:null,horaSaida:null,horaFechamento:null,entregador:null,status:"ABERTO",status2:"PENDENTE",empresaCodigo:"1"};
  let consultas=0;
  try {
    await page.route(url=>url.pathname==="/api/pedidos"&&url.searchParams.get("visao")==="separacao", route=>{
      consultas++;
      return route.fulfill({json:{pedidos:[pedido,{...pedido,numero:"2",cliente:"Cliente balcão",entrega:false,status:"FECHADO",status2:"SEPARADO",horaConferido:"08:10"},{...pedido,numero:"3",cliente:"Cliente cancelado",status:"CANCELADO"},{...pedido,numero:"0",cliente:"Cliente lançamento"},{...pedido,numero:"4",cliente:"Cliente orçamento",tipoPedido:"DAV-OR"}]}});
    });
    await page.goto("/relatorios/separacao?empresa="+encodeURIComponent(empresaId));
    const tabela=page.getByRole("region",{name:"Separação — Analítico",exact:true});
    await expect(tabela.locator("tbody tr")).toHaveCount(3);
    await expect(tabela.getByText("Cliente balcão",{exact:true})).toBeVisible();
    await expect(tabela.getByText("Cliente cancelado",{exact:true})).toBeVisible();
    await expect(tabela.getByText("Cliente lançamento",{exact:true})).toHaveCount(0);
    await page.getByRole("combobox",{name:"Atendimento",exact:true}).click();
    await page.getByRole("option",{name:"Somente balcão",exact:true}).click();
    await expect(tabela.locator("tbody tr")).toHaveCount(1);
    await expect(tabela.getByText("Cliente balcão",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Limpar filtros",exact:true}).click();
    await expect(tabela.locator("tbody tr")).toHaveCount(3);
    await page.getByRole("button",{name:"1 em lançamento",exact:true}).click();
    await expect(tabela.getByText("Cliente lançamento",{exact:true})).toBeVisible();
    await expect(tabela.locator("tbody tr")).toHaveCount(1);
    expect(consultas).toBe(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  } finally { fixture("delete"); }
});
