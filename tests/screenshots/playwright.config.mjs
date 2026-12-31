// Captures the current UI for design work. Not a test suite: run by the
// dispatch-only UI screenshots workflow, never by CI.
import { defineConfig } from "@playwright/test";

// Read by the fixture's app build; workers load this config too.
process.env.COLMENIS_FIXTURE_LOCALIZATION = "1";

export default defineConfig({
  testDir: ".",
  testMatch: "*.shots.mjs",
  globalSetup: "../browser/vite-server.mjs",
  outputDir: "../../test-results/screenshots",
  workers: 2,
  retries: 0,
  timeout: 1_500_000,
  expect: { timeout: 8_000 },
  reporter: [["list"]],
  use: {
    browserName: "chromium",
    headless: true,
    actionTimeout: 8_000,
    navigationTimeout: 30_000,
    viewport: { width: 1440, height: 900 },
    locale: "es-MX",
    timezoneId: "America/Mexico_City",
    serviceWorkers: "block",
  },
});
