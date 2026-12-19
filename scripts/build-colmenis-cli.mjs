// Build the `colmenis` CLI from a pinned aigentis-global-services/cl-agents-core
// revision and stage it beside the other bundled helpers. Tauri ships
// src-tauri/resources/bin.
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, renameSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The desktop app no longer depends on the core fork's crates, so the CLI's
// revision is pinned here: the revision the app built its CLI from before the
// Colmenis rename. Move it forward deliberately, with the CLI contract test
// (scripts/test-colmenis-cli.mjs).
export const cliSource = {
  git: "https://github.com/aigentis-global-services/cl-agents-core.git",
  rev: "e21606bf968b561106d6ca7272d1c6be4031366d",
  // TODO(rename-cleanup): colmenis-cli once the core fork renames its CLI.
  package: "buzz-cli",
};

// The file the core fork's package builds, and the name it ships under.
export function cliBinary(windows) {
  const exe = windows ? ".exe" : "";
  // TODO(rename-cleanup): the core fork's CLI still builds as `buzz`.
  return { built: `buzz${exe}`, staged: `colmenis${exe}` };
}

// The build depends only on the pinned revision, never on worktree sources, so
// linked worktrees share the main checkout's target/. A single checkout, as in
// CI, keeps its own target/ and the Rust cache that covers it.
export function cliTarget(root, env = process.env) {
  if (env.CARGO_TARGET_DIR) return env.CARGO_TARGET_DIR;
  const git = spawnSync(
    "git",
    ["rev-parse", "--path-format=absolute", "--git-common-dir"],
    { cwd: root, env, encoding: "utf8" },
  );
  const common = git.status === 0 ? git.stdout.trim() : "";
  return join(basename(common) === ".git" ? dirname(common) : root, "target");
}

// Cargo treats a git checkout as unchanging and trusts its old build after the
// revision changes, so each revision builds in its own directory.
export function cliBuildDir(target, rev) {
  return join(target, "colmenis-cli-build", rev);
}

if (import.meta.main) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const { git, rev, package: crate } = cliSource;
  const triple = process.env.TAURI_ENV_TARGET_TRIPLE;
  const dev = process.argv.includes("--dev");
  const windows = triple
    ? triple.includes("windows")
    : process.platform === "win32";
  const { built, staged } = cliBinary(windows);
  const target = cliTarget(root);
  // A separate prefix per revision, target and profile lets Cargo skip an
  // install that is already current without --force.
  const prefix = join(
    target,
    "colmenis-cli",
    rev,
    triple ?? "host",
    dev ? "debug" : "release",
  );
  const result = spawnSync(
    "cargo",
    [
      "install",
      "--git",
      git,
      "--rev",
      rev,
      "--locked",
      "--root",
      prefix,
      "--target-dir",
      cliBuildDir(target, rev),
      ...(dev ? ["--debug"] : ["--config", "profile.release.strip=true"]),
      ...(triple ? ["--target", triple] : []),
      crate,
    ],
    { cwd: root, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
  const destination = join(root, "src-tauri/resources/bin");
  mkdirSync(destination, { recursive: true });
  const binary = join(destination, staged);
  copyFileSync(join(prefix, "bin", built), `${binary}.new`);
  chmodSync(`${binary}.new`, 0o755);
  renameSync(`${binary}.new`, binary);
  console.log(`colmenis ${rev.slice(0, 12)} staged at ${binary}`);
}
