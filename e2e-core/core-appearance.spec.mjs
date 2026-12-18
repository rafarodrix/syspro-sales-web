import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectAppearance } from "../tools/engineering/node_modules/@engineering-core/toolkit/lib/appearance-browser.mjs";
import { collectVisualEvidence } from "../tools/engineering/node_modules/@engineering-core/toolkit/lib/visual-browser.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const appearance = read("tools/engineering/appearance-contract.json");
const visual = read("tools/engineering/visual-contract.json");
const revision = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const dir = join(".engineering-evidence", revision);
const modes = { light: "Claro", dark: "Escuro", system: "Sistema" };
const root = page => page.locator("html");
const account = page => page.getByRole("button", { name: /Menu da conta de/ }).filter({ visible: true });
function guard(baseURL) {
  if (process.env.DATABASE_URL !== "file:./e2e.db" || baseURL !== "http://127.0.0.1:31987") throw Error("Ambiente sintético isolado obrigatório");
  mkdirSync(dir, { recursive: true });
}
async function enterAdmin(page) {
  await page.context().addCookies(read("e2e/.auth/user.json").cookies);
}
async function setInstitutional(page, baseURL, surface, palette) {
  await enterAdmin(page);
  await page.goto(baseURL + "/configuracoes");
  await page.getByRole("button", { name: "Aparência", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Identidade visual" })).toBeVisible();
  await page.locator('input[name="base"][value="'+surface+'"]').check();
  await page.locator('input[name="paleta"][value="'+palette+'"]').check();
  const save = page.getByRole("button", { name: "Salvar aparência", exact: true });
  if (await save.isEnabled()) await save.click();
  await expect(root(page)).toHaveAttribute("data-base", surface);
  await expect(root(page)).toHaveAttribute("data-palette", palette);
}
async function setMode(page, mode, authenticated) {
  if (await root(page).getAttribute("data-mode") !== mode) {
    if (authenticated) {
      await account(page).click();
      if ((page.viewportSize()?.width ?? 1440) >= 1024) await page.getByRole("menuitem", { name: "Aparência", exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Aparência", exact: true }).click();
    }
    await page.getByRole("menuitemradio", { name: modes[mode], exact: true }).click();
  }
  await expect(root(page)).toHaveAttribute("data-mode", mode);
  if (mode !== "system") await expect(root(page)).toHaveClass(new RegExp("\\b"+mode+"\\b"));
}
async function state(browser, baseURL) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await enterAdmin(page);
    await page.goto(baseURL+"/configuracoes");
    await expect(page.getByRole("button",{name:"Aparência",exact:true})).toBeVisible();
    return { surface: await root(page).getAttribute("data-base"), palette: await root(page).getAttribute("data-palette"), mode: await root(page).getAttribute("data-mode") };
  } finally { await context.close(); }
}
async function restore(browser, baseURL, previous) {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await setInstitutional(page, baseURL, previous.surface, previous.palette);
    await page.goto(baseURL+"/estoque");
    await setMode(page, previous.mode, true);
  } finally { await context.close(); }
}

test("Core: matriz real de 32 combinações de aparência", async ({ browser, browserName, baseURL }) => {
  guard(baseURL);
  const previous = await state(browser, baseURL);
  try {
    const evidence = await collectAppearance({
      browser, config: appearance, revision, source: "e2e-core/core-appearance.spec.mjs",
      openCase: async (page, c) => {
        await setInstitutional(page, baseURL, c.surface, c.palette);
        await page.context().clearCookies();
        await page.goto(baseURL+"/login");
        await setMode(page, c.mode, false);
        await page.reload();
        await expect(root(page)).toHaveClass(new RegExp("\\b"+c.mode+"\\b"));
        await expect(root(page)).toHaveAttribute("data-mode", c.mode);
        await expect(root(page)).toHaveAttribute("data-base", c.surface);
        await expect(root(page)).toHaveAttribute("data-palette", c.palette);
        return {
          mode: await root(page).getAttribute("data-mode"),
          palette: await root(page).getAttribute("data-palette"),
          surface: await root(page).getAttribute("data-base"),
          contrast: "standard", // único modo de contraste oferecido pelo Reports
        };
      },
    });
    writeFileSync(join(dir,"appearance-"+browserName+".json"), JSON.stringify(evidence,null,2));
  } finally { await restore(browser, baseURL, previous); }
});

// Mede as cores computadas dos controles reais, compostas sobre os ancestrais.
async function measureField(page, selector) {
  return page.locator(selector).evaluate(el => {
    const canvas = document.createElement("canvas"); canvas.width=canvas.height=1;
    const ctx=canvas.getContext("2d",{colorSpace:"srgb",willReadFrequently:true});
    if(!ctx) throw Error("Canvas sRGB indisponível");
    const rgb=()=>{const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;if(a!==255)throw Error("Fundo não opaco");return "#"+[r,g,b].map(n=>n.toString(16).padStart(2,"0")).join("");};
    const paint=color=>{ctx.fillStyle="#010203";ctx.fillStyle=color;const a=ctx.fillStyle;ctx.fillStyle="#040506";ctx.fillStyle=color;if(ctx.fillStyle!==a)throw Error("Cor não resolvida");ctx.fillRect(0,0,1,1);};
    const ancestors=[];for(let node=el.parentElement;node;node=node.parentElement)ancestors.unshift(node);
    for(const node of ancestors){
      const style=getComputedStyle(node);
      if(style.backgroundImage!=="none"||Number(style.opacity)!==1)throw Error("Fundo composto requer revisão");
      paint(style.backgroundColor);
    }
    const outside=rgb(); const style=getComputedStyle(el);
    if(style.backgroundImage!=="none"||Number(style.opacity)!==1)throw Error("Controle com fundo não suportado");
    paint(style.backgroundColor); const background=rgb();
    paint(style.color); const foreground=rgb();
    ctx.clearRect(0,0,1,1);paint(outside);paint(style.borderTopColor);
    return [{id:"text",kind:"normal",foreground,background},{id:"input-boundary",kind:"nontext",foreground:rgb(),background:outside}];
  });
}

test("Core: evidência visual, foco e reflow nas rotas representativas", async ({ browser, browserName, baseURL }) => {
  guard(baseURL);
  const previous=await state(browser,baseURL);
  try {
    const result = await collectVisualEvidence({
      browser, config:visual, revision, source:"e2e-core/core-appearance.spec.mjs",
      openCase:async(page,c)=>{
        const logged=c.route!=="/login";
        if(logged) await enterAdmin(page);
        await page.goto(baseURL+c.route);
        await setMode(page,c.theme,logged);
        await page.reload();
        await expect(root(page)).toHaveAttribute("data-mode",c.theme);
        await expect(root(page)).toHaveClass(new RegExp("\\b"+c.theme+"\\b"));
        const field=page.locator(visual.fieldSelectors[c.route].campo);
        if(c.route==="/estoque" && Number(c.viewport.split("x")[0])<640){
          const filtros=page.getByRole("button",{name:"Filtros e período",exact:true});
          await filtros.click();
          await expect(filtros).toHaveAttribute("aria-expanded","true");
        }
        await expect(field).toBeVisible();
        await expect(field).toHaveAccessibleName(c.route==="/oportunidades"?"Buscar oportunidades, responsáveis ou evidências…":logged?"Código auxiliar do produto":"E-mail");
        return {route:new URL(page.url()).pathname,theme:await root(page).getAttribute("data-mode")};
      },
      focusRoundtrip:async(page,c)=>{
        const trigger=c.route!=="/login"?account(page):page.getByRole("button",{name:"Aparência",exact:true});
        await trigger.focus(); await page.keyboard.press("Enter");
        await expect(page.getByRole("menu")).toBeVisible();
        await page.keyboard.press("Escape"); await expect(trigger).toBeFocused();
        return true;
      },
      measurePairs:(page,c)=>measureField(page,visual.fieldSelectors[c.route].campo),
      saveScreenshot:async(page,c)=>{
        const path=join(dir,browserName+"-"+c.route.slice(1)+"-"+c.viewport+"-"+c.theme+".png");
        await page.screenshot({path,animations:"disabled"}); return path;
      },
    });
    writeFileSync(join(dir,"visual-"+browserName+".json"),JSON.stringify(result.evidence,null,2));
    expect(result.report.errors).toEqual([]);
  } finally { await restore(browser,baseURL,previous); }
});
