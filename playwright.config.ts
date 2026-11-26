import { defineConfig } from "@playwright/test";

/**
 * End-to-end tests against the running web (3000) and admin (3001) apps with the demo seed loaded.
 *   npm run db:seed:demo && npm run dev:web & npm run dev:admin & npm run test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_WEB_URL ?? "http://localhost:3000",
    launchOptions: process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {},
    trace: "retain-on-failure",
  },
});
