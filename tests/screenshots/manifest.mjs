// Joins what the capture workers recorded into manifest.json.
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { output } from "./capture.mjs";

const lines = (file) => {
  const path = join(output, file);
  if (!existsSync(path)) return [];
  const rows = readFileSync(path, "utf8").trim().split("\n").filter(Boolean);
  rmSync(path);
  return rows.map((row) => JSON.parse(row));
};
const screenshots = lines("shots.jsonl").sort((a, b) =>
  a.file.localeCompare(b.file),
);
const missing = lines("missing.jsonl");
const areas = {};
for (const { area } of screenshots) areas[area] = (areas[area] ?? 0) + 1;
writeFileSync(
  join(output, "manifest.json"),
  `${JSON.stringify(
    {
      commit: process.env.GITHUB_SHA ?? null,
      total: screenshots.length,
      areas,
      missing,
      screenshots,
    },
    null,
    2,
  )}\n`,
);
console.log(JSON.stringify({ total: screenshots.length, areas, missing }));
if (!screenshots.length) process.exit(1);
