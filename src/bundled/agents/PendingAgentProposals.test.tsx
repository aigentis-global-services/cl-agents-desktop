// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type {
  AgentDraft,
  AgentDraftsState,
} from "../../features/agents/agent-drafts";
import type { Agents } from "../../features/agents/service";
import { PendingAgentProposals } from "./PendingAgentProposals";

afterEach(cleanup);

const draft = (patch: Partial<AgentDraft> = {}): AgentDraft => ({
  id: "d1",
  action: "create",
  status: "pending",
  community: "wss://relay.example",
  requestId: "r1",
  requestedByName: "Jarvis",
  requestedById: "a1",
  targetId: undefined,
  targetName: undefined,
  name: "Research helper",
  instructions: "Read papers.",
  modelId: "model-1",
  reasoningEffort: "high",
  createdAt: undefined,
  expiresAt: Date.parse("2026-12-31T10:00:00Z"),
  ...patch,
});

function setup(
  initial: AgentDraftsState,
  overrides: Partial<
    Record<"approve" | "reject", (id: string) => Promise<unknown>>
  > = {},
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
    approveAgentDraft: vi.fn(
      overrides.approve ?? (async (id: string) => remove(id)),
    ),
    rejectAgentDraft: vi.fn(
      overrides.reject ?? (async (id: string) => remove(id)),
    ),
    finishRequestedDraft: vi.fn(async () => {}),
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

it("reviews the proposal's details and approves it", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  await user.click(screen.getByRole("button", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Read papers.")).toBeVisible();
  expect(within(dialog).getByText("model-1 (high)")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Approve" }));
  expect(agents.approveAgentDraft).toHaveBeenCalledWith("d1");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("rejects a proposal", async () => {
  const user = userEvent.setup();
  const agents = setup({ status: "ready", drafts: [draft()] });
  await user.click(screen.getByRole("button", { name: "Review" }));
  await user.click(await screen.findByRole("button", { name: "Reject" }));
  expect(agents.rejectAgentDraft).toHaveBeenCalledWith("d1");
});

it("keeps the review open and says why an approval failed", async () => {
  const user = userEvent.setup();
  setup(
    { status: "ready", drafts: [draft()] },
    {
      approve: async () => {
        throw new Error("Another agent already has this name.");
      },
    },
  );
  await user.click(screen.getByRole("button", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Approve" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "Another agent already has this name.",
  );
  expect(within(dialog).getByRole("button", { name: "Approve" })).toBeEnabled();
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
        return "sent_to_admins";
      },
    },
  );
  move = agents.update;
  await user.click(screen.getByRole("button", { name: "Review" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Approve" }));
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
