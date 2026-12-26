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
    recording: false,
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
    recording: false,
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

test("pull requests and pushes never select a macOS lane", () => {
  for (const event of ["pull_request", "push"])
    for (const file of [
      "src/bundled/pi/host.ts",
      "src/bundled/claude-code/hook.ts",
      "src-tauri/src/window_state.rs",
      "crates/mesh-compute/src/lib.rs",
    ])
      for (const lane of ["protection", "recording"])
        assert.equal(lanes([file], event)[lane], false, `${event} ${file}`);
  // An empty diff fails safe for every lane except the macOS ones.
  assert.equal(lanes([]).protection, false);
  assert.equal(lanes([]).recording, false);
});

test("protection paths are not frontend-only, so they still run Rust", () => {
  assert.equal(lanes(["src/bundled/pi/host.ts"]).rust, true);
  assert.equal(lanes(["src/bundled/claude-code/hook.ts"]).rust, true);
});

test("a mixed change takes the union of its files", () => {
  const result = lanes(["README.md", "src/app/App.tsx", "src-tauri/src/a.rs"]);
  assert.equal(result.code, true);
  assert.equal(result.rust, true);
});

test("schedule and reuse run everything", () => {
  for (const event of ["schedule", "workflow_call"])
    assert.deepEqual(lanes(["README.md"], event), {
      code: true,
      rust: true,
      protection: true,
      recording: true,
      full: true,
    });
});

test("the merge queue runs everything except the macOS lanes", () => {
  // A hosted macOS runner that is never acquired must not remove a pull
  // request from the queue; the nightly run covers these lanes instead.
  assert.deepEqual(lanes(["src/bundled/pi/host.ts"], "merge_group"), {
    code: true,
    rust: true,
    protection: false,
    recording: false,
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
    recording: false,
    full: false,
  });
  // Only the schedule may idle; the merge queue always verifies.
  assert.equal(classifyChanges([], "merge_group", { idle: true }).full, true);
});

test("a push to main runs nothing unless a cache input changed", () => {
  const none = {
    code: false,
    rust: false,
    protection: false,
    recording: false,
    full: false,
  };
  assert.deepEqual(
    lanes(["src/app/App.tsx", "src-tauri/src/a.rs"], "push"),
    none,
  );
  assert.deepEqual(lanes(["docs/releases.md"], "push"), none);
  for (const file of [
    "Cargo.lock",
    "pnpm-lock.yaml",
    "rust-toolchain.toml",
    "crates/mesh-compute/Cargo.toml",
    "bin/.node-24.pkg",
    ".github/actions/setup/action.yml",
  ])
    assert.deepEqual(
      lanes(["README.md", file], "push"),
      { ...none, code: true, rust: true },
      file,
    );
});
