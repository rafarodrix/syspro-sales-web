import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

// A auditoria privada é local e independente da CI pública do consumidor.
// Reutiliza guard, servidor e SQLite descartável da configuração canônica.
export default defineConfig({
  ...base,
  testDir: "./e2e-core",
  outputDir: "./test-results/core",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 1_200_000,
  projects: [
    { name: "setup", testDir: "./e2e", testMatch: /auth\.setup\.ts/, use: { ...devices["Desktop Chrome"] } },
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, dependencies: ["setup"] },
    { name: "webkit", use: { ...devices["Desktop Safari"] }, dependencies: ["setup"] },
    { name: "webkit-dashboard", testDir: "./e2e", testMatch: /visao-360-detalhes\.mobile\.spec\.ts/, use: { ...devices["iPhone 13"], storageState: "e2e/.auth/user.json" }, dependencies: ["setup"] },
    { name: "webkit-details", testDir: "./e2e", testMatch: [/detalhe-registro\.spec\.ts/, /report-footer\.spec\.ts/], use: { ...devices["iPhone 13"], storageState: "e2e/.auth/user.json" }, dependencies: ["setup"] },
    { name: "webkit-table", testDir: "./e2e", testMatch: /compras-pagination\.mobile\.spec\.ts/, use: { ...devices["iPhone 13"], storageState: "e2e/.auth/user.json" }, dependencies: ["setup"] },
  ],
});
