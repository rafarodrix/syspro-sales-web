import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";

const root = process.cwd();

function arquivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(item => {
    const path = join(dir, item.name);

    if (item.isDirectory()) {
      const nome = relative(root, path).replaceAll("\\", "/");
      if (nome === "src/generated/prisma") return [];
      return arquivos(path);
    }

    return /\.tsx?$/.test(path) &&
      !/\.test\.tsx?$/.test(path)
      ? [path]
      : [];
  });
}

describe("fronteira arquitetural Syspro", () => {
  it("concentra fetch do ERP no transporte e não instancia caches paralelos", () => {
    const violacoes: string[] = [];

    for (const path of arquivos(join(root, "src"))) {
      const nome = relative(root, path).replaceAll("\\", "/");
      const conteudo = readFileSync(path, "utf8");

      const verificarCache =
        nome !== "src/lib/syspro-cache-policy.ts" &&
        conteudo.includes("CacheConsultaServidor");

      const verificarFetch =
        nome !== "src/lib/syspro-api.ts" &&
        /\/api\/(?:exporta|dynamic\/query)|sysproserverisapi/i.test(conteudo);

      if (!verificarCache && !verificarFetch) continue;

      const source = ts.createSourceFile(
        nome,
        conteudo,
        ts.ScriptTarget.Latest,
        false,
      );

      function visitar(node: ts.Node) {
        if (
          verificarCache &&
          ts.isNewExpression(node) &&
          node.expression.getText(source) === "CacheConsultaServidor"
        ) {
          violacoes.push(nome + ": cache fora da política");
        }

        if (
          verificarFetch &&
          ts.isCallExpression(node) &&
          /^(?:fetch|globalThis\.fetch|window\.fetch)$/.test(
            node.expression.getText(source),
          )
        ) {
          const arg = node.arguments[0]?.getText(source) ?? "";

          if (!/^["'`]\/api\/(?!exporta|dynamic\/query)/.test(arg)) {
            violacoes.push(nome + ": possível transporte direto");
          }
        }

        ts.forEachChild(node, visitar);
      }

      visitar(source);
    }

    expect(violacoes).toEqual([]);
  });
});
