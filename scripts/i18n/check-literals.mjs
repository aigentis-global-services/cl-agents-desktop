// Keeps hard-coded user-facing text out of the areas whose strings already
// live in the catalogs. It finds JSX text and label-like props set to a
// string literal, and compares the count per area with
// scripts/i18n/literal-baseline.json: an area may only go down, and a migrated
// area is listed with 0. Text belongs in a message (`defineMessages`,
// `intl.formatMessage`, `<FormattedMessage>`) with an id in the catalog.
// Biome is the repository's linter, so this is a small script, not an ESLint
// rule.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseSync } from "rolldown/utils";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** Props whose string value a person reads. */
const LABEL_PROPS = new Set([
  "label",
  "title",
  "placeholder",
  "aria-label",
  "aria-description",
  "aria-placeholder",
  "aria-roledescription",
  "description",
  "subtitle",
  "caption",
  "heading",
  "tooltip",
  "alt",
  "helperText",
  "emptyText",
]);

const hasLetters = (text) => /\p{L}/u.test(text);

const stringOf = (node) =>
  node?.type === "Literal" && typeof node.value === "string"
    ? node.value
    : node?.type === "TemplateLiteral" && node.expressions.length === 0
      ? node.quasis[0].value.cooked
      : undefined;

/** The user-facing string literals in `source`: `{ line, text }` for each. */
export function scanLiterals(path, source) {
  const parsed = parseSync(path, source);
  if (parsed.errors.length)
    throw new Error(`Cannot parse ${path}: ${parsed.errors[0].message}`);
  const found = [];
  const line = (offset) => source.slice(0, offset).split("\n").length;
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (node.type === "JSXText" && hasLetters(node.value))
      found.push({ line: line(node.start), text: node.value.trim() });
    if (node.type === "JSXAttribute" && node.name.type === "JSXIdentifier") {
      const value =
        node.value?.type === "JSXExpressionContainer"
          ? stringOf(node.value.expression)
          : stringOf(node.value);
      if (
        LABEL_PROPS.has(node.name.name) &&
        value !== undefined &&
        hasLetters(value)
      )
        found.push({ line: line(node.start), text: value });
    }
    for (const value of Object.values(node))
      if (value && typeof value === "object") visit(value);
  }
  visit(parsed.program);
  return found;
}

const isSource = (path) =>
  /\.tsx$/.test(path) &&
  !/\.(?:test|stories)\.tsx$/.test(path) &&
  !path.endsWith(".d.ts");

/** The repository-relative source files under `area` (a directory or a file). */
function filesIn(area) {
  return execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      "--",
      area,
    ],
    { cwd: root, encoding: "utf8" },
  )
    .split("\0")
    .filter((path) => path && isSource(path) && existsSync(`${root}${path}`));
}

/** The area counts that exceed the baseline, as messages. */
export function checkLiterals(baseline) {
  const errors = [];
  for (const [area, allowed] of Object.entries(baseline.areas)) {
    const literals = filesIn(area).flatMap((path) =>
      scanLiterals(path, readFileSync(`${root}${path}`, "utf8")).map(
        (item) => `${path}:${item.line} ${JSON.stringify(item.text)}`,
      ),
    );
    if (literals.length > allowed)
      errors.push(
        `${area}: ${literals.length} hard-coded user-facing strings, ${allowed} allowed. Move them to the catalog:\n  ${literals.join("\n  ")}`,
      );
  }
  return errors;
}

export const readBaseline = () =>
  JSON.parse(
    readFileSync(new URL("./literal-baseline.json", import.meta.url), "utf8"),
  );

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const errors = checkLiterals(readBaseline());
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exit(1);
  }
  console.log("No new hard-coded user-facing strings.");
}
