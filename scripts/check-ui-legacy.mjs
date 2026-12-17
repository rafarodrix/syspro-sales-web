import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const violations = [];
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) scan(path);
    else if (/\.(?:[cm]?[jt]sx?|css)$/.test(entry.name)) {
      const lines = readFileSync(path, "utf8").split(/\r?\n/);
      lines.forEach((line, index) => {
        if (/["'](?:radix-ui|@radix-ui\/[^"']+)(?:\/[^"']*)?["']|--radix-[\w-]+/.test(line)) {
          violations.push(`${path}:${index + 1}: ${line.trim()}`);
        }
      });
    }
  }
}
scan("src");
if (violations.length) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log("No legacy Radix imports or CSS variables found in src.");
}
