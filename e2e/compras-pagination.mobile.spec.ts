import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import type { ItemRelatorioCompras, RelatorioCompras } from "../src/lib/relatorio-compras";

const itens: ItemRelatorioCompras[] = Array.from({ length: 123 }, (_, i) => ({
  codigo: String(i + 1).padStart(4, "0"), produto: "Produto teste " + String(i + 1).padStart(3, "0"),
  produtoId: String(i + 1), unidade: "UN", curva: "A", quantidadeVendida: 10,
  quantidadeDevolvida: 0, quantidadeLiquidaReal: 10, demandaLiquida: 10,
  taxaDevolucao: 0, valorVendido: 100, valorDevolvido: 0, valorVendaLiquida: 100,
  taxaDevolucaoValor: 0, estoqueAtual: 5, mediaDiaria: 1, coberturaDias: 5,
  diasComEstoque: 10, diasEmRuptura: 0, semBaseEstoque: false, dataUltimoMovimento: null,
  custoAquisicaoMedio: 5, custoReposicaoMedio: 6, custoTotalMercadorias: 60,
  margemBrutaPercentual: 40, custoEstoqueAquisicao: 25, custoEstoqueReposicao: 30,
}));
const relatorio: RelatorioCompras = {
  itens,
  resumo: {
    totalProdutos: 123, quantidadeVendida: 1230, quantidadeDevolvida: 0,
    quantidadeLiquidaReal: 1230, demandaLiquida: 1230, taxaDevolucao: 0,
    valorVendido: 12300, valorDevolvido: 0, valorVendaLiquida: 12300,
    taxaDevolucaoValor: 0, produtosSemSaldo: 0, produtosSemSaldoLocalizado: 0,
    receitaLiquidaComCustoReposicao: 12300, produtosComCMV: 123,
    custoTotalMercadorias: 7380, margemBruta: 4920, margemBrutaPercentual: 40,
    coberturaCusto: 100, custoEstoqueAquisicao: 3075, custoEstoqueReposicao: 3690,
    produtosValorizadosAquisicao: 123, produtosValorizadosReposicao: 123, produtosComSaldo: 123,
  },
};

test("Compras: tamanho real, navegação, filtro e restauração da preferência", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create");
  try {
  // Resposta determinística somente no navegador do teste. Sem chamadas à API de clientes.
  await page.route("**/api/relatorios/compras", route => route.fulfill({ json: relatorio }));
  await page.goto("/relatorios/compras?empresa=" + encodeURIComponent(empresaId));
  await page.getByRole("button", { name: "Filtros e período", exact: true }).click();
  await page.getByRole("button", { name: "Consultar", exact: true }).click();
  const tabela = page.getByRole("region", { name: "Produtos para análise de compra", exact: true });
  const paginacao = page.getByRole("navigation", { name: "Paginação de produtos" });
  const tamanho = paginacao.getByLabel("Registros por página");
  const linhas = tabela.locator("tbody > tr");
  await expect(tamanho).toBeEnabled();
  for (const quantidade of [5, 15, 25, 50, 100]) {
    await tamanho.selectOption(String(quantidade));
    await expect(linhas).toHaveCount(quantidade);
    await expect(paginacao).toContainText("1–" + quantidade + " de 123 produtos");
  }
  await paginacao.getByRole("button", { name: "Próxima página" }).click();
  await expect(linhas).toHaveCount(23);
  await expect(paginacao).toContainText("101–123 de 123 produtos");
  await tamanho.selectOption("5");
  await expect(linhas).toHaveCount(5);
  await expect(paginacao).toContainText("1–5 de 123 produtos");
  await page.reload();
  await page.getByRole("button", { name: "Filtros e período", exact: true }).click();
  await page.getByRole("button", { name: "Consultar", exact: true }).click();
  await expect(tamanho).toHaveValue("5");
  await expect(linhas).toHaveCount(5);
  await page.getByLabel("Buscar por descrição, código ou marca...").fill("Produto teste 12");
  // A busca global sem aspas combina termos em qualquer posição (012, 112, 120–123).
  await expect(paginacao).toContainText("1–5 de 6 produtos");
  await page.getByLabel("Buscar por descrição, código ou marca...").fill('"Produto teste 12"');
  await expect(page.getByRole("status", { name: "Total de produtos" })).toContainText("1–4 de 4 produtos");
  await expect(paginacao).toHaveCount(0);
  await expect(linhas).toHaveCount(4);
  await page.getByLabel("Buscar por descrição, código ou marca...").fill("");
  await expect(tamanho).toHaveValue("5");
  await expect(linhas).toHaveCount(5);
  } finally {
    fixture("delete");
  }
});

