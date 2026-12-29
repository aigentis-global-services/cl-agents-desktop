import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

const movedHost = "dwwgwmfqqjotj.cloudfront.net";

/** Source that ships: not tests, their helpers or their fixtures. */
const shipped = (path: string) =>
  /\.(?:css|html|js|json|mjs|rs|toml|ts|tsx)$/.test(path) &&
  !/\.test\.|(?:^|[/_-])(?:tests?|testing|fixtures?)(?:[/_.-]|$)/.test(path);

const files = (root: string) =>
  readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((path) => `${root}/${path.replaceAll("\\", "/")}`)
    .filter(shipped);

test("serves every pack asset from the current host", () => {
  const catalog = readFileSync(
    "src/features/agents/avatar-packs/catalog.json",
    "utf8",
  );
  const urls = catalog.match(/https?:\/\/[^"]+/g) ?? [];
  expect(urls.length).toBeGreaterThan(0);
  expect(
    urls.filter(
      (url) => !url.startsWith("https://assets.colmenis.ai/avatars/"),
    ),
  ).toEqual([]);
});

test("names the old asset host only in the alias for saved pictures", () => {
  const naming = [
    ...["src", "src-tauri/src", "crates"].flatMap(files),
    "src-tauri/tauri.conf.json",
  ].filter((path) => readFileSync(path, "utf8").includes(movedHost));
  expect(naming).toEqual(["src/shared/avatar-source.ts"]);
});
