import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Host, HostResponse } from "../../../features/host/service";
import { createTestSession } from "../test-helpers";
import { createChannelDraftClient } from "./channel-drafts";

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example");
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const response = (value: unknown, status = 200): HostResponse => ({
  status,
  headers: {},
  body: JSON.stringify(value),
});
const draftRow = {
  draft_id: "d1",
  kind: "channel",
  action: "create",
  status: "pending",
  community_url: "wss://acme.relay.example",
  requested_by_agent_name: "Jarvis",
  form: { channel_name: "Ops", visibility: "open", channel_type: "stream" },
};

async function fixture() {
  const session = createTestSession(
    async () => ({
      revision: "secret",
      account: {
        subject: "user",
        email: "a@example.com",
        canUseRemoteAgents: true,
        canUseBuilderlabDecisions: false,
        canUseHostedTranscription: false,
        canAdministerOrganization: false,
      },
    }),
    undefined,
    { request: (input) => host.request(input) },
  );
  await session.signIn();
  const host: Host = {
    runCommand: vi.fn(),
    request: vi.fn(async () => response({ draft: draftRow })),
  };
  const sent = (path: string) =>
    JSON.parse(
      vi
        .mocked(host.request)
        .mock.calls.find(([input]) => input.url.endsWith(path))?.[0].body ??
        "null",
    );
  return {
    host,
    sent,
    client: createChannelDraftClient(session),
    signal: new AbortController().signal,
  };
}

it("lists only channel drafts", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ drafts: [draftRow] }),
  );
  const drafts = await h.client.list({ signal: h.signal });
  expect(drafts.map((draft) => draft.id)).toEqual(["d1"]);
  expect(h.sent("/v3/beekeeper/list-agent-drafts")).toEqual({
    kind: "channel",
  });
});

it("refuses an unreadable list", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({}));
  await expect(h.client.list({ signal: h.signal })).rejects.toThrow(
    /invalid channel draft list/,
  );
});

it("saves the changes of a draft", async () => {
  const h = await fixture();
  const draft = await h.client.update({
    draftId: "d1",
    changes: { channel_name: "Ops 2", purpose: null },
    signal: h.signal,
  });
  expect(draft.id).toBe("d1");
  expect(h.sent("/v3/beekeeper/update-agent-draft")).toEqual({
    draft_id: "d1",
    changes: { channel_name: "Ops 2", purpose: null },
  });
});

it("approves with the id of the channel the person created", async () => {
  const h = await fixture();
  await h.client.approve({
    draftId: "d1",
    channelId: "11111111-1111-4111-8111-111111111111",
    signal: h.signal,
  });
  expect(h.sent("/v3/beekeeper/approve-agent-draft")).toEqual({
    draft_id: "d1",
    channel_id: "11111111-1111-4111-8111-111111111111",
  });
});

it("rejects a draft", async () => {
  const h = await fixture();
  await h.client.reject({ draftId: "d1", signal: h.signal });
  expect(h.sent("/v3/beekeeper/reject-agent-draft")).toEqual({
    draft_id: "d1",
  });
});

it("shows the runtime's own message and keeps its code", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response(
      { error: { code: "draft_resolved", message: "Ya se respondió." } },
      409,
    ),
  );
  await expect(
    h.client.approve({ draftId: "d1", channelId: "c", signal: h.signal }),
  ).rejects.toMatchObject({
    message: "Ya se respondió.",
    code: "draft_resolved",
    status: 409,
  });
});

it("falls back to the known words when the runtime sends no message", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ error: { code: "draft_expired" } }, 409),
  );
  await expect(
    h.client.reject({ draftId: "d1", signal: h.signal }),
  ).rejects.toMatchObject({ message: expect.stringMatching(/expired/) });
});
