// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type {
  AgentDraft,
  AgentDraftsState,
  DraftApproval,
  DraftChannel,
  RemoteAgentModelCatalog,
} from "../../features/agents/agent-drafts";
import type { Agents } from "../../features/agents/service";
import { PendingAgentProposals } from "./PendingAgentProposals";

afterEach(cleanup);

const draft = (patch: Partial<AgentDraft> = {}): AgentDraft => ({
  id: "d1",
  action: "create",
  status: "pending",
  community: "wss://acme.example",
  requestId: "r1",
  requestedByName: "Jarvis",
  requestedById: "a1",
  targetId: undefined,
  targetName: undefined,
  name: "Research helper",
  purpose: undefined,
  instructions: "Read papers.",
  modelId: "m1",
  reasoningEffort: "low",
  channelIds: [],
  resolver: "requester",
  requestedByPubkey: undefined,
  createdAt: undefined,
  expiresAt: Date.parse("2026-12-31T10:00:00Z"),
  ...patch,
});

const catalog: RemoteAgentModelCatalog = {
  models: [
    {
      id: "m1",
      displayName: "Haiku",
      supportedReasoningEfforts: ["low", "medium"],
      description: "Fast and cheap.",
      available: true,
    },
    { id: "m2", displayName: "Opus", supportedReasoningEfforts: ["high"] },
  ],
  recommendation: {
    modelId: "m1",
    reasoningEffort: "medium",
    explanation: "Haiku: fast and economical.",
  },
};

function setup(
  initial: AgentDraftsState,
  overrides: Partial<{
    approve: () => Promise<DraftApproval | undefined>;
    reject: () => Promise<void>;
    catalog: RemoteAgentModelCatalog;
    channels: readonly DraftChannel[];
  }> = {},
) {
  let state = initial;
  const listeners = new Set<() => void>();
  const remove = (id: string) => {
    state = { ...state, drafts: state.drafts.filter((item) => item.id !== id) };
    for (const listener of listeners) listener();
  };
  const agents = {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    agentDrafts: () => state,
    refreshAgentDrafts: vi.fn(async () => {}),
    approveAgentDraft: vi.fn(async (id: string) => {
      const result = await overrides.approve?.();
      remove(id);
      return result ?? { channelFailures: [] };
    }),
    rejectAgentDraft: vi.fn(
      overrides.reject ?? (async (id: string) => remove(id)),
    ),
    finishRequestedDraft: vi.fn(async () => {}),
    saveAgentDraft: vi.fn(async () => {}),
    agentDraftCatalog: vi.fn(async () => overrides.catalog ?? catalog),
    agentDraftChannels: vi.fn(() => overrides.channels ?? []),
  } as unknown as Agents;
  render(<PendingAgentProposals agents={agents} />);
  const update = (next: AgentDraftsState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  return Object.assign(agents, { update });
}

it("shows nothing when no agent has proposed anything", () => {
  setup({ status: "ready", drafts: [] });
  expect(
    screen.queryByRole("region", { name: "Pending agent proposals" }),
  ).toBeNull();
});

it("lists proposals with a count, and reads them from the runtime on open", () => {
  const agents = setup({
    status: "ready",
    drafts: [draft(), draft({ id: "d2", name: "Writer" })],
  });
  const region = screen.getByRole("region", {
    name: "Pending agent proposals",
  });
  expect(
    within(region).getByRole("img", { name: "2 pending agent proposals" }),
  ).toBeVisible();
  expect(within(region).getByText("Create Research helper")).toBeVisible();
  expect(within(region).getAllByText(/Proposed by Jarvis/)).toHaveLength(2);
  expect(agents.refreshAgentDrafts).toHaveBeenCalled();
});

const open = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole("button", { name: "Review" }));
  return screen.findByRole("dialog");
};

