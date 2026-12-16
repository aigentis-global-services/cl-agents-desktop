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
  vi.stubEnv("VITE_BUZZ_BUILDERLAB_URL", "https://builderlab.example"),
);
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

/** A server listing the agent with these fields; `saved` is what each
 * update-agent call asked for, answered with `status`. */
async function open(fields: object, status = 200, signedIn = true) {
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
  const Access = createAccessTab(relay, createAgentClient(session), session);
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
