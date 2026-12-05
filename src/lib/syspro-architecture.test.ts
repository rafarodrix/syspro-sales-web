import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import ts from "typescript";

function arquivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(item => {
    const path = join(dir, item.name);
    return item.isDirectory() ? arquivos(path) : /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path) ? [path] : [];
  });
}

describe("fronteira arquitetural Syspro", () => {
  it("concentra fetch do ERP no transporte e não instancia caches paralelos", () => {
    const violacoes: string[] = [];
    for (const path of arquivos(join(process.cwd(), "src"))) {
      const nome = relative(process.cwd(), path).replaceAll("\\", "/");
      const source = ts.createSourceFile(nome, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
      function visitar(node: ts.Node) {
        if (ts.isNewExpression(node) && node.expression.getText(source) === "CacheConsultaServidor" && nome !== "src/lib/syspro-cache-policy.ts") {
          violacoes.push(nome + ": cache fora da política");
        }
        if (ts.isCallExpression(node) && /^(?:fetch|globalThis\.fetch|window\.fetch)$/.test(node.expression.getText(source)) && nome !== "src/lib/syspro-api.ts") {
          const arg = node.arguments[0]?.getText(source) ?? "";
          const arquivo = source.getFullText();
          if (/\/api\/(?:exporta|dynamic\/query)|sysproserverisapi/i.test(arquivo) && !/^["'`]\/api\/(?!exporta|dynamic\/query)/.test(arg)) {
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
