import { expect, test } from "@playwright/test";

test("exibe o portal de login", async ({ page }) => {
  await page.goto("/login");

  await expect(page).toHaveTitle(/SysproERP Reports/i);
  await expect(page.getByRole("heading", { name: "Entrar", exact: true })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});

test("redireciona visitante de rota protegida para o login", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(page.getByRole("heading", { name: "Entrar", exact: true })).toBeVisible();
});

test("permite mostrar e ocultar a senha", async ({page}) => {
  await page.goto("/login");
  const campo = page.getByLabel("Senha", {exact:true});
  await campo.fill("teste-local");
  await page.getByRole("button",{name:"Mostrar senha"}).click();
  await expect(campo).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Ocultar senha"}).click();
  await expect(campo).toHaveAttribute("type","password");
});

for (const mode of ["Claro", "Escuro", "Sistema"] as const) {
  test("aparência do visitante: " + mode, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/login");
    await page.getByRole("button", { name: "Aparência" }).click();
    await page.getByRole("menuitemradio", { name: mode, exact: true }).click();
    const html = page.locator("html");
    await expect(html).toHaveClass(mode === "Claro" ? /\\blight\\b/ : /\\bdark\\b/);
    for (const [label, id] of [["Azul institucional","blue"],["Indigo","indigo"],["Esmeralda","emerald"],["Grafite","graphite"]]) {
      await page.getByRole("button", { name: "Aparência" }).click();
      await page.getByRole("menuitemradio", { name: label, exact: true }).click();
      await expect(html).toHaveAttribute("data-palette", id);
      await page.reload();
      await expect(html).toHaveAttribute("data-palette", id);
    }
  });
}
