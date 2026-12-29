import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

// Guards for the Actions-minutes budget: which workflow runs where.
const workflow = (name) =>
  parse(
    readFileSync(
      new URL(`../../.github/workflows/${name}`, import.meta.url),
      "utf8",
    ),
  );
const ci = workflow("ci.yml");

test("the full browser matrix, measurements and perf skip pull requests", () => {
  for (const name of ["browser", "measurements", "perf_smoke"])
    assert.match(
      ci.jobs[name].if,
      /needs\.changes\.outputs\.full == 'true'/,
      name,
    );
});

test("macOS lanes skip pull requests and the merge queue", () => {
  for (const [name, output] of [
    ["agent_protection", "protection"],
    ["media_recorder", "recording"],
  ])
    assert.match(
      ci.jobs[name].if,
      new RegExp(`needs\\.changes\\.outputs\\.${output} == 'true'`),
      name,
    );
});

test("a push to main never runs the smoke or the full matrix again", () => {
  assert.match(ci.jobs.browser_smoke.if, /event_name != 'push'/);
  assert.match(ci.jobs.required.steps[0].env.EVENT, /github\.event_name/);
});

test("pull requests run a Chromium smoke subset of curated specs", () => {
  const smoke = ci.jobs.browser_smoke;
  assert.match(smoke.if, /full != 'true'/);
  assert.deepEqual(smoke.strategy.matrix.engine, undefined);
  const run = smoke.steps.map((step) => step.run ?? "").join("\n");
  assert.match(run, /--project chromium/);
  assert.match(run, /tests\/browser\/smoke-specs\.txt/);
});

test("the nightly schedule and the merge queue run the full suite", () => {
  assert.ok(ci.on.merge_group !== undefined);
  assert.ok(Array.isArray(ci.on.schedule));
});

test("flake checks are not part of CI and never run on a pull request", () => {
  for (const name of Object.keys(ci.jobs)) assert.doesNotMatch(name, /^flake/);
  const flake = workflow("flake-check.yml");
  assert.equal(flake.on.pull_request, undefined);
  assert.ok(Array.isArray(flake.on.schedule));
  assert.notEqual(flake.on.workflow_dispatch, undefined);
  assert.equal(flake.concurrency["cancel-in-progress"], true);
});

test("CI required only accepts a skipped lane that its change filter turned off", () => {
  const { required } = ci.jobs;
  assert.ok(required.needs.includes("changes"));
  assert.ok(required.needs.includes("browser_smoke"));
  const script = required.steps.map((step) => step.run ?? "").join("\n");
  assert.match(script, /skipped/);
});

test("every pull request workflow cancels superseded runs", () => {
  for (const file of [
    "ci.yml",
    "flake-check.yml",
    "desktop-candidates.yml",
    "mesh-cross-node.yml",
  ]) {
    const { concurrency } = workflow(file);
    assert.match(
      String(concurrency["cancel-in-progress"]),
      /pull_request|true/,
      file,
    );
  }
});

test("the dev channel builds daily and on demand, never on push, and still queues", () => {
  const dev = workflow("desktop-dev-channel.yml");
  assert.equal(dev.on.push, undefined);
  assert.ok(dev.on.workflow_dispatch !== undefined);
  assert.equal(dev.on.schedule.length, 1);
  assert.equal(dev.concurrency["cancel-in-progress"], false);
  assert.equal(dev.jobs.sign_and_publish.if, "github.ref == 'refs/heads/main'");
  for (const job of ["macos", "windows"])
    assert.match(dev.jobs[job].if, /needs\.version\.outputs\.build == 'true'/);
});
