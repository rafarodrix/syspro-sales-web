import { expect, test } from "@playwright/test";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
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
    custoTotalMercadorias: 7380, margemBruta: 4920, margemBrutaPercentual: 40,
    coberturaCusto: 100, custoEstoqueAquisicao: 3075, custoEstoqueReposicao: 3690,
  },
};

test("Compras: tamanho real, navegação, filtro e restauração da preferência", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }) });
  const empresa = await prisma.empresa.create({ data: { cnpj: "00000000000001", razaoSocial: "Fixture E2E Compras", empresaCodigo: "99999" } });
  try {
  // Resposta determinística somente no navegador do teste. Sem chamadas à API de clientes.
  await page.route("**/api/relatorios/compras", route => route.fulfill({ json: relatorio }));
  await page.goto("/relatorios/compras?empresa=" + encodeURIComponent(empresa.id));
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
  await page.getByRole("button", { name: "Consultar", exact: true }).click();
  await expect(tamanho).toHaveValue("5");
  await expect(linhas).toHaveCount(5);
  await page.getByLabel("Buscar por descrição, código ou marca...").fill("Produto teste 12");
  await expect(paginacao).toContainText("1–4 de 4 produtos");
  await expect(linhas).toHaveCount(4);
  } finally {
    try { await prisma.empresa.delete({ where: { id: empresa.id } }); } finally { await prisma.$disconnect(); }
  }
});
