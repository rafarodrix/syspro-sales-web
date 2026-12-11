import { expect, test } from "@playwright/test";

test("estoque usa uma tela única para o Kardex por grupo de estoque", async ({ page }) => {
  await page.goto("/estoque");

  await expect(page.getByRole("heading", { name: "Kardex por Produto", exact: true })).toBeVisible();
  await expect(page.getByLabel("Código auxiliar do produto")).toBeVisible();
  await expect(page.getByRole("button", { name: "Consultar" }).first()).toBeDisabled();
  await expect(page.getByRole("tab")).toHaveCount(0);
  // Interagir com o seletor confirma que a interface cliente já está ativa.
  await page.getByRole("combobox", { name: "Atalhos de período" }).click();
  await page.getByRole("option", { name: "7 dias", exact: true }).click();
  await page.getByLabel("Data inicial").fill("2020-01-01");
  await expect(page.getByLabel("Data inicial")).toHaveValue("2020-01-01");
  await page.getByLabel("Data final").fill("2026-01-01");
  await expect(page.getByLabel("Data final")).toHaveValue("2026-01-01");
  await page.getByLabel("Código auxiliar do produto").fill("5374");
  await expect(page.getByLabel("Código auxiliar do produto")).toHaveValue("5374");
  await expect(page.getByLabel("Data inicial")).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("button", { name: "Consultar" })).toBeEnabled();
});

test("vendas abre com o painel de consulta e o resumo de filtros", async ({ page }) => {
  await page.goto("/vendas");

  await expect(page.getByRole("button", { name: "Consultar" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Vendas", exact: true })).toBeVisible();
  const filtros = page.getByRole("region", { name: "Consulta e filtros" });
  await expect(filtros.getByLabel("Data inicial")).toBeVisible();
  await expect(filtros.getByLabel("Data final")).toBeVisible();
  await expect(filtros.getByRole("button", { name: "Consultar" })).toBeVisible();
});
