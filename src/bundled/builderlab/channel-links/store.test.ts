// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { createChannelLinksClient } from "./client";
import { createChannelLinksStore } from "./store";
import { linkSession, type Routes } from "./testing";

afterEach(() => vi.useRealTimers());

const store = (routes: Routes) => {
  const fake = linkSession(routes);
  return {
    fake,
    store: createChannelLinksStore({
      client: createChannelLinksClient(fake.session),
      session: fake.session,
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
