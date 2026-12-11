import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomUUID, createHash } from "node:crypto";
import Database from "better-sqlite3";
import nextEnv from "@next/env";

function databasePath(url) {
  if (!url || !url.startsWith("file:") || url.includes("?") || url.includes("#")) throw new Error("DATABASE_URL deve ser um arquivo SQLite explícito.");
  return url.startsWith("file://") ? fileURLToPath(url) : path.resolve(decodeURIComponent(url.slice(5)));
}

async function backup({ required = false } = {}) {
  const source = databasePath(process.env.DATABASE_URL || "file:./dev.db");
  if (!fs.existsSync(source) || fs.statSync(source).size === 0) {
    if (required) throw new Error("Banco de origem ausente ou vazio.");
    return null;
  }
  const dir = path.resolve(process.env.SYSPRO_BACKUP_DIR || path.join(path.dirname(source), "backups"));
  const retention = Number(process.env.SYSPRO_BACKUP_RETENTION_DAYS || 30);
  if (!Number.isSafeInteger(retention) || retention < 7 || retention > 3650) throw new Error("Retenção de backup inválida.");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const prefix = path.basename(source) + "." + createHash("sha256").update(source).digest("hex").slice(0, 12) + ".";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = path.join(dir, prefix + stamp + "-" + randomUUID() + ".backup.sqlite");
  const temp = target + ".partial";
  const db = new Database(source, { readonly: true, fileMustExist: true, timeout: 5000 });
  try {
    await db.backup(temp);
    const check = new Database(temp, { readonly: true, fileMustExist: true });
    try {
      const result = check.pragma("integrity_check", { simple: true });
      if (result !== "ok") throw new Error("Backup não passou na verificação de integridade.");
    } finally { check.close(); }
    fs.chmodSync(temp, 0o600);
    fs.renameSync(temp, target);
  } finally {
    db.close();
    fs.rmSync(temp, { force: true });
  }
  // Retain the newest successful backup, even if the retention window is exceeded.
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.startsWith(prefix) || !entry.name.endsWith(".backup.sqlite")) continue;
    const file = path.join(dir, entry.name);
    if (file !== target && Date.now() - fs.statSync(file).mtimeMs > retention * 86400000) fs.unlinkSync(file);
  }
  console.log("[backup] SQLite verificado:", target);
  return target;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  nextEnv.loadEnvConfig(process.cwd());
  backup({ required: process.argv.includes("--required") }).catch(error => { console.error("[backup]", error.message); process.exitCode = 1; });
}
export { backup, databasePath };
