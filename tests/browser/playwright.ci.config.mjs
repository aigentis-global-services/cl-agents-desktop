import { defineConfig } from "@playwright/test";
import config from "./playwright.config.mjs";

// Linux WebKit is built without MediaRecorder. Those cases run with the local
// config in the required macOS job; Chromium still records on Linux.
// The documented @local-webkit measurements remain local-only.
// Quarantined cases (docs/browser-testing.md, tests/browser/QUARANTINE.md) stay
// out of the required pull request and merge queue jobs. The nightly run and
// the flake check set COLMENIS_RUN_QUARANTINED=1 to keep running them.
const quarantine = process.env.COLMENIS_RUN_QUARANTINED === "1";
const skip = (...patterns) =>
  new RegExp(
    [...patterns, ...(quarantine ? [] : ["@quarantine"])]
      .map((pattern) => pattern.source ?? pattern)
      .join("|"),
  );

export default defineConfig({
  ...config,
  // Only the eight-core functional CI jobs opt into the extra worker.
  workers: Number(process.env.COLMENIS_BROWSER_WORKERS || config.workers),
  projects: config.projects.map((project) =>
    project.name === "webkit-measurements"
      ? { ...project, grepInvert: /@local-webkit/ }
      : project.name === "webkit"
        ? {
            ...project,
            grepInvert: skip(
              /@classic-scrollbars/,
              /@media-recorder/,
              /@local-only/,
            ),
          }
        : project.name === "chromium"
          ? {
              ...project,
              grepInvert: skip(/@classic-scrollbars/, /@local-only/),
            }
          : project,
  ),
});
