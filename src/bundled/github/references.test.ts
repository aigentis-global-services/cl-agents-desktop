import { expect, it } from "vitest";
import { parseGitHubReference } from "./references";

it("recognizes typed GitHub references while refusing lookalike hosts and invalid targets", () => {
  for (const [path, kind] of [
    ["aigentis-global-services/cl-agents-core", "repository"],
    ["aigentis-global-services/cl-agents-core/pull/23", "pull"],
    ["aigentis-global-services/cl-agents-core/issues/12", "issue"],
    ["aigentis-global-services/cl-agents-core/commit/abcdef1234", "commit"],
    ["aigentis-global-services/cl-agents-core/pull/2147483647", "pull"],
  ]) {
    expect(parseGitHubReference(`https://github.com/${path}`)?.kind).toBe(kind);
  }
  for (const url of [
    "https://github.com.evil.test/aigentis-global-services/cl-agents-core/pull/23",
    "https://someone@github.com/aigentis-global-services/cl-agents-core",
    "http://github.com/aigentis-global-services/cl-agents-core",
    "https://github.com/aigentis-global-services/cl-agents-core/tree/main",
    "https://github.com/aigentis-global-services/cl-agents-core/blob/main/README.md",
    "https://github.com/aigentis-global-services/cl-agents-core/pull/0",
    "https://github.com/aigentis-global-services/cl-agents-core/pull/2147483648",
    "https://github.com/aigentis-global-services/cl-agents-core/issues/99999999999",
    "https://github.com/aigentis-global-services/cl-agents-core/commit/nope",
  ])
    expect(parseGitHubReference(url)).toBeUndefined();
});

it("claims only PR and issue links whose target the pane can show", () => {
  const pull =
    "https://github.com/aigentis-global-services/cl-agents-desktop/pull/838";
  expect(parseGitHubReference(`${pull}?view=all`)?.url).toBe(pull);
  expect(
    parseGitHubReference(
      "https://github.com/aigentis-global-services/cl-agents-desktop/issues/12",
    ),
  ).toEqual({
    url: "https://github.com/aigentis-global-services/cl-agents-desktop/issues/12",
    repository: "aigentis-global-services/cl-agents-desktop",
    kind: "issue",
    label: "#12",
  });
  for (const url of [
    `${pull}#issuecomment-123`,
    `${pull}#pullrequestreview-456`,
    `${pull}#discussion_r4240253516`,
    `${pull}#event-987`,
    `${pull}#partial-timeline`,
    `${pull}#issuecomment-`,
    `${pull}#pullrequestreview-abc`,
    `${pull}/files`,
    `${pull}/files#diff-0123abcd`,
    `${pull}/files#r4240253516`,
    `${pull}/files/abcdef1..0123456`,
    `${pull}/commits`,
    `${pull}/commits/abcdef1`,
    `${pull}/commits/abcdef1#r4240253516`,
    `${pull}/checks`,
    `${pull}/checks?check_run_id=1`,
    `${pull}/conflicts`,
    `${pull}/changes`,
    `${pull}/activity`,
    "https://github.com/aigentis-global-services/cl-agents-desktop/issues/12#issuecomment-123",
  ])
    expect(parseGitHubReference(url), url).toBeUndefined();
});

it("identifies the parent pull request for badges without claiming its navigation target", () => {
  const pull =
    "https://github.com/aigentis-global-services/cl-agents-desktop/pull/2043";
  for (const suffix of [
    "#top",
    "#issuecomment-123",
    "?view=all#discussion_r456",
    "/commits",
    "/commits/abcdef1#r456",
    "/checks?check_run_id=1",
    "/changes",
    "/files#diff-0123abcd",
    "/files/abcdef1..0123456",
    "/activity/",
  ]) {
    expect(parseGitHubReference(`${pull}${suffix}`), suffix).toBeUndefined();
    expect(
      parseGitHubReference(`${pull}${suffix}`, { pullSubtargets: true }),
      suffix,
    ).toEqual(parseGitHubReference(pull));
  }
  for (const url of [
    "https://github.com.evil.test/aigentis-global-services/cl-agents-core/pull/23/checks",
    "https://someone@github.com/aigentis-global-services/cl-agents-core/pull/23#top",
    "https://github.com:123/aigentis-global-services/cl-agents-core/pull/23/checks",
    "http://github.com/aigentis-global-services/cl-agents-core/pull/23#top",
    "https://github.com/aigentis-global-services/cl-agents-core/pull/0/checks",
    "https://github.com/aigentis-global-services/cl-agents-core/pull/2147483648#top",
    "https://github.com/aigentis-global-services/cl-agents-core/pull/23oops/checks",
    "https://github.com/aigentis-global-services/cl-agents-core/issues/12#issuecomment-123",
    "https://github.com/aigentis-global-services/cl-agents-core/issues/12/checks",
  ])
    expect(
      parseGitHubReference(url, { pullSubtargets: true }),
      url,
    ).toBeUndefined();
});
