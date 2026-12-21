import { expect, it } from "vitest";
import {
  GUEST_OPTION,
  communityToOpen,
  hiddenOrigins,
  listedOrigins,
  resolveActive,
  scopeOptions,
  type JoinedCommunity,
  type Organization,
} from "./model";

const org = (id: string, slug: string): Organization => ({
  id,
  slug,
  name: slug.toUpperCase(),
  status: "active",
  role: "member",
});
const community = (
  host: string,
  organizationId: string | undefined,
  extra: Partial<JoinedCommunity> = {},
): JoinedCommunity => ({
  id: host,
  ...(organizationId ? { organizationId } : {}),
  slug: host.split("-")[1]?.split(".")[0] ?? "general",
  name: host,
  host,
  role: "member",
  archived: false,
  ...extra,
});
const acme = org("a", "acme");
const globex = org("g", "globex");
const joined = [
  community("acme-general.relay.example", "a"),
  community("acme-ops.relay.example", "a"),
  community("globex-general.relay.example", "g"),
  community("other-general.relay.example", "x", { role: "guest" }),
];

it("offers each organization and guest access only when a guest community exists", () => {
  expect(scopeOptions([acme, globex], joined).map((o) => o.id)).toEqual([
    "a",
    "g",
    GUEST_OPTION,
  ]);
  expect(scopeOptions([acme], [joined[0] as JoinedCommunity])).toHaveLength(1);
});

it("keeps the saved organization while offered and falls back to the first", () => {
  const options = scopeOptions([acme, globex], joined);
  expect(resolveActive("g", options)).toBe("g");
  expect(resolveActive("gone", options)).toBe("a");
  expect(resolveActive(undefined, [])).toBeUndefined();
});

it("hides communities of other organizations, archived ones and ones no longer listed", () => {
  const withArchived = [
    ...joined,
    community("acme-old.relay.example", "a", { archived: true }),
  ];
  const hidden = hiddenOrigins(
    "a",
    [acme, globex],
    withArchived,
    new Set(["https://revoked.relay.example"]),
  );
  expect([...hidden].sort()).toEqual([
    "https://acme-old.relay.example",
    "https://globex-general.relay.example",
    "https://other-general.relay.example",
    "https://revoked.relay.example",
  ]);
});

it("never hides a relay Builderlab does not list", () => {
  expect(hiddenOrigins("a", [acme], [], new Set()).size).toBe(0);
});

it("lists a guest community only under guest access", () => {
  const hidden = hiddenOrigins(GUEST_OPTION, [acme], joined);
  expect(hidden.has("https://acme-general.relay.example")).toBe(true);
  expect(hidden.has("https://other-general.relay.example")).toBe(false);
});

it("opens general first, then the first community of the organization", () => {
  expect(communityToOpen("a", [acme], joined)?.host).toBe(
    "acme-general.relay.example",
  );
  expect(
    communityToOpen("a", [acme], [joined[1] as JoinedCommunity])?.host,
  ).toBe("acme-ops.relay.example");
  expect(communityToOpen("zz", [acme], joined)).toBeUndefined();
});

it("remembers every listed origin for the next read", () => {
  expect(listedOrigins(joined)).toContain("https://acme-ops.relay.example");
});
