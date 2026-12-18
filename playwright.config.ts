import { defineConfig, devices } from "@playwright/test";

const port = 31987;
const baseURL = `http://127.0.0.1:${port}`;

// Playwright 1.56.1 requires this opt-in to route service-worker requests in Chromium.
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS = "1";

process.env.BETTER_AUTH_URL = baseURL;
process.env.BETTER_AUTH_SECRET = "e2e-local-secret-with-at-least-32-characters";
// E2E must never use a customer database, even when DATABASE_URL is inherited.
process.env.DATABASE_URL = "file:./e2e.db";
process.env.SEED_ADMIN_EMAIL = "e2e@trilink.local";
process.env.SEED_ADMIN_PASSWORD = "e2e-senha-forte-123";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1, // Shared disposable SQLite fixtures.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    // Autentica uma vez e salva a sessão usada pelos testes de navegação.
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "guest",
      testMatch: /login\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/user.json" },
      dependencies: ["setup"],
      testIgnore: [/login\.spec\.ts/, /mobile\.spec\.ts/],
    },
    {
      name: "mobile",
      testMatch: [/mobile\.spec\.ts/, /detalhe-registro\.spec\.ts/, /report-footer\.spec\.ts/, /report-indicators\.spec\.ts/],
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        storageState: "e2e/.auth/user.json",
      },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    command: process.env.CI
      ? "npm run test:e2e:prepare && npm start"
      : `npm run test:e2e:prepare && npx next dev --hostname 127.0.0.1 --port ${port}`,
    env: { PORT: String(port), HOST: "127.0.0.1" },
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
