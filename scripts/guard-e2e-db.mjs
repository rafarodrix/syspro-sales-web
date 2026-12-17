import { existsSync, lstatSync } from "node:fs";
import { resolve } from "node:path";

if (process.env.DATABASE_URL !== "file:./e2e.db") {
  throw new Error("Preparação E2E exige DATABASE_URL=file:./e2e.db; execute npm run test:e2e.");
}
const arquivo = resolve("e2e.db");
if (existsSync(arquivo)) {
  const stat = lstatSync(arquivo);
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1) {
    throw new Error("Banco E2E deve ser um arquivo local isolado, sem links.");
  }
}
