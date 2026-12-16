import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import type { PedidoSyspro } from "../src/lib/pedidos";

const pedidos: PedidoSyspro[] = Array.from({ length: 123 }, (_, i) => ({
  numero: String(i + 1), tipoPedido: "PV", origem: "BALCAO", entrega: true,
  valor: 100, cliente: "Cliente teste " + String(i + 1).padStart(3, "0"),
  dataVenda: "2026-12-01", horaVenda: "08:00", horaSeparacao: null,
  horaConferido: null, horaSaida: null, horaFechamento: null,
  entregador: null, status: "ABERTO", status2: "PENDENTE", empresaCodigo: "1",
}));

test("Entregas consulta automaticamente e renderiza a quantidade selecionada", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create");
  try {
  let consultas = 0;
  await page.route(url => url.pathname === "/api/pedidos" && url.searchParams.get("visao") === "entregas", async route => {
    consultas++;
    await route.fulfill({ json: { pedidos } });
  });
  await page.goto("/relatorios/entregas?empresa=" + encodeURIComponent(empresaId));
  const tabela = page.getByRole("region", { name: "Entregas — Analítico", exact: true });
  const paginacao = page.getByRole("navigation", { name: "Paginação de pedidos" });
  const tamanho = paginacao.getByLabel("Registros por página");
  await expect(tamanho).toBeEnabled();
  expect(consultas).toBe(1);
  for (const quantidade of [25, 50, 100, 5, 15, 100]) {
    await tamanho.selectOption(String(quantidade));
    await expect(tamanho).toHaveValue(String(quantidade));
    await expect(tabela.locator("tbody > tr")).toHaveCount(quantidade);
    await expect(paginacao).toContainText("1–" + quantidade + " de 123 pedidos");
  }
  await paginacao.getByRole("button", { name: "Próxima página" }).click();
  await expect(tabela.locator("tbody > tr")).toHaveCount(23);
  await tamanho.selectOption("50");
  await expect(tabela.locator("tbody > tr")).toHaveCount(50);
  expect(consultas).toBe(1);
  } finally { fixture("delete"); }
});

test("Entregas distingue falha da API de consulta vazia", async ({ page }) => {
  if (process.env.DATABASE_URL !== "file:./e2e.db") throw new Error("Banco E2E isolado obrigatório");
  const fixture = (operation: string) => execFileSync(process.execPath, ["--import", "tsx", "scripts/e2e-empresa.ts", operation], { encoding: "utf8" }).trim();
  const empresaId = fixture("create");
  try {
  await page.route(url => url.pathname === "/api/pedidos" && url.searchParams.get("visao") === "entregas", route => route.fulfill({ status: 502, json: { error: "Resposta inválida do SysproServer" } }));
  await page.goto("/relatorios/entregas?empresa=" + encodeURIComponent(empresaId));
  await expect(page.getByRole("alert").filter({ hasText: "Resposta inválida do SysproServer" })).toBeVisible();
  await expect(page.getByText("Nenhum pedido encontrado", { exact: true })).toHaveCount(0);
  } finally { fixture("delete"); }
});
