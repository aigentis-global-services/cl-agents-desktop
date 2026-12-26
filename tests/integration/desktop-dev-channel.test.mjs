// Modified by aiGentis - Gentis Global Services, 2026.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

// The dev update channel: every main build of the dev profile, signed with the
// dev updater key and served on its own feed.
const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");
const workflow = parse(read(".github/workflows/desktop-dev-channel.yml"));
const runs = (job) => job.steps.map((step) => step.run ?? "").join("\n");

test("binds the dev feed to the Builderlab the dev profile signs in to", () => {
  const line = read("config/colmenis/dev.conf")
    .split("\n")
    .find((entry) =>
      entry.startsWith("COLMENIS_BUILD_FEDERATED_IDENTITY_CONFIG="),
    );
  const descriptor = JSON.parse(
    line.slice(line.indexOf("=") + 1).replace(/^'|'$/g, ""),
  );
  const channels = JSON.parse(workflow.env.COLMENIS_UPDATER_CHANNELS);
  assert.deepEqual(channels, [
    {
      id: "dev",
      label: "Dev",
      endpoint: workflow.env.COLMENIS_UPDATER_ENDPOINT,
      identityOrigin: descriptor.identityOrigin,
    },
  ]);
  assert.equal(
    workflow.env.COLMENIS_UPDATER_ENDPOINT,
    "https://updates.colmenis.ai/desktop/dev/latest.json",
  );
  // The dev key, never the product key.
  assert.match(
    workflow.env.COLMENIS_UPDATER_PUBLIC_KEY,
    /^\$\{\{ vars\.COLMENIS_DEV_UPDATER_PUBLIC_KEY \}\}$/,
  );
});

test("only the main-only dev environment's job reads the key and publishes", () => {
  const holders = Object.entries(workflow.jobs).filter(
    ([, job]) => job.permissions?.["id-token"] === "write",
  );
  assert.deepEqual(
    holders.map(([name]) => name),
    ["sign_and_publish"],
  );
  const [[, job]] = holders;
  assert.equal(job.environment, "colmenis-desktop-dev");
  assert.equal(job.if, "github.ref == 'refs/heads/main'");
  assert.match(runs(job), /"\$policies" == "branch:main"/);
  // Signatures are bound to the version the feed announces.
  assert.match(runs(job), /tauri signer sign --app-version "\$VERSION"/);
  for (const [name, other] of Object.entries(workflow.jobs)) {
    if (name !== "sign_and_publish")
      assert.doesNotMatch(runs(other), /secretsmanager|TAURI_SIGNING/, name);
  }
});

test("builds each macOS architecture in its own Intel job", () => {
  const job = workflow.jobs.macos;
  // The arm64 pool did not acquire this job; standard (not -large/-xlarge)
  // runners only, since larger ones are billed per minute at a higher rate.
  assert.equal(job["runs-on"], "macos-15-intel");
  // Both architectures in one job exceeded 90 minutes on a cold cache, so
  // each builds in parallel, and one failing leg still lets the other finish
  // and save its cache for the next run.
  assert.deepEqual(job.strategy.matrix.include, [
    { target: "aarch64-apple-darwin", arch: "aarch64", lipo: "arm64" },
    { target: "x86_64-apple-darwin", arch: "x64", lipo: "x86_64" },
  ]);
  assert.equal(job.strategy["fail-fast"], false);
  // Hermit has no macOS Intel pnpm 11: the job installs the repository pins.
  const uses = job.steps.map((step) => step.uses ?? "");
  assert.ok(!uses.includes("./.github/actions/setup"));
  assert.ok(uses.some((action) => action.startsWith("pnpm/action-setup@")));
  assert.match(runs(job), /bin\/\."\$tool"-\*\.pkg/);
  assert.match(runs(job), /--target "\$TARGET"/);
  assert.match(runs(job), /build_leg "\$TARGET" "\$ARCH" "\$LIPO"/);
  const upload = job.steps.find((step) =>
    step.uses?.startsWith("actions/upload-artifact@"),
  );
  assert.match(upload.with.name, /^dev-macos-\$\{\{ matrix\.arch \}\}$/);
  assert.match(
    upload.with.path,
    /^dev-assets\/macos-\$\{\{ matrix\.arch \}\}\/$/,
  );
});

test("keeps each build's Rust cache even when the build fails or times out", () => {
  for (const name of ["macos", "windows"]) {
    const job = workflow.jobs[name];
    const cache = job.steps.find((step) =>
      step.uses?.startsWith("Swatinem/rust-cache@"),
    );
    assert.equal(cache.with["cache-on-failure"], true, name);
    assert.match(
      cache.with["save-if"],
      /^\$\{\{ github\.ref == 'refs\/heads\/main' \}\}$/,
      name,
    );
    // The build step times out before the job does, so the cache post step
    // still runs and has time to upload.
    const build = job.steps.find((step) => step["timeout-minutes"]);
    assert.ok(build.run.includes("pnpm tauri build"), name);
    assert.ok(build["timeout-minutes"] + 20 <= job["timeout-minutes"], name);
  }
  // Matrix legs need their own cache: the automatic key ignores the matrix.
  assert.match(
    workflow.jobs.macos.steps.find((step) =>
      step.uses?.startsWith("Swatinem/rust-cache@"),
    ).with.key,
    /^macos-intel-colmenis-dev-\$\{\{ matrix\.arch \}\}$/,
  );
  assert.equal(workflow.jobs.macos["timeout-minutes"], 150);
});

test("skips an idle day but retries after a failed run, one build at a time", () => {
  assert.deepEqual(workflow.concurrency, {
    group: "desktop-dev-channel",
    "cancel-in-progress": false,
  });
  const version = workflow.jobs.version;
  assert.equal(version.permissions.actions, "read");
  const fresh = runs(version);
  assert.match(fresh, /date -u -d '26 hours ago'/);
  assert.match(
    fresh,
    /actions\/workflows\/desktop-dev-channel\.yml\/runs\?branch=main&status=completed/,
  );
  assert.match(fresh, /\[\[ "\$previous" != success \]\] \|\| build=false/);
});

test("publishes every platform of one version or none", () => {
  // latest.json has a single version and dev signatures are bound to it, so a
  // partial feed would break the platforms it left out.
  const job = workflow.jobs.sign_and_publish;
  assert.deepEqual(job.needs, ["version", "macos", "windows"]);
  assert.equal(job.if, "github.ref == 'refs/heads/main'");
  assert.equal(
    job.steps.find((step) =>
      step.uses?.startsWith("actions/download-artifact@"),
    ).with.pattern,
    "dev-*",
  );
  for (const platform of [
    "dev-macos-aarch64",
    "dev-macos-x64",
    "dev-windows-x64",
  ])
    assert.ok(runs(job).includes(platform), platform);
  for (const asset of [
    "aarch64.app.tar.gz",
    "x64.app.tar.gz",
    "x64_unsigned.exe",
  ])
    assert.ok(runs(job).includes(asset), asset);
});
