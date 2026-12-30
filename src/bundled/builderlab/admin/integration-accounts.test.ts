import { expect, it } from "vitest";
import { parseAgent, parseIntegration } from "./schema";
import { wireAgent, wireIntegration } from "./wire-fixtures";

const DAY = 86_400_000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString().replace(/\.\d+Z$/, "Z");

/** An account as an older runtime sends it: no health fields at all. */
const older = (patch: Record<string, unknown>) => {
  const {
    health: _health,
    last_verified_at: _verified,
    next_check_at: _next,
    ...rest
  } = wireIntegration(patch);
  return rest;
};

it.each([
  ["a key that expired", { secret_expires_at: inDays(-1) }, "expired"],
  [
    "a failed account whose key also expired",
    { status: "failed", secret_expires_at: inDays(-1) },
    "expired",
  ],
  ["a failed account", { status: "failed" }, "failed"],
  [
    "a key expiring within 14 days",
    { secret_expires_at: inDays(10) },
    "expiring",
  ],
  ["a key expiring later", { secret_expires_at: inDays(60) }, "active"],
  ["an account without expiry", { secret_expires_at: null }, "active"],
])(
  "derives the health of %s when the runtime sends none",
  (_, patch, health) => {
    expect(parseIntegration(older(patch)).health).toBe(health);
  },
);

it("reads the health, the last check and the next check the runtime sends", () => {
  const account = parseIntegration(
    wireIntegration({
      health: "expiring",
      last_verified_at: "2026-12-30T01:00:00Z",
      next_check_at: "2026-12-31T01:00:00Z",
    }),
  );
  expect(account.health).toBe("expiring");
  expect(account.lastVerifiedAt).toBe("2026-12-30T01:00:00Z");
  expect(account.nextCheckAt).toBe("2026-12-31T01:00:00Z");
});

it("reads the alias, the tool name and the communities, and none of them from an older runtime", () => {
  const account = parseIntegration(
    wireIntegration({
      alias: "ventas",
      mcp_server_name: "od1",
      community_ids: ["c1"],
    }),
  );
  expect(account).toMatchObject({
    alias: "ventas",
    mcpServerName: "od1",
    communityIds: ["c1"],
  });
  const {
    alias: _alias,
    mcp_server_name: _name,
    community_ids: _communities,
    ...legacy
  } = wireIntegration();
  expect(parseIntegration(legacy)).toMatchObject({
    alias: null,
    mcpServerName: null,
    communityIds: [],
  });
});

it("reads which accounts an agent is pinned to: null inherits, a list pins, absent is null", () => {
  expect(parseAgent(wireAgent()).integrationAccountIds).toBeNull();
  expect(
    parseAgent(wireAgent({ integration_account_ids: ["a", "b"] }))
      .integrationAccountIds,
  ).toEqual(["a", "b"]);
  expect(
    parseAgent(wireAgent({ integration_account_ids: [] }))
      .integrationAccountIds,
  ).toEqual([]);
  const { integration_account_ids: _ids, ...legacy } = wireAgent();
  expect(parseAgent(legacy).integrationAccountIds).toBeNull();
});
