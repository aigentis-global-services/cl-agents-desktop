// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { ChannelSummary } from "../relay/contracts";
import { ExternalBadge } from "./badges";
import { ChannelLinksContext } from "./react";
import { SharedChannelsSection } from "./SharedChannelsSection";
import type { RegisteredChannelLinkSource } from "./service";

afterEach(cleanup);

const viewer = "a".repeat(64);
const partner = "b".repeat(64);
const shared = [
  {
    linkId: "l1",
    communityUrl: "https://acme.relay.example",
    relayUrl: "wss://acme.relay.example",
    channelId: "c1",
    channelName: "clientes",
    communityName: "Ventas",
    organizationName: "Acme",
  },
];

function source(served = true) {
  const people = new Map([[partner, "Globex"]]);
  const nobody = new Map<string, string>();
  return {
    id: "test",
    key: "test/test",
    pluginId: "test",
    revision: "1",
    subscribe: () => () => {},
    available: () => served,
    RequestLink: () => null,
    shared: () => shared,
    join: vi.fn(),
    loadParticipants: vi.fn(),
    participants: (_url: string, channel: string) =>
      channel === "c1" ? people : nobody,
  } satisfies RegisteredChannelLinkSource;
}

function within(value: ReturnType<typeof source>, children: React.ReactNode) {
  const sources = [value];
  const service = { snapshot: () => sources, subscribe: () => () => {} };
  return render(
    <ChannelLinksContext.Provider value={service}>
      {children}
    </ChannelLinksContext.Provider>,
  );
}

it("opens a shared channel of a held community, and offers to join another", async () => {
  const user = userEvent.setup();
  const value = source();
  const onOpen = vi.fn();
  const row = () => screen.getByRole("button", { name: "#clientes · Acme" });
  const section = (memberships: { id: string }[]) => (
    <SharedChannelsSection
      memberships={memberships}
      viewer={viewer}
      onOpen={onOpen}
      onJoin={() => {}}
    />
  );
  within(value, section([]));
  await user.click(row());
  expect(value.join).toHaveBeenCalledWith("wss://acme.relay.example");
  cleanup();
  within(value, section([{ id: "wss://acme.relay.example" }]));
  await user.click(row());
  expect(onOpen).toHaveBeenCalledWith({
    version: 1,
    kind: "conversation",
    scope: { viewer, communityOrigin: "https://acme.relay.example" },
    channelId: "c1",
  });
});

it("shows nothing where channel links are not served", () => {
  within(
    source(false),
    <SharedChannelsSection
      memberships={[]}
      viewer={viewer}
      onOpen={() => {}}
      onJoin={() => {}}
    />,
  );
  expect(screen.queryByRole("button")).toBeNull();
});

it("names a partner person's organization in a linked channel only", () => {
  const channels: ChannelSummary[] = [
    { id: "c1", name: "clientes", linked: true },
    { id: "c2", name: "general" },
  ];
  const list = { channels, complete: true };
  const session = {
    scope: `https://acme.relay.example:${viewer}`,
    channels: {
      list: () => list as never,
      subscribeList: () => () => {},
    },
  };
  const value = source();
  within(
    value,
    <>
      <ExternalBadge session={session} channelId="c1" pubkey={partner} />
      <ExternalBadge session={session} channelId="c2" pubkey={partner} />
    </>,
  );
  expect(screen.getByText("External · Globex")).toBeInTheDocument();
  expect(value.loadParticipants).toHaveBeenCalledExactlyOnceWith(
    "https://acme.relay.example",
    "c1",
  );
});