test("Compras: painel TABLECORE14, reset visual e arquivo completo", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create");
  try {
    await page.route("**/api/relatorios/compras", route => route.fulfill({ json: relatorio }));
    await page.goto("/relatorios/compras?empresa=" + encodeURIComponent(empresaId));
    await page.getByRole("button", { name: "Filtros e período", exact: true }).click();
    await page.getByRole("button", { name: "Consultar", exact: true }).click();
    const tabela=page.getByRole("region",{name:"Produtos para análise de compra"});
    const paginacao=page.getByRole("navigation",{name:"Paginação de produtos"});
    const trigger=page.getByRole("button",{name:"Preferências da tabela"});
    const acoes=page.getByRole("button",{name:"Ações",exact:true});
    await expect(tabela).toBeVisible();
    await expect.poll(async()=>await acoes.isVisible()||await trigger.isVisible()).toBe(true);
    if(await acoes.isVisible()&&await acoes.getAttribute("aria-expanded")!=="true")await acoes.click();
    await expect(trigger).toBeEnabled();
    await paginacao.getByLabel("Registros por página").selectOption("25");
    await tabela.getByRole("button",{name:"Descrição",exact:true}).click();
    await expect(tabela.getByRole("columnheader").filter({has:page.getByRole("button",{name:"Descrição",exact:true})})).toHaveAttribute("aria-sort","ascending");
    await paginacao.getByRole("button",{name:"Próxima página"}).click();
    await expect(paginacao).toContainText("26–50 de 123 produtos");
    await trigger.click();
    await page.getByRole("tab",{name:"Exibição"}).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab",{name:"Colunas"})).toBeFocused();
    await expect(page.getByRole("tab",{name:"Colunas"})).toHaveAttribute("aria-selected","true");
    await expect(page.getByRole("checkbox",{name:/Código/})).toBeDisabled();
    await page.getByRole("checkbox",{name:"Marca",exact:true}).uncheck();
    await page.getByRole("tab",{name:"Ordem"}).click();
    await expect(page.getByText("Fixa",{exact:true})).toBeVisible();
    await page.getByRole("tab",{name:"Larguras"}).click();
    await page.getByRole("spinbutton",{name:"Largura de Descrição (px)"}).fill("240");
    await page.getByRole("button",{name:"Aplicar",exact:true}).click();
    await expect(tabela.getByRole("columnheader").filter({has:page.getByRole("button",{name:"Marca",exact:true})})).toHaveCount(0);
    await expect(tabela.getByRole("columnheader").filter({has:page.getByRole("button",{name:"Descrição",exact:true})})).toHaveAttribute("style", /(?:^|;)\s*width:\s*240px/);
    await expect(paginacao).toContainText("26–50 de 123 produtos");
    await trigger.click();
    await page.getByRole("button",{name:"Restaurar tudo",exact:true}).click();
    await page.getByRole("button",{name:"Aplicar",exact:true}).click();
    await expect(tabela.getByRole("columnheader").filter({has:page.getByRole("button",{name:"Marca",exact:true})})).toBeVisible();
    await expect(tabela.getByRole("columnheader").filter({has:page.getByRole("button",{name:"Descrição",exact:true})})).toHaveAttribute("aria-sort","ascending");
    await expect(paginacao).toContainText("26–50 de 123 produtos");
    // O CSV especializado de Compras mantém contrato de campos explícito e todas as páginas.
    await page.getByRole("button",{name:"Exportar",exact:true}).click();
    await expect(page.getByRole("menuitem",{name:"Excel (.xlsx)",exact:true})).toBeVisible();
    await expect(page.getByRole("menuitem",{name:"PDF",exact:true})).toBeVisible();
    await page.getByRole("menuitem",{name:/CSV completo de compras/}).click();
    const [download]=await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button",{name:"Baixar CSV",exact:true}).click(),
    ]);
    const path=await download.path();
    if(!path)throw Error("CSV ausente");
    const linhas=readFileSync(path,"utf8").trim().split(/\r?\n/);
    expect(linhas).toHaveLength(124);
    expect(linhas[0]).toContain('"Custo reposição (médio)"');
    expect(linhas.some(l=>l.includes('"Produto teste 001"'))).toBe(true);
    expect(linhas.some(l=>l.includes('"Produto teste 123"'))).toBe(true);
  } finally { fixture("delete"); }
});
