// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createChannelLinksClient } from "./client";
import { createChannelLinksStore } from "./store";
import { linkSession, type Routes } from "./testing";
import { createOrganizationsClient } from "../organizations/client";

afterEach(() => vi.useRealTimers());

const store = (routes: Routes) => {
  const fake = linkSession(routes);
  return {
    fake,
    store: createChannelLinksStore({
      client: createChannelLinksClient(fake.session),
      session: fake.session,
      organizations: createOrganizationsClient(fake.session),
    }),
  };
};

it("serves links only once Builderlab answers its route, and drops them at sign-out", async () => {
  const on = store({ "channel-links/mine": { body: { channels: [] } } });
  await vi.waitFor(() => expect(on.store.available()).toBe(true));
  on.fake.signOut();
  expect(on.store.available()).toBe(false);

  const off = store({});
  await vi.waitFor(() => expect(off.fake.calls).toHaveLength(1));
  expect(off.store.available()).toBe(false);
  off.store.dispose();
});

it("lists the other communities' linked channels and names their partner people", async () => {
  const on = store({
    "channel-links/mine": {
      body: {
        channels: [
          {
            link_id: "l1",
            host_community_id: "host-1",
            host_community_name: "Ventas",
            community_host: "acme.relay.example",
            relay_url: "wss://acme.relay.example",
            host_organization_name: "Acme",
            channel_id: "c1",
            channel_name: "clientes",
          },
        ],
      },
    },
    "channel-links/participants": {
      body: {
        participants: [{ pubkey: "f".repeat(64), organization_name: "Globex" }],
      },
    },
  });
  await vi.waitFor(() => expect(on.store.shared()).toHaveLength(1));
  expect(on.store.shared()[0]).toMatchObject({
    communityUrl: "https://acme.relay.example",
    organizationName: "Acme",
  });
  on.store.loadParticipants("https://acme.relay.example", "c1");
  await vi.waitFor(() =>
    expect(
      on.store
        .participants("https://acme.relay.example", "c1")
        .get("f".repeat(64)),
    ).toBe("Globex"),
  );
  expect(on.fake.calls.at(-1)?.body).toEqual({
    community_id: "host-1",
    channel_id: "c1",
  });
  on.store.dispose();
});
