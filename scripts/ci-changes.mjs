// Modified by aiGentis - Gentis Global Services, 2026.
// Decides which CI lanes a change needs, so a documentation or frontend-only
// pull request does not pay for Rust and macOS jobs. Anything it does not
// recognise runs every lane. Usage in CI: node scripts/ci-changes.mjs BASE HEAD
// (the event comes from EVENT_NAME and the result goes to GITHUB_OUTPUT).
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

// Events whose purpose is to verify everything.
const FULL_EVENTS = new Set(["merge_group", "schedule", "workflow_call"]);
// The macOS lanes (protected agents and WebKit recording) need a hosted macOS
// runner, which is often not acquired. They run only where a missing runner
// blocks nothing: the nightly run and the Sunday cache refresh (plus
// workflow_dispatch, outside this script). Pull requests, pushes and the
// merge queue never select them.
const MACOS_EVENTS = new Set(["schedule", "workflow_call"]);

// A push to main repeats a tree the merge queue already verified in full, so
// it runs only to seed the caches that pull requests and the queue restore
// (only main saves them). Those caches change only with these inputs.
const isCacheInput = (file) =>
  file === "Cargo.lock" ||
  file === "pnpm-lock.yaml" ||
  file === "rust-toolchain.toml" ||
  /(^|\/)Cargo\.toml$/.test(file) ||
  file.startsWith("bin/") ||
  file.startsWith(".github/actions/setup/");

const isDocs = (file) =>
  file.startsWith("docs/") ||
  file.startsWith(".github/ISSUE_TEMPLATE/") ||
  /^(LICENSE|NOTICE|CODEOWNERS|GOVERNANCE)/.test(file) ||
  // Markdown below src ships in the app and is exercised by tests.
  (/\.md$/.test(file) && !file.startsWith("src/"));

// Pure frontend sources: nothing Rust builds, embeds or tests reads them.
const isFrontendOnly = (file) =>
  (/^src\/.*\.(tsx?|css)$/.test(file) && !isProtection(file)) ||
  file.startsWith("tests/browser/");

// Paths the protected agents lane (real agent runtimes and native hooks)
// covers. They are never frontend-only, so they still run the Rust lane.
function isProtection(file) {
  return (
    file.startsWith("src/bundled/pi/") ||
    file.startsWith("src/bundled/claude-code/") ||
    file.startsWith("src-tauri/") ||
    file === "Cargo.lock" ||
    file.startsWith("bin/") ||
    file.startsWith(".github/") ||
    /^scripts\/.*protected/.test(file) ||
    file === "scripts/ci-test-report.mjs"
  );
}

export function classifyChanges(files, event, { idle = false } = {}) {
  // The nightly run re-verifies main only when main has moved since the last one.
  if (event === "schedule" && idle)
    return {
      code: false,
      rust: false,
      protection: false,
      recording: false,
      full: false,
    };
  if (FULL_EVENTS.has(event) || files.length === 0)
    return {
      code: true,
      rust: true,
      protection: MACOS_EVENTS.has(event),
      recording: MACOS_EVENTS.has(event),
      full: FULL_EVENTS.has(event),
    };
  if (event === "push") {
    const warm = files.some(isCacheInput);
    return {
      code: warm,
      rust: warm,
      protection: false,
      recording: false,
      full: false,
    };
  }
  const changed = files.filter((file) => !isDocs(file));
  return {
    code: changed.length > 0,
    rust: changed.some((file) => !isFrontendOnly(file)),
    protection: false,
    recording: false,
    full: false,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [base, head] = process.argv.slice(2);
  const event = process.env.EVENT_NAME ?? "";
  let files = [];
  if (!FULL_EVENTS.has(event)) {
    const diff = spawnSync("git", ["diff", "--name-only", base, head], {
      encoding: "utf8",
    });
    // A failed diff selects everything.
    if (diff.status === 0) files = diff.stdout.split("\n").filter(Boolean);
  }
  const result = classifyChanges(files, event, {
    idle: process.env.MAIN_IDLE === "true",
  });
  const lines = Object.entries(result).map(([key, value]) => `${key}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
}
