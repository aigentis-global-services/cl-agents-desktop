// Builds the English catalog from the messages declared in the source, with
// `formatjs extract`. `pnpm i18n:extract` writes
// src/i18n/messages/en.json; `pnpm i18n:check` fails when the committed file
// differs, so a message added or changed in code cannot ship without it.
// Spanish is translated from the English file; see docs/localization.md.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const catalog = join(root, "src/i18n/messages/en.json");
const cli = join(root, "node_modules/@formatjs/cli/bin/formatjs");

/** The catalog the source declares: id → ICU message, sorted by id. */
export function extractCatalog() {
  const dir = mkdtempSync(join(tmpdir(), "colmenis-i18n-"));
  const out = join(dir, "extracted.json");
  try {
    execFileSync(
      process.execPath,
      [
        cli,
        "extract",
        "src/**/*.{ts,tsx}",
        "--ignore",
        "src/**/*.test.{ts,tsx}",
        "--ignore",
        "src/**/*.d.ts",
        "--preserve-whitespace",
        "--throws",
        "--out-file",
        out,
      ],
      { cwd: root, stdio: ["ignore", "inherit", "inherit"] },
    );
    const extracted = JSON.parse(readFileSync(out, "utf8"));
    return Object.fromEntries(
      Object.keys(extracted)
        .sort()
        .map((id) => [id, extracted[id].defaultMessage]),
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export const serialize = (messages) => `${JSON.stringify(messages, null, 2)}\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const next = serialize(extractCatalog());
  if (process.argv.includes("--check")) {
    if (readFileSync(catalog, "utf8") !== next) {
      console.error(
        "src/i18n/messages/en.json is out of date with the source. Run `pnpm i18n:extract` and commit it.",
      );
      process.exit(1);
    }
  } else writeFileSync(catalog, next);
}
