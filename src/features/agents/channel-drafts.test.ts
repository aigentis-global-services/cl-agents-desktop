import { expect, it, vi } from "vitest";
import {
  acceptChannelDraft,
  channelFormErrors,
  channelFormChanges,
  parseChannelDraft,
  type ChannelDraft,
  type RemoteChannelDrafts,
} from "./channel-drafts";

const KEY_A = "a".repeat(64);
const KEY_B = "b".repeat(64);

const row = (patch: Record<string, unknown> = {}) => ({
  draft_id: "d1",
  kind: "channel",
  action: "create",
  status: "pending",
  community_url: "wss://acme.relay.colmenis.ai",
  requested_by_agent_name: "Jarvis",
  requested_by_agent_id: "a1",
  expires_at: "2026-12-31T10:00:00Z",
  resolved_channel_id: null,
  payload: { channel_name: "Ops", visibility: "open", channel_type: "stream" },
  form: {
    channel_name: "Ops",
    purpose: "Runbooks",
    visibility: "private",
    channel_type: "forum",
    member_pubkeys: [KEY_A],
    agent_pubkeys: [KEY_B],
  },
  ...patch,
});

const draft = (): ChannelDraft => parseChannelDraft(row());

it("reads a channel draft from its form", () => {
  expect(draft()).toMatchObject({
    id: "d1",
    status: "pending",
    community: "wss://acme.relay.colmenis.ai",
    requestedByName: "Jarvis",
    form: {
      name: "Ops",
      purpose: "Runbooks",
      visibility: "private",
      channelType: "forum",
      members: [KEY_A],
      agents: [KEY_B],
    },
  });
});

it("applies the defaults for a form without optional fields", () => {
  const parsed = parseChannelDraft(
    row({ form: { channel_name: "Ops" }, payload: { channel_name: "Ops" } }),
  );
  expect(parsed.form).toEqual({
    name: "Ops",
    purpose: "",
    visibility: "open",
    channelType: "stream",
    members: [],
    agents: [],
  });
});

it("refuses a row that is not a channel draft", () => {
  expect(() => parseChannelDraft(row({ kind: "agent" }))).toThrow(
    /invalid channel draft/,
  );
  expect(() => parseChannelDraft(null)).toThrow(/invalid channel draft/);
  expect(() => parseChannelDraft(row({ form: { purpose: "x" } }))).toThrow(
    /invalid channel draft/,
  );
});

const form = () => draft().form;

it("accepts a valid form", () => {
  expect(channelFormErrors(form())).toEqual({});
});

it("requires a name of 1 to 255 characters after canonicalization", () => {
  expect(channelFormErrors({ ...form(), name: "  #  " }).name).toMatch(/name/i);
  expect(channelFormErrors({ ...form(), name: "x".repeat(256) }).name).toMatch(
    /255/,
  );
  expect(channelFormErrors({ ...form(), name: " #Ops " })).toEqual({});
  expect(channelFormErrors({ ...form(), name: "a\u0007b" }).name).toBeDefined();
});

it("keeps the purpose to one line of at most 200 characters", () => {
  expect(channelFormErrors({ ...form(), purpose: "" })).toEqual({});
  expect(
    channelFormErrors({ ...form(), purpose: "x".repeat(201) }).purpose,
  ).toMatch(/200/);
  expect(channelFormErrors({ ...form(), purpose: "one\ntwo" }).purpose).toMatch(
    /one line/,
  );
});

it("allows at most 32 distinct people and agents together", () => {
  const keys = (count: number, offset = 0) =>
    Array.from({ length: count }, (_, index) =>
      (index + offset + 1).toString(16).padStart(64, "0"),
    );
  expect(
    channelFormErrors({ ...form(), members: keys(20), agents: keys(12, 20) }),
  ).toEqual({});
  expect(
    channelFormErrors({ ...form(), members: keys(20), agents: keys(13, 20) })
      .people,
  ).toMatch(/32/);
});

it("sends only what changed, clearing with null, canonical", () => {
  const start = form();
  expect(channelFormChanges(start, start)).toEqual({});
  expect(
    channelFormChanges(start, {
      ...start,
      name: " #Ops 2 ",
      purpose: "",
      visibility: "open",
      channelType: "stream",
      members: [],
      agents: [KEY_B],
    }),
  ).toEqual({
    channel_name: "Ops 2",
    purpose: null,
    visibility: "open",
    channel_type: "stream",
    member_pubkeys: null,
  });
});

