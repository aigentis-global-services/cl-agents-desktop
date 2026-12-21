import { afterEach, expect, it, vi } from "vitest";
import type { BuilderlabSession } from "../session";
import type { OrganizationsClient } from "./client";
import { createOrganizationContext } from "./context";
import type { JoinedCommunity, Organization } from "./model";

afterEach(() => vi.useRealTimers());

const acme: Organization = {
  id: "a",
  slug: "acme",
  name: "Acme",
  status: "active",
  role: "owner",
};
const globex: Organization = {
  id: "g",
  slug: "globex",
  name: "Globex",
  status: "active",
  role: "member",
};
const row = (
  host: string,
  organizationId: string,
  slug = "general",
): JoinedCommunity => ({
  id: host,
  organizationId,
  slug,
  name: slug,
  host,
  role: "member",
  archived: false,
});
const communities = [
  row("acme-general.relay.example", "a"),
  row("globex-general.relay.example", "g"),
  row("globex-ops.relay.example", "g", "ops"),
];

function setup(saved?: unknown) {
  const credential = {
    revision: "r1",
    account: { subject: "user-1" },
  } as unknown as ReturnType<BuilderlabSession["credential"]>;
  let signedIn = true;
  const listeners = new Set<() => void>();
  const session = {
    snapshot: () => ({ status: signedIn ? "signed-in" : "signed-out" }),
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    credential: () => credential,
  } as unknown as BuilderlabSession;
  const client = {
    organizations: vi.fn(async () => [acme, globex]),
    joined: vi.fn(async () => ({ communities, truncated: false })),
  } as unknown as OrganizationsClient;
  const data = new Map<string, string>();
  if (saved)
    data.set("colmenis.builderlab.organizations", JSON.stringify(saved));
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
  const context = createOrganizationContext({ client, session, storage });
  return {
    context,
    client,
    data,
    signOut() {
      signedIn = false;
      for (const listener of listeners) listener();
    },
  };
}

it("offers the account's organizations after sign-in and hides the other organizations' communities", async () => {
  const h = setup();
  await vi.waitFor(() =>
    expect(h.context.scope.state().options.map((o) => o.id)).toEqual([
      "a",
      "g",
    ]),
  );
  const state = h.context.scope.state();
  expect(state.selected).toBe("a");
  expect([...state.hidden].sort()).toEqual([
    "https://globex-general.relay.example",
    "https://globex-ops.relay.example",
  ]);
  expect(h.context.activeOrganization()).toBe("a");
  h.context.dispose();
});

it("switches the active organization without reading the server again or signing out", async () => {
  const h = setup();
  await vi.waitFor(() =>
    expect(h.context.scope.state().options).toHaveLength(2),
  );
  const seen = vi.fn();
  h.context.scope.subscribe(seen);
  expect(h.context.scope.select("g")).toBe(
    "https://globex-general.relay.example",
  );
  expect(h.context.activeOrganization()).toBe("g");
  expect([...h.context.scope.state().hidden]).toEqual([
    "https://acme-general.relay.example",
  ]);
  expect(seen).toHaveBeenCalled();
  expect(h.client.organizations).toHaveBeenCalledTimes(1);
  expect(h.data.get("colmenis.builderlab.organizations")).toContain(
    '"active":"g"',
  );
  expect(h.context.scope.select("unknown")).toBeUndefined();
  h.context.dispose();
});

it("restores the saved organization for the same account and hides a community that is no longer listed", async () => {
  const h = setup({
    subject: "user-1",
    active: "g",
    seen: ["https://gone-general.relay.example"],
  });
  await vi.waitFor(() =>
    expect(h.context.scope.state().options).toHaveLength(2),
  );
  const state = h.context.scope.state();
  expect(state.selected).toBe("g");
  expect(state.hidden.has("https://gone-general.relay.example")).toBe(true);
  h.context.dispose();
});

it("ignores a record saved for another account", async () => {
  const h = setup({ subject: "someone-else", active: "g", seen: [] });
  await vi.waitFor(() =>
    expect(h.context.scope.state().options).toHaveLength(2),
  );
  expect(h.context.scope.state().selected).toBe("a");
  h.context.dispose();
});

it("lists nothing once signed out", async () => {
  const h = setup();
  await vi.waitFor(() =>
    expect(h.context.scope.state().options).toHaveLength(2),
  );
  h.signOut();
  expect(h.context.scope.state().options).toEqual([]);
  expect(h.context.scope.select("a")).toBeUndefined();
  h.context.dispose();
});
