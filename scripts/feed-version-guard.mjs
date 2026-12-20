#!/usr/bin/env node
// Refuses to publish an updater feed version that is not strictly newer than
// the one the feed already serves. Minisign signatures cover artifact bytes,
// not the feed's version, so without this check whoever can write the feed
// could relabel an older, validly signed build as an update (downgrade).
// Usage: feed-version-guard.mjs <candidate-version> [current-latest.json]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const versionPattern =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-(beta|dev)\.([1-9]\d*))?$/;

function parts(version) {
  const match = versionPattern.exec(version ?? "");
  assert.ok(match, `Invalid feed version: ${version}`);
  const [, major, minor, patch, tag, number] = match;
  return {
    release: [major, minor, patch].map(BigInt),
    tag: tag ?? null,
    number: number === undefined ? null : BigInt(number),
  };
}

// SemVer precedence for X.Y.Z, X.Y.Z-beta.N and X.Y.Z-dev.N: a pre-release
// sorts below its release, and its number compares numerically.
export function compareVersions(left, right) {
  const a = parts(left);
  const b = parts(right);
  for (let i = 0; i < 3; i++) {
    if (a.release[i] !== b.release[i])
      return a.release[i] > b.release[i] ? 1 : -1;
  }
  if (a.tag === b.tag) {
    if (a.number === b.number) return 0;
    return a.number > b.number ? 1 : -1;
  }
  if (a.tag === null) return 1;
  if (b.tag === null) return -1;
  return a.tag > b.tag ? 1 : -1;
}

export function assertPublishable(candidate, current) {
  parts(candidate);
  if (current === undefined) return;
  assert.ok(
    compareVersions(candidate, current.version) > 0,
    `Refusing to publish ${candidate}: not newer than the feed's ${current.version}`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [candidate, currentPath] = process.argv.slice(2);
  assert.ok(
    candidate,
    "Usage: feed-version-guard.mjs <version> [current-latest.json]",
  );
  const current = currentPath
    ? JSON.parse(readFileSync(currentPath, "utf8"))
    : undefined;
  assertPublishable(candidate, current);
  console.log(
    `${candidate} is publishable${current ? ` over ${current.version}` : ""}.`,
  );
}
