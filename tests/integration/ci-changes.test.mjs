import assert from "node:assert/strict";
import test from "node:test";
import { classifyChanges } from "../../scripts/ci-changes.mjs";

const lanes = (files, event = "pull_request") => classifyChanges(files, event);

test("a documentation-only change runs no lane", () => {
  const result = lanes(["README.md", "docs/releases.md", "LICENSE"]);
  assert.deepEqual(result, {
    code: false,
    rust: false,
    protection: false,
    full: false,
  });
});

test("markdown under src is shipped content and counts as code", () => {
  assert.equal(lanes(["src/bundled/docs/guide.md"]).code, true);
});

test("a frontend-only change skips Rust and the macOS protection lane", () => {
  const result = lanes([
    "src/features/chat/Composer.tsx",
    "tests/browser/composer.spec.mjs",
  ]);
  assert.deepEqual(result, {
    code: true,
    rust: false,
    protection: false,
    full: false,
  });
});

test("JSON under src can be embedded by Rust, so it is not frontend-only", () => {
  assert.equal(lanes(["src/bundled/docs/manifest.json"]).rust, true);
});

test("Rust, manifests, scripts, workflows and unknown paths run Rust", () => {
  for (const file of [
    "src-tauri/src/lib.rs",
    "crates/credential-store/src/lib.rs",
    "Cargo.lock",
    "package.json",
    "scripts/flake-check.mjs",
    ".github/workflows/ci.yml",
    "something/new.txt",
  ])
    assert.equal(lanes([file]).rust, true, file);
});

test("only protection paths run the macOS protection lane on a pull request", () => {
  assert.equal(lanes(["src/bundled/pi/host.ts"]).protection, true);
  assert.equal(lanes(["src/bundled/claude-code/hook.ts"]).protection, true);
  assert.equal(lanes(["src-tauri/src/window_state.rs"]).protection, true);
  assert.equal(lanes(["crates/mesh-compute/src/lib.rs"]).protection, false);
});

test("a mixed change takes the union of its files", () => {
  const result = lanes(["README.md", "src/app/App.tsx", "src-tauri/src/a.rs"]);
  assert.equal(result.code, true);
  assert.equal(result.rust, true);
});

test("merge queue, schedule and reuse run everything", () => {
  for (const event of ["merge_group", "schedule", "workflow_call"])
    assert.deepEqual(lanes(["README.md"], event), {
      code: true,
      rust: true,
      protection: true,
      full: true,
    });
});

test("an empty diff fails safe", () => {
  assert.equal(lanes([]).code, true);
});

test("a nightly run with no new commit on main runs nothing", () => {
  assert.deepEqual(classifyChanges([], "schedule", { idle: true }), {
    code: false,
    rust: false,
    protection: false,
    full: false,
  });
  // Only the schedule may idle; the merge queue always verifies.
  assert.equal(classifyChanges([], "merge_group", { idle: true }).full, true);
});
