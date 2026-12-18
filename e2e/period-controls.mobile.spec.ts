import { expect, test } from "@playwright/test";

for (const width of [320, 390, 768, 1024, 1440, 1920]) {
  for (const theme of ["light", "dark"] as const) {
    test(`Controles de período: ${width}px / ${theme}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.goto("/vendas");
      // Validate both rendered theme classes independently of saved preference.
      await page.evaluate(mode => {
        document.documentElement.classList.toggle("dark", mode === "dark");
        document.documentElement.classList.toggle("light", mode === "light");
      }, theme);
      if (width < 640) {
        const filtros = page.getByRole("button", { name: "Filtros e período", exact: true });
        await expect(filtros).toHaveAttribute("aria-expanded", "false");
        await filtros.click();
        await expect(filtros).toHaveAttribute("aria-expanded", "true");
      }
      const seletor = page.getByRole("combobox", { name: "Atalhos de período", exact: true });
      const inicial = page.getByLabel("Data inicial", { exact: true });
      const final = page.getByLabel("Data final", { exact: true });
      await expect(seletor).toBeVisible();
      await expect(seletor).toBeEnabled();
      const toque = await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches);
      expect(toque).toBe(true);
      const altura = 44;
      for (const controle of [seletor, inicial, final]) {
        await expect.poll(async () => Math.round((await controle.boundingBox())?.height ?? 0)).toBeGreaterThanOrEqual(altura);
        expect(await controle.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
      }
      await seletor.focus();
      await expect(seletor).toBeFocused();
      await seletor.press("Enter");
      await expect(page.getByRole("option", { name: "Hoje", exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(seletor).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
      await expect.poll(() => page.evaluate(() => {
        const root = document.scrollingElement!;
        const main = document.querySelector<HTMLElement>(".app-shell-main")!;
        const header = document.querySelector<HTMLElement>(".app-shell-content > header")!;
        return root.scrollHeight <= root.clientHeight + 1
          && main.scrollWidth <= main.clientWidth + 1
          && getComputedStyle(main).overflowY === "auto"
          && main.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1;
      })).toBe(true);
      await expect(inicial).toHaveAccessibleName("Data inicial");
      await expect(final).toHaveAccessibleName("Data final");
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await testInfo.attach(`periodo-${width}-${theme}`, {
        body: await page.screenshot({ animations: "disabled", caret: "hide" }),
        contentType: "image/png",
      });
    });
  }
}
