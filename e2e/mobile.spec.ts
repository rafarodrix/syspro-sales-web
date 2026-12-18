import { expect, test } from "@playwright/test";

const rotas = [
  "/dashboard",
  "/vendas",
  "/relatorios",
  "/relatorios/entregas",
  "/relatorios/compras",
  "/estoque",
  "/producao",
  "/financeiro/pagar",
  "/financeiro/receber",
  ...["departamentos", "clientes", "margens", "fornecedores", "sazonalidade", "vendedores", "geografico", "financeiro"].map(aba => `/relatorios?aba=${aba}`),
  "/usuarios",
  "/configuracoes",
];

for (const rota of rotas) {
  test(`${rota} permanece utilizável em viewport mobile`, async ({ page }, testInfo) => {
    const erros: string[] = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    page.on("console", (mensagem) => {
      if (mensagem.type() === "error") erros.push(`${mensagem.text()} [${mensagem.location().url || "origem desconhecida"}]`);
    });

    const respostasFalhas: string[] = [];
    page.on("response", (resposta) => {
      if (resposta.status() >= 400) respostasFalhas.push(`${resposta.status()} ${resposta.request().method()} ${resposta.url()}`);
    });
    // A matriz de layout usa contextos descartáveis com a mesma sessão.
    // Isola o polling de saúde; o contrato real e o rate limit são testados separadamente.
    await page.route("**/api/empresas/status", route => route.fulfill({ status: 200, json: { estados: [] } }));
    await page.goto(rota);
    await expect(page.locator("main")).toBeVisible();

    const dimensoes = await page.evaluate(() => ({
      largura: document.documentElement.clientWidth,
      conteudo: document.documentElement.scrollWidth,
    }));
    expect(dimensoes.conteudo).toBeLessThanOrEqual(dimensoes.largura + 1);

    // The authenticated shell owns vertical scrolling; the document must not scroll.
    await expect.poll(() => page.evaluate(() => {
      const root = document.scrollingElement!;
      const main = document.querySelector<HTMLElement>(".app-shell-main")!;
      return root.scrollHeight <= root.clientHeight + 1
        && getComputedStyle(main).overflowY === "auto"
        && main.scrollWidth <= main.clientWidth + 1;
    })).toBe(true);

    const menu = page.getByRole("button", { name: "Mais", exact: true });
    await expect(menu).toBeVisible();
    const caixa = await menu.boundingBox();
    expect(caixa?.width).toBeGreaterThanOrEqual(44);
    expect(caixa?.height).toBeGreaterThanOrEqual(44);

    if (rota === "/dashboard") {
      await page.getByRole("button", { name: "Filtros e período" }).click();
      await expect(page.getByRole("dialog", { name: "Filtros e período" })).toBeVisible();
      await expect(page.getByRole("combobox", { name: "Comparar com" })).toBeVisible();
      await page.getByRole("dialog", { name: "Filtros e período" }).getByRole("button", { name: "Fechar", exact: true }).click();
    }

    if (rota === "/relatorios/entregas") {
      await expect(page.getByRole("heading", { name: "Entregas", exact: true })).toBeVisible();
      const filtros = page.getByRole("button", { name: "Filtros e período", exact: true });
      await expect(filtros).toHaveAttribute("aria-expanded", "false");
      await filtros.click();
      await expect(filtros).toHaveAttribute("aria-expanded", "true");
      await expect(page.getByRole("button", { name: "Consultar" })).toBeVisible();
    }

    if (rota === "/usuarios") {
      const novo = page.getByRole("button", {name:"Novo usuário",exact:true});
      await novo.click();
      const cadastro = page.getByRole("dialog", {name:"Novo usuário",exact:true});
      await expect(cadastro).toBeVisible();
      const compras = page.getByRole("checkbox", { name: /Análise de Compras/ });
      const entregas = page.getByRole("checkbox", { name: /Análise de Entregas/ });
      await compras.check();
      await entregas.check();
      await expect(compras).toBeChecked();
      await expect(entregas).toBeChecked();
      await cadastro.getByRole("button", {name:"Fechar",exact:true}).click();
      await expect(novo).toBeFocused();
    }
    if (rota === "/configuracoes") {
      await expect(page.getByLabel("Nome, CNPJ ou código")).toBeVisible();
      const situacao = page.getByRole("combobox", { name: "Situação cadastral" });
      await situacao.click();
      await page.getByRole("option", { name: "Inativas", exact: true }).click();
      await expect(situacao).toHaveText("Inativas");
      await situacao.click();
      await page.getByRole("option", { name: "Todas", exact: true }).click();
      await expect(situacao).toHaveText("Todas");
      const nova = page.getByRole("button", {name:"Nova empresa",exact:true});
      await nova.click();
      const cadastro = page.getByRole("dialog", {name:"Nova empresa",exact:true});
      await expect(cadastro.getByLabel("Token da API Syspro")).toHaveAttribute("type","password");
      await cadastro.getByRole("button",{name:"Fechar",exact:true}).click();
      await expect(nova).toBeFocused();
    }

    await menu.click();
    await expect(page.getByRole("dialog", { name: "Menu", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Menu", exact: true })).toHaveCount(0);
    await expect(menu).toBeFocused();

    if (rota === "/relatorios/entregas" || rota === "/usuarios") {
      await testInfo.attach(`mobile-${rota.replaceAll("/", "-")}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    }
    if (respostasFalhas.length) await testInfo.attach("http-failures", { body: respostasFalhas.join("\n"), contentType: "text/plain" });
    expect(erros, respostasFalhas.join("\n")).toEqual([]);
  });
}

test("aviso de conexão acompanha offline e retorno sem recarregar", async ({ page, context }) => {
  await page.goto("/dashboard");
  const aviso = page.getByRole("status").filter({ hasText: "Sem conexão · Dados exibidos podem estar desatualizados." });
  try {
    await context.setOffline(true);
    await expect(aviso).toBeVisible();
    await expect(aviso).toHaveAttribute("aria-live", "polite");
    await expect(page.locator("main")).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
  await expect(aviso).toHaveCount(0);
  await expect(page).toHaveURL(/\/dashboard/);
});

test("manifesto e ícones públicos não exigem sessão", async ({ playwright, baseURL }) => {
  const request = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    const manifesto = await request.get("/manifest.webmanifest", { maxRedirects: 0 });
    expect(manifesto.status()).toBe(200);
    const dados = await manifesto.json();
    expect(dados.display).toBe("standalone");
    expect(dados.icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192", type: "image/png" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ]));
    for (const [arquivo, tamanho] of [["192.png",192], ["512.png",512], ["apple.png",180]] as const) {
      const resposta = await request.get("/pwa-icons/" + arquivo, { maxRedirects: 0 });
      expect(resposta.status()).toBe(200);
      expect(resposta.headers()["content-type"]).toContain("image/png");
      const bytes = await resposta.body();
      expect(bytes.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16)).toBe(tamanho);
      expect(bytes.readUInt32BE(20)).toBe(tamanho);
    }
    const versao = await request.get("/api/version", { maxRedirects: 0 });
    expect(versao.status()).toBe(200);
    expect(versao.headers()["cache-control"]).toContain("no-store");
    expect(Object.keys(await versao.json())).toEqual(["buildId"]);
    const vendas = await request.post("/api/vendas", { maxRedirects: 0, data: {} });
    expect([302,303,307,308,401,403]).toContain(vendas.status());
  } finally { await request.dispose(); }
});
