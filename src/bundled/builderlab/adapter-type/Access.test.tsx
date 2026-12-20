// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OWNER_ONLY } from "../../../features/agents/access-policy";
import type { Agent } from "../../../features/agents/service";
import type { Host } from "../../../features/host/service";
import type { RelayData } from "../../../features/relay/service";
import { createAgentClient } from "../agents/client";
import { createTestSession } from "../test-helpers";
import { createAccessTab } from "./Access";

const pubkey = "ab".repeat(32);
const friend = "cd".repeat(32);
const other = "12".repeat(32);
const agent = {
  key: pubkey,
  pubkey,
  name: "Helper",
  owner: "ef".repeat(32),
  relay: "wss://community.example",
  place: "hosted",
  access: OWNER_ONLY,
} as unknown as Agent;
const disconnected = { status: "disconnected", generation: 0 };
const relay = {
  snapshot: () => disconnected,
  subscribe: () => () => {},
} as unknown as RelayData;

beforeEach(() =>
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example"),
);
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/** A server listing the agent with these fields; `saved` is what each
 * update-agent call asked for, answered with `status`. */
async function open(
  fields: object,
  status = 200,
  signedIn = true,
  channels?: readonly object[],
) {
  const saved: unknown[] = [];
  const request = vi.fn<Host["request"]>(async ({ url, body }) => {
    if (url.endsWith("/update-agent")) {
      saved.push(JSON.parse(body ?? "{}"));
      return { status, headers: {}, body: "{}" };
    }
    const row = {
      agent_id: "one",
      agent_pubkey: pubkey,
      agent_name: "Helper",
      status: 2,
      ...fields,
    };
    return {
      status: 200,
      headers: {},
      body: JSON.stringify({ status: 1, agents: [row] }),
    };
  });
  const session = createTestSession(
    async () => ({
      revision: "credential",
      account: {
        subject: "account-a",
        email: "a@example.com",
        canUseRemoteAgents: true,
        canUseBuilderlabDecisions: false,
        canUseHostedTranscription: false,
        canAdministerOrganization: false,
      },
    }),
    vi.fn(),
    { request },
  );
  if (signedIn) await session.signIn();
  const list = { status: "ready", channels };
  const profiles = new Map();
  const connected = channels && {
    status: "ready",
    generation: 1,
    session: {
      channels: {
        list: () => list,
        subscribeList: () => () => {},
        ensureList: () => {},
      },
      profiles: {
        subscribe: () => () => {},
        snapshot: () => profiles,
        ensure: async () => {},
      },
    },
  };
  const Access = createAccessTab(
    connected
      ? ({
          snapshot: () => connected,
          subscribe: () => () => {},
        } as unknown as RelayData)
      : relay,
    createAgentClient(session),
    session,
  );
  render(<Access agent={agent} save={async () => {}} />);
  return { saved, request, user: userEvent.setup() };
}

const people = () =>
  screen.findByRole("radio", { name: "Me and people I choose" });
const search = () =>
  screen.getByRole("searchbox", { name: "Add people by name or public key" });

