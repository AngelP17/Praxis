import { defineConfig } from "playwright/test";

// Live mode: the web app talks to a stub backend and the demo fallbacks are off.
const webPort = 4311;
const stubPort = 4390;

export default defineConfig({
  testDir: "./tests",
  testMatch: "*.live.spec.ts",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  // The stub backend has one shared mode, so the specs take turns.
  workers: 1,
  webServer: [
    {
      command: `STUB_PORT=${stubPort} node tests/support/stub-backend.mjs`,
      url: `http://127.0.0.1:${stubPort}/__mode?set=up`,
      reuseExistingServer: false,
    },
    {
      command: `API_INTERNAL_URL=http://127.0.0.1:${stubPort} pnpm exec next dev -p ${webPort}`,
      url: `http://localhost:${webPort}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
  use: {
    baseURL: `http://localhost:${webPort}`,
    headless: true,
    viewport: { width: 1440, height: 900 },
  },
});