function ports(overrides: Partial<RemoteChannelDrafts> = {}) {
  const source = {
    list: vi.fn(async () => []),
    update: vi.fn(async () => draft()),
    approve: vi.fn(async () => draft()),
    reject: vi.fn(async () => draft()),
    ...overrides,
  } as RemoteChannelDrafts;
  const create = vi.fn(async () => "11111111-1111-4111-8111-111111111111");
  return { source, create };
}
const signal = new AbortController().signal;

it("saves the form, creates the channel with the user's key, then approves it", async () => {
  const { source, create } = ports();
  const edited = { ...form(), name: "Ops 2" };
  const result = await acceptChannelDraft({
    draft: draft(),
    form: edited,
    source,
    createChannel: create,
    signal,
  });
  expect(source.update).toHaveBeenCalledWith(
    expect.objectContaining({
      draftId: "d1",
      changes: { channel_name: "Ops 2" },
    }),
  );
  expect(create).toHaveBeenCalledWith({
    name: "Ops 2",
    description: "Runbooks",
    visibility: "private",
    channelType: "forum",
    members: [KEY_A, KEY_B],
  });
  expect(source.approve).toHaveBeenCalledWith(
    expect.objectContaining({
      draftId: "d1",
      channelId: "11111111-1111-4111-8111-111111111111",
    }),
  );
  expect(result.channelId).toBe("11111111-1111-4111-8111-111111111111");
  const order = [
    (source.update as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0],
    create.mock.invocationCallOrder[0],
    (source.approve as ReturnType<typeof vi.fn>).mock.invocationCallOrder[0],
  ];
  expect(order).toEqual([...order].sort((a, b) => (a ?? 0) - (b ?? 0)));
});

it("saves an emptied purpose as a clear and creates the channel without an about", async () => {
  const { source, create } = ports();
  await acceptChannelDraft({
    draft: draft(),
    form: { ...form(), purpose: "" },
    source,
    createChannel: create,
    signal,
  });
  expect(source.update).toHaveBeenCalledWith(
    expect.objectContaining({ changes: { purpose: null } }),
  );
  expect(create).toHaveBeenCalledWith(
    expect.not.objectContaining({ description: expect.anything() }),
  );
});

it("does not save a form nobody changed", async () => {
  const { source, create } = ports();
  await acceptChannelDraft({
    draft: draft(),
    form: form(),
    source,
    createChannel: create,
    signal,
  });
  expect(source.update).not.toHaveBeenCalled();
  expect(source.approve).toHaveBeenCalled();
});

it("creates nothing when saving fails", async () => {
  const { source, create } = ports({
    update: vi.fn(async () => {
      throw new Error("Esta propuesta ya fue respondida.");
    }),
  });
  await expect(
    acceptChannelDraft({
      draft: draft(),
      form: { ...form(), name: "Other" },
      source,
      createChannel: create,
      signal,
    }),
  ).rejects.toThrow("Esta propuesta ya fue respondida.");
  expect(create).not.toHaveBeenCalled();
  expect(source.approve).not.toHaveBeenCalled();
});

it("reports the created channel when approving fails, and retries only the approval", async () => {
  const approve = vi
    .fn()
    .mockRejectedValueOnce(new Error("temporarily unavailable"))
    .mockResolvedValueOnce(draft());
  const { source, create } = ports({ approve });
  const attempt = () =>
    acceptChannelDraft({
      draft: draft(),
      form: form(),
      source,
      createChannel: create,
      signal,
    });
  const failure = await attempt().catch((error) => error);
  expect(failure).toMatchObject({
    name: "ChannelCreatedNotApproved",
    channelId: "11111111-1111-4111-8111-111111111111",
    message: expect.stringContaining("temporarily unavailable"),
  });
  const result = await acceptChannelDraft({
    draft: draft(),
    form: form(),
    source,
    createChannel: create,
    signal,
    channelId: failure.channelId,
  });
  expect(create).toHaveBeenCalledTimes(1);
  expect(source.update).not.toHaveBeenCalled();
  expect(approve).toHaveBeenCalledTimes(2);
  expect(approve).toHaveBeenLastCalledWith(
    expect.objectContaining({ channelId: failure.channelId }),
  );
  expect(result.channelId).toBe(failure.channelId);
});

it("keeps the draft pending when the relay refuses the channel", async () => {
  const { source } = ports();
  const create = vi.fn(async () => {
    throw new Error("restricted: guests cannot create channels");
  });
  await expect(
    acceptChannelDraft({
      draft: draft(),
      form: form(),
      source,
      createChannel: create,
      signal,
    }),
  ).rejects.toThrow("restricted: guests cannot create channels");
  expect(source.approve).not.toHaveBeenCalled();
});