it("reviews a change to an existing agent read-only and approves it", async () => {
  const user = userEvent.setup();
  const agents = setup({
    status: "ready",
    drafts: [draft({ action: "update", targetName: "Sky", resolver: "owner" })],
  });
  const dialog = await open(user);
  expect(within(dialog).getByText("Read papers.")).toBeVisible();
  expect(within(dialog).getByText("m1 (low)")).toBeVisible();
  expect(within(dialog).queryByRole("textbox")).toBeNull();
  await user.click(within(dialog).getByRole("button", { name: "Approve" }));
  expect(agents.approveAgentDraft).toHaveBeenCalledWith("d1");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("keeps the review of a change open and says why an approval failed", async () => {
  const user = userEvent.setup();
  const agents = setup(
    { status: "ready", drafts: [draft({ action: "update" })] },
    {},
  );
  vi.mocked(agents.approveAgentDraft).mockRejectedValueOnce(
    new Error("Another agent already has this name."),
  );
  const dialog = await open(user);
  await user.click(within(dialog).getByRole("button", { name: "Approve" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Another agent already has this name.",
  );
  expect(within(dialog).getByRole("button", { name: "Approve" })).toBeEnabled();
});

it("opens a creation as a form filled from the proposal", async () => {
  const user = userEvent.setup();
  setup(
    {
      status: "ready",
      drafts: [
        draft({
          purpose: "Find sources",
          channelIds: ["c1"],
          requestedByName: "Jarvis",
        }),
      ],
    },
    { channels: [{ id: "c1", name: "general", canAdd: true }] },
  );
  const dialog = await open(user);
  expect(within(dialog).getByRole("textbox", { name: /^Name/ })).toHaveValue(
    "Research helper",
  );
  expect(within(dialog).getByRole("textbox", { name: /^Purpose/ })).toHaveValue(
    "Find sources",
  );
  expect(
    within(dialog).getByRole("textbox", { name: /^Instructions/ }),
  ).toHaveValue("Read papers.");
  expect(
    within(dialog).getByRole("checkbox", { name: "#general" }),
  ).toBeChecked();
  expect(within(dialog).getByText("acme.example")).toBeVisible();
  expect(
    within(dialog).getByText(/Jarvis is creating this agent for you/),
  ).toBeVisible();
  expect(
    await within(dialog).findByText(/Haiku: fast and economical/),
  ).toBeVisible();
});

it("saves only what the person edited", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  const save = within(dialog).getByRole("button", { name: "Save" });
  expect(save).toBeDisabled();
  await user.type(within(dialog).getByRole("textbox", { name: /^Name/ }), " 2");
  await user.click(save);
  expect(agents.saveAgentDraft).toHaveBeenCalledWith("d1", {
    name: "Research helper 2",
  });
  expect(await within(dialog).findByText(/Saved/)).toBeVisible();
});

it("preselects the recommended model and accepts with the edits", async () => {
  const user = userEvent.setup();
  const agents = setup({
    status: "ready",
    drafts: [draft({ modelId: undefined, reasoningEffort: undefined })],
  });
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  expect(agents.approveAgentDraft).toHaveBeenCalledWith("d1", {
    model: { modelId: "m1", reasoningEffort: "medium" },
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("accepts an unedited proposal without changes", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  expect(agents.approveAgentDraft).toHaveBeenCalledWith("d1", undefined);
});

it("reports the channels the agent could not be added to", async () => {
  const user = userEvent.setup();
  setup(
    { status: "ready", drafts: [draft({ channelIds: ["c1", "c2"] })] },
    {
      channels: [
        { id: "c1", name: "general", canAdd: true },
        { id: "c2", name: "ops", canAdd: false },
      ],
      approve: async () => ({
        channelFailures: ["#ops: you can't add members to this channel."],
      }),
    },
  );
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "#ops: you can't add members to this channel.",
  );
  expect(within(dialog).queryByRole("button", { name: "Accept" })).toBeNull();
  // The footer's Close; the dialog's icon button is also named Close.
  await user.click(within(dialog).getByText("Close"));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("blocks Save and Accept on values the runtime would refuse", async () => {
  const user = userEvent.setup();
  setup({ status: "ready", drafts: [draft()] });
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  await user.clear(within(dialog).getByRole("textbox", { name: /^Name/ }));
  await user.type(
    within(dialog).getByRole("textbox", { name: /^Name/ }),
    "no/slashes",
  );
  await user.clear(
    within(dialog).getByRole("textbox", { name: /^Instructions/ }),
  );
  expect(within(dialog).getByRole("button", { name: "Accept" })).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
  expect(within(dialog).getByText(/Use 1–64 letters/)).toBeVisible();
  expect(within(dialog).getByText(/Write the instructions/)).toBeVisible();
  expect(within(dialog).getByRole("button", { name: "Reject" })).toBeEnabled();
});

it("disables Accept and says why when the catalog has no model to recommend", async () => {
  const user = userEvent.setup();
  setup(
    {
      status: "ready",
      drafts: [draft({ modelId: undefined, reasoningEffort: undefined })],
    },
    {
      catalog: {
        models: [
          {
            id: "m1",
            displayName: "Haiku",
            supportedReasoningEfforts: ["low"],
            available: false,
          },
        ],
        recommendationUnavailable: "budget_reached",
      },
    },
  );
  const dialog = await open(user);
  expect(
    (await within(dialog).findAllByText(/monthly budget/)).length,
  ).toBeGreaterThan(0);
  expect(within(dialog).getByRole("button", { name: "Accept" })).toBeDisabled();
});

it("tells the person when they may not create agents in the community", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  vi.mocked(agents.approveAgentDraft).mockRejectedValueOnce(
    new Error(
      "You can't create agents in this community; ask a community admin.",
    ),
  );
  const dialog = await open(user);
  await within(dialog).findByText(/Recommended/);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "ask a community admin",
  );
  expect(within(dialog).getByRole("button", { name: "Accept" })).toBeEnabled();
});

it("rejects a proposal", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  const dialog = await open(user);
  await user.click(within(dialog).getByRole("button", { name: "Reject" }));
  expect(agents.rejectAgentDraft).toHaveBeenCalledWith("d1");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("says so when the proposals could not be read, and offers a retry", async () => {
  const user = userEvent.setup();
  const agents = setup({
    status: "error",
    drafts: [],
    error: "Could not reach Builderlab. Try again.",
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Could not reach");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(agents.refreshAgentDrafts).toHaveBeenCalledTimes(2);
});

it("says a proposal went to the community's administrators, and shows their answer", async () => {
  const user = userEvent.setup();
  const proposal = draft();
  let move: (next: AgentDraftsState) => void = () => {};
  const agents = setup(
    { status: "ready", drafts: [proposal] },
    {
      approve: async () => {
        move({
          status: "ready",
          drafts: [],
          requested: [
            {
              draft: { ...proposal, status: "pending_admin_approval" },
              agent: undefined,
            },
          ],
        });
        return { channelFailures: [], sentToAdmins: true };
      },
    },
  );
  move = agents.update;
  await user.click(screen.getByRole("button", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  await within(dialog).findByText(/Recommended/);
  await user.click(within(dialog).getByRole("button", { name: "Accept" }));
  const requests = await screen.findByRole("region", {
    name: "Agent requests",
  });
  expect(within(requests).getByRole("status")).toHaveTextContent(
    "sent to its administrators",
  );
  expect(
    within(requests).getByText("Waiting for an administrator"),
  ).toBeVisible();
  expect(
    within(requests).queryByRole("button", { name: "Finish setup" }),
  ).toBeNull();
});

it("sets up an agent an administrator approved", async () => {
  const user = userEvent.setup();
  const agents = setup({
    status: "ready",
    drafts: [],
    requested: [
      {
        draft: draft({ status: "approved" }),
        agent: {
          id: "agent-2",
          name: "Research helper",
          pubkey: "ab".repeat(32),
          status: "unattested",
        },
      },
      { draft: draft({ id: "d2", status: "rejected" }), agent: undefined },
    ],
  });
  const requests = screen.getByRole("region", { name: "Agent requests" });
  expect(within(requests).getByText("Rejected")).toBeVisible();
  await user.click(
    within(requests).getByRole("button", { name: "Finish setup" }),
  );
  expect(agents.finishRequestedDraft).toHaveBeenCalledWith("d1");
  expect(
    screen.queryByRole("region", { name: "Pending agent proposals" }),
  ).toBeNull();
});
