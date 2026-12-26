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

test("builds macOS on a standard Intel runner, both architectures", () => {
  const job = workflow.jobs.macos;
  // The arm64 pool did not acquire this job; standard (not -large/-xlarge)
  // runners only, since larger ones are billed per minute at a higher rate.
  assert.equal(job["runs-on"], "macos-15-intel");
  // Hermit has no macOS Intel pnpm 11: the job installs the repository pins.
  const uses = job.steps.map((step) => step.uses ?? "");
  assert.ok(!uses.includes("./.github/actions/setup"));
  assert.ok(uses.some((action) => action.startsWith("pnpm/action-setup@")));
  assert.match(runs(job), /bin\/\."\$tool"-\*\.pkg/);
  assert.match(
    runs(job),
    /--target aarch64-apple-darwin --target x86_64-apple-darwin/,
  );
  assert.match(runs(job), /build_leg aarch64-apple-darwin aarch64 arm64/);
  assert.match(runs(job), /build_leg x86_64-apple-darwin x64 x86_64/);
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
  for (const asset of [
    "aarch64.app.tar.gz",
    "x64.app.tar.gz",
    "x64_unsigned.exe",
  ])
    assert.ok(runs(job).includes(asset), asset);
});
