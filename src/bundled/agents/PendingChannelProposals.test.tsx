// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import {
  parseChannelDraft,
  type ChannelDraft,
  type RemoteChannelDrafts,
} from "../../features/agents/channel-drafts";
import type { RelayData } from "../../features/relay/service";
import { PendingChannelProposals } from "./PendingChannelProposals";

afterEach(cleanup);

const KEY_A = "a".repeat(64);
const KEY_B = "b".repeat(64);
const CHANNEL = "11111111-1111-4111-8111-111111111111";

const draft = (patch: Record<string, unknown> = {}): ChannelDraft =>
  parseChannelDraft({
    draft_id: "d1",
    kind: "channel",
    action: "create",
    status: "pending",
    community_url: "wss://acme.relay.example",
    requested_by_agent_name: "Jarvis",
    requested_by_agent_id: "a1",
    expires_at: "2026-12-31T10:00:00Z",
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

function setup({
  drafts = [draft()],
  origin = "https://acme.relay.example",
  overrides = {},
}: {
  drafts?: readonly ChannelDraft[];
  origin?: string;
  overrides?: Partial<RemoteChannelDrafts>;
} = {}) {
  let listed = drafts;
  const source = {
    list: vi.fn(async () => listed),
    update: vi.fn(async () => draft()),
    approve: vi.fn(async () => {
      listed = [];
      return draft();
    }),
    reject: vi.fn(async () => {
      listed = [];
      return draft();
    }),
    ...overrides,
  } as RemoteChannelDrafts;
  const create = vi.fn(async () => CHANNEL);
  const profiles = new Map([[KEY_A, { name: "Ana", nameIsFallback: false }]]);
  const snapshot = {
    status: "ready",
    origin,
    session: {
      profiles: {
        snapshot: () => profiles,
        subscribe: () => () => {},
        ensure: async () => {},
      },
      channelCreation: { create },
    },
  };
  const relay = {
    snapshot: () => snapshot,
    subscribe: () => () => {},
  } as unknown as RelayData;
  render(<PendingChannelProposals source={source} relay={relay} />);
  return { source, create };
}

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Review" }));
  return screen.findByRole("dialog");
};

it("shows nothing without a channel proposal", async () => {
  const { source } = setup({ drafts: [] });
  await waitFor(() => expect(source.list).toHaveBeenCalled());
  expect(
    screen.queryByRole("region", { name: "Pending channel proposals" }),
  ).toBeNull();
});

it("lists proposals with who proposed them", async () => {
  setup();
  const region = await screen.findByRole("region", {
    name: "Pending channel proposals",
  });
  expect(within(region).getByText("Create #Ops")).toBeVisible();
  expect(within(region).getByText(/Proposed by Jarvis/)).toBeVisible();
});

it("opens a form prefilled from the proposal, with names for the people", async () => {
  const user = userEvent.setup();
  setup();
  const dialog = await open(user);
  expect(within(dialog).getByLabelText("Channel name")).toHaveValue("Ops");
  expect(within(dialog).getByLabelText(/^Purpose/)).toHaveValue("Runbooks");
  expect(within(dialog).getByRole("radio", { name: /Private/ })).toBeChecked();
  expect(within(dialog).getByRole("radio", { name: /Forum/ })).toBeChecked();
  expect(within(dialog).getByText("Ana")).toBeVisible();
  expect(within(dialog).getByText(/Jarvis/)).toBeVisible();
  expect(within(dialog).getByLabelText("Community")).toHaveValue(
    "wss://acme.relay.example",
  );
  expect(within(dialog).getByLabelText("Community")).toHaveAttribute(
    "readonly",
  );
});

it("refuses an invalid form before sending anything", async () => {
  const user = userEvent.setup();
  const { source, create } = setup();
  const dialog = await open(user);
  await user.clear(within(dialog).getByLabelText("Channel name"));
  expect(within(dialog).getByText(/Enter a channel name/)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Accept" })).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  expect(source.update).not.toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});

it("saves edits, including a removed person", async () => {
  const user = userEvent.setup();
  const { source } = setup();
  const dialog = await open(user);
  await user.type(within(dialog).getByLabelText("Channel name"), " 2");
  await user.click(within(dialog).getByRole("button", { name: "Remove Ana" }));
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(source.update).toHaveBeenCalledWith(
      expect.objectContaining({
        draftId: "d1",
        changes: { channel_name: "Ops 2", member_pubkeys: null },
      }),
    ),
  );
});

it("accepts: saves, creates the channel with the person's key, then approves", async () => {
  const user = userEvent.setup();
  const { source, create } = setup();
  const dialog = await open(user);
  await user.type(within(dialog).getByLabelText("Channel name"), " 2");
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  await waitFor(() => expect(source.approve).toHaveBeenCalled());
  expect(source.update).toHaveBeenCalledWith(
    expect.objectContaining({ changes: { channel_name: "Ops 2" } }),
  );
  expect(create).toHaveBeenCalledWith({
    name: "Ops 2",
    description: "Runbooks",
    visibility: "private",
    channelType: "forum",
    members: [KEY_A, KEY_B],
  });
  expect(source.approve).toHaveBeenCalledWith(
    expect.objectContaining({ draftId: "d1", channelId: CHANNEL }),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("says the channel exists when the approval fails, and retries only the approval", async () => {
  const user = userEvent.setup();
  const approve = vi
    .fn()
    .mockRejectedValueOnce(new Error("Servicio no disponible."))
    .mockResolvedValueOnce(draft());
  const { create, source } = setup({ overrides: { approve } });
  const dialog = await open(user);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  const alert = await within(dialog).findByRole("alert");
  expect(alert).toHaveTextContent("The channel was created");
  expect(alert).toHaveTextContent("Servicio no disponible.");
  expect(within(dialog).getByLabelText("Channel name")).toBeDisabled();
  await user.click(
    within(dialog).getByRole("button", { name: "Finish accepting" }),
  );
  await waitFor(() => expect(approve).toHaveBeenCalledTimes(2));
  expect(create).toHaveBeenCalledTimes(1);
  expect(source.update).not.toHaveBeenCalled();
  expect(approve).toHaveBeenLastCalledWith(
    expect.objectContaining({ channelId: CHANNEL }),
  );
});

it("shows the relay's refusal as is and approves nothing", async () => {
  const user = userEvent.setup();
  const { source, create } = setup();
  create.mockRejectedValueOnce(new Error("restricted: guests cannot create"));
  const dialog = await open(user);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "restricted: guests cannot create",
  );
  expect(source.approve).not.toHaveBeenCalled();
});

it("shows the runtime's message when saving fails", async () => {
  const user = userEvent.setup();
  setup({
    overrides: {
      update: vi.fn(async () => {
        throw new Error("Esta propuesta ya fue respondida.");
      }),
    },
  });
  const dialog = await open(user);
  await user.type(within(dialog).getByLabelText("Channel name"), "x");
  await user.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Esta propuesta ya fue respondida.",
  );
});

it("rejects a proposal", async () => {
  const user = userEvent.setup();
  const { source } = setup();
  const dialog = await open(user);
  await user.click(within(dialog).getByRole("button", { name: "Reject" }));
  await waitFor(() =>
    expect(source.reject).toHaveBeenCalledWith(
      expect.objectContaining({ draftId: "d1" }),
    ),
  );
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("cannot accept in a community that is not the connected one", async () => {
  const user = userEvent.setup();
  const { create } = setup({ origin: "https://other.relay.example" });
  const dialog = await open(user);
  expect(within(dialog).getByRole("button", { name: "Accept" })).toBeDisabled();
  expect(within(dialog).getByText(/Switch to this community/)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Reject" })).toBeEnabled();
  expect(create).not.toHaveBeenCalled();
});
