import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { VendaComEmpresa } from "../src/lib/syspro-api";

test("Dashboard, relatórios e vendas reutilizam o recorte autorizado durante a navegação", async ({ page }) => {
  test.setTimeout(120_000);
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create-dashboard");
  try {
    await page.setViewportSize({ width: 1440, height: 960 });
    const chamadas: {empresaId:string;dtInicial:string;dtFinal:string;forcarAtualizacao?:boolean}[]=[];
    await page.route("**/api/vendas", route => {
      const consulta=route.request().postDataJSON() as typeof chamadas[number];
      chamadas.push(consulta);
      const {dtInicial}=consulta;
      const [ano, mes] = dtInicial.split("-");
      const vendas: VendaComEmpresa[] = Array.from({ length: 27 }, (_, i) => ({
        empresa_codigo: "99998", empresa_id: empresaId, empresa_nome: "Fixture E2E Dashboard",
        nf_numero: String(i + 1), cliente_nome: "Cliente " + i, cliente_cidade: "Cidade", cliente_uf: "MG",
        fornecedor_nome: "Fornecedor " + i, produto_id: String(i + 1), produto_descricao: "Produto " + i,
        produto_departamento: "Departamento", produto_un: "UN", produto_qtde: 1, produto_vlr_item: 100,
        produto_vlr_total_item: 100, produto_vlr_icms_stb: 0, produto_vlr_desconto: 0, produto_vlr_frete: 0,
        produto_vlr_custo_reposicao: 60, vendedor_nome: "Vendedor", nf_dt_emissao: "01/" + mes + "/" + ano,
        nf_modelo: "55", nf_forma_pagto: "PIX",
      }));
      return route.fulfill({ json: { vendas } });
    });
    await page.goto("/dashboard?empresa="+encodeURIComponent(empresaId)+"&periodoInicial=2026-12-01&periodoFinal=2026-12-17");
    await expect(page.getByRole("heading",{name:"Visão 360°",exact:true})).toBeVisible();
    await expect.poll(()=>chamadas.length).toBe(2);
    await page.getByRole("link",{name:"Curva ABC",exact:true}).first().click();
    await expect(page.getByRole("heading",{name:"Curva ABC",exact:true})).toBeVisible();
    await expect(page.getByRole("group",{name:"Curva ABC por"})).toBeVisible();
    expect(chamadas).toHaveLength(2);
    await page.getByRole("link",{name:"Clientes",exact:true}).first().click();
    await expect(page.getByRole("heading",{name:"Clientes",exact:true})).toBeVisible();
    expect(chamadas).toHaveLength(2);
    await page.getByRole("link",{name:"Vendas",exact:true}).first().click();
    await expect(page.getByRole("heading",{name:"Vendas",exact:true})).toBeVisible();
    expect(chamadas).toHaveLength(2);
    await page.getByRole("link",{name:"Oportunidades",exact:true}).first().click();
    await expect(page.getByRole("heading",{name:"Central de oportunidades",exact:true})).toBeVisible();
    expect(chamadas).toHaveLength(2);
    await page.getByRole("link",{name:"Curva ABC",exact:true}).first().click();
    await expect(page.getByRole("group",{name:"Curva ABC por"})).toBeVisible();
    await page.getByRole("region",{name:"Consulta e filtros"}).getByRole("button",{name:"Consultar",exact:true}).click();
    await expect.poll(()=>chamadas.length).toBe(4);
    expect(chamadas.slice(2).every(c=>c.forcarAtualizacao===true)).toBe(true);
    await page.getByRole("link",{name:"Sazonalidade & Evolução",exact:true}).first().click();
    await expect(page.getByRole("heading",{name:"Sazonalidade & Evolução",exact:true})).toBeVisible();
    expect(chamadas).toHaveLength(4);
    await page.getByRole("region",{name:"Consulta e filtros"}).getByRole("button",{name:"Consultar",exact:true}).click();
    await expect.poll(()=>chamadas.length).toBe(5);
    expect(chamadas[4].forcarAtualizacao).toBe(true);
  } finally { fixture("delete-dashboard"); }
});