it("lets the owner add people and go back to owner only through the server", async () => {
  const { saved, user } = await open({ allowed_pubkeys: [friend] });

  expect(await people()).toBeChecked();
  // Neither channels nor open DMs: the server supports only people.
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  expect(screen.queryByRole("switch")).toBeNull();

  await user.type(search(), `${other}{Enter}`);
  expect(screen.getByText(/Saving restarts the agent/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/^Saved/)).toBeVisible();

  await user.click(screen.getByRole("radio", { name: "Only me" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/^Saved/)).toBeVisible();
  expect(saved).toEqual([
    { agent_pubkey: pubkey, allowed_pubkeys: [other, friend] },
    { agent_pubkey: pubkey, allowed_pubkeys: [] },
  ]);
});

it("offers no one else on a server that doesn't list the field", async () => {
  const { saved } = await open({});

  expect(
    await screen.findByText(/doesn't let other people send it instructions/),
  ).toBeVisible();
  expect(screen.getAllByRole("radio")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  expect(saved).toEqual([]);
});

it("keeps the draft and says so when the server refuses it", async () => {
  const { user } = await open({ allowed_pubkeys: [] }, 409);

  await user.click(await people());
  await user.type(search(), `${friend}{Enter}`);
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("409");
  expect(screen.queryByText(/^Saved/)).toBeNull();
  expect(await people()).toBeChecked();
});

it("asks a signed-out owner to sign in before reading anything", async () => {
  const { request } = await open({ allowed_pubkeys: [] }, 200, false);

  expect(screen.getByText(/Sign in to see and choose/)).toBeVisible();
  expect(request).not.toHaveBeenCalled();
});

const design = "0b8a7f4e-5c1d-4e2a-9f3b-6d7c8e9a0b1c";
const ops = "1c9b8a5f-6d2e-4f3b-8a4c-7e8d9f0a1b2d";
const left = "2dac9b6a-7e3f-4a4c-9b5d-8f9e0a1b2c3e";
const community = [
  { id: design, name: "design", channelType: "stream", members: [pubkey] },
  { id: ops, name: "ops", channelType: "stream", members: [friend] },
  { id: "dm", name: "Bea", channelType: "dm", members: [pubkey, friend] },
  { id: left, name: "old", channelType: "stream", members: [friend] },
];
const mixed = () =>
  screen.findByRole("radio", { name: "Me and people or channels I choose" });

it("lets the owner combine people and channels and sends only what changed", async () => {
  const { saved, user } = await open(
    { allowed_pubkeys: [friend], allowed_channels: [left] },
    200,
    true,
    community,
  );

  expect(await mixed()).toBeChecked();
  expect(screen.getAllByRole("radio")).toHaveLength(2);
  // Only channels the agent is in, never DMs; a saved one it left stays.
  expect(screen.getByRole("checkbox", { name: "#design" })).toBeVisible();
  expect(screen.queryByRole("checkbox", { name: "#ops" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: "#Bea" })).toBeNull();
  expect(screen.getByRole("checkbox", { name: "#old" })).toBeChecked();
  expect(screen.getByText(/isn't in this channel/)).toBeVisible();
  expect(screen.getByText(/including people added to it later/)).toBeVisible();
  expect(screen.getAllByText(/search its knowledge bases/)).toHaveLength(2);
  expect(screen.getByText(/can give that access/)).toBeVisible();
  expect(screen.getByText(/within seconds, without a restart/)).toBeVisible();

  await user.click(screen.getByRole("checkbox", { name: "#design" }));
  expect(screen.getByText(/Saving restarts the agent/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/^Saved/)).toBeVisible();
  // Back to the list the server sent: the people list never travelled.
  await user.click(screen.getByRole("checkbox", { name: "#design" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await user.click(screen.getByRole("checkbox", { name: "#old" }));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await screen.findAllByText(/^Saved/);
  expect(saved).toEqual([
    { agent_pubkey: pubkey, allowed_channels: [design, left].sort() },
    { agent_pubkey: pubkey, allowed_channels: [left] },
    { agent_pubkey: pubkey, allowed_channels: [] },
  ]);
});

it("offers and sends no channels when the server doesn't list them", async () => {
  const { saved, user } = await open(
    { allowed_pubkeys: [] },
    200,
    true,
    community,
  );

  await user.click(await people());
  expect(screen.queryByRole("checkbox")).toBeNull();
  await user.type(search(), `${other}{Enter}`);
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(/^Saved/)).toBeVisible();
  expect(saved).toEqual([{ agent_pubkey: pubkey, allowed_pubkeys: [other] }]);
});

it("says so for a saved channel that cannot be found", async () => {
  await open(
    { allowed_pubkeys: [], allowed_channels: [ops.replace("1c", "ff")] },
    200,
    true,
    community,
  );

  expect(await screen.findByText(/Can't be found/)).toBeVisible();
});

it("offers at most 50 channels", async () => {
  const many = Array.from({ length: 51 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    name: `c${String(i).padStart(2, "0")}`,
    channelType: "stream",
    members: [pubkey],
  }));
  const { user } = await open(
    { allowed_pubkeys: [], allowed_channels: [] },
    200,
    true,
    many,
  );

  await user.click(await mixed());
  for (const box of screen.getAllByRole("checkbox")) await user.click(box);
  expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(50);
  expect(screen.getByRole("alert")).toHaveTextContent("at most 50 channels");
});
