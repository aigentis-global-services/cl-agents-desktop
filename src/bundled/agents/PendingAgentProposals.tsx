import { useEffect, useState, useSyncExternalStore } from "react";
import type {
  AgentDraft,
  RequestedDraft,
} from "../../features/agents/agent-drafts";
import type { Agents } from "../../features/agents/service";
import { Button } from "../../shared/design-system/ui/Button";
import { CountBadge } from "../../shared/design-system/ui/CountBadge";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { AgentDraftForm } from "./AgentDraftForm";

/** How often an open Agents page asks the runtime for new proposals. */
export const DRAFT_REFRESH_MS = 60_000;

/** The owner's pending proposals from agents in the cloud, read from the
 * runtime on mount, on an interval and when the window regains focus. */
export function useAgentDrafts(agents: Agents) {
  const state = useSyncExternalStore(agents.subscribe, agents.agentDrafts);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "hidden")
        void agents.refreshAgentDrafts();
    };
    refresh();
    const timer = setInterval(refresh, DRAFT_REFRESH_MS);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [agents]);
  return state;
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const when = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const expires = (draft: AgentDraft) =>
  draft.expiresAt === undefined
    ? undefined
    : `Expires ${when.format(draft.expiresAt)}`;

function title(draft: AgentDraft) {
  return draft.action === "create"
    ? `Create ${draft.name ?? "an agent"}`
    : `Change ${draft.targetName ?? draft.name ?? "an agent"}`;
}

const REQUEST_STATUS: Record<AgentDraft["status"], string> = {
  pending: "Waiting for you",
  pending_admin_approval: "Waiting for an administrator",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
};

/** Proposals waiting for the owner, each opened in a review that answers it,
 * and the ones sent to the community's administrators (D97). */
export function PendingAgentProposals({ agents }: { agents: Agents }) {
  const { drafts, status, error, requested = [] } = useAgentDrafts(agents);
  // Kept as opened: an accepted proposal leaves the list while its review
  // still reports how the setup went.
  const [opened, setOpened] = useState<AgentDraft>();
  const [notice, setNotice] = useState("");
  const open = drafts.find((draft) => draft.id === opened?.id) ?? opened;
  if (!drafts.length && !requested.length && status !== "error" && !open)
    return null;
  const close = (outcome?: "sent_to_admins") => {
    setOpened(undefined);
    if (outcome === "sent_to_admins")
      setNotice(
        "You can't create agents in this community, so the proposal was sent to its administrators. Their answer appears here.",
      );
  };
  return (
    <>
      {(drafts.length > 0 || status === "error" || !!open) && (
        <section
          aria-label="Pending agent proposals"
          className="mb-4 grid gap-2 rounded-lg border border-default p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 flex items-center gap-2 text-body-sm font-medium">
              Pending agent proposals
              <CountBadge
                count={drafts.length}
                label={`${drafts.length} pending agent proposals`}
              />
            </h2>
            {status === "error" && (
              <Button
                variant="subtle"
                onClick={() => void agents.refreshAgentDrafts()}
              >
                Try again
              </Button>
            )}
          </div>
          {status === "error" && (
            <p role="alert" className="m-0 text-body-sm text-danger">
              {error ?? "Could not read agent proposals."}
            </p>
          )}
          <ul className="m-0 grid list-none gap-2 p-0">
            {drafts.map((draft) => (
              <li
                key={draft.id}
                className="flex items-center justify-between gap-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-body-sm">
                    {title(draft)}
                  </span>
                  <span className="block truncate text-caption text-secondary">
                    Proposed by {draft.requestedByName}
                    {expires(draft) ? ` · ${expires(draft)}` : ""}
                  </span>
                </span>
                <Button variant="subtle" onClick={() => setOpened(draft)}>
                  Review
                </Button>
              </li>
            ))}
          </ul>
          {open &&
            (open.action === "create" ? (
              <AgentDraftForm
                key={open.id}
                agents={agents}
                draft={open}
                settled={!drafts.some((draft) => draft.id === open.id)}
                title={title(open)}
                onClose={close}
              />
            ) : (
              <DraftReview
                key={open.id}
                agents={agents}
                draft={open}
                onClose={close}
              />
            ))}
        </section>
      )}
      {requested.length > 0 && (
        <AgentRequests agents={agents} requested={requested} notice={notice} />
      )}
    </>
  );
}

/** The proposals sent to the community's administrators, and the agents they
 * approved, which are set up here. */
function AgentRequests({
  agents,
  requested,
  notice,
}: {
  agents: Agents;
  requested: readonly RequestedDraft[];
  notice: string;
}) {
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState("");
  const finish = async (id: string) => {
    setPending(id);
    setError("");
    try {
      await agents.finishRequestedDraft(id);
    } catch (reason) {
      setError(message(reason));
    } finally {
      setPending(undefined);
    }
  };
  return (
    <section
      aria-label="Agent requests"
      className="mb-4 grid gap-2 rounded-lg border border-default p-3"
    >
      <h2 className="m-0 text-body-sm font-medium">Agent requests</h2>
      {notice && (
        <p role="status" className="m-0 text-body-sm text-secondary">
          {notice}
        </p>
      )}
      <ul className="m-0 grid list-none gap-2 p-0">
        {requested.map(({ draft, agent }) => (
          <li
            key={draft.id}
            className="flex items-center justify-between gap-3"
          >
            <span className="min-w-0">
              <span className="block truncate text-body-sm">
                {title(draft)}
              </span>
              <span className="block truncate text-caption text-secondary">
                {REQUEST_STATUS[draft.status]}
              </span>
            </span>
            {draft.status === "approved" && agent?.status === "unattested" && (
              <Button
                variant="subtle"
                loading={pending === draft.id}
                disabled={!!pending}
                onClick={() => void finish(draft.id)}
              >
                Finish setup
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="m-0 text-body-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

function DraftReview({
  agents,
  draft,
  onClose,
}: {
  agents: Agents;
  draft: AgentDraft;
  onClose(outcome?: "sent_to_admins"): void;
}) {
  const [pending, setPending] = useState<"approve" | "reject">();
  const [error, setError] = useState("");
  const answer = async (choice: "approve" | "reject") => {
    setPending(choice);
    setError("");
    try {
      if (choice === "approve") {
        const result = await agents.approveAgentDraft(draft.id);
        onClose(result.sentToAdmins ? "sent_to_admins" : undefined);
      } else {
        await agents.rejectAgentDraft(draft.id);
        onClose();
      }
    } catch (reason) {
      setError(message(reason));
      setPending(undefined);
    }
  };
  const rows: readonly (readonly [string, string | undefined])[] = [
    ["Name", draft.name],
    [
      "Model",
      draft.modelId &&
        `${draft.modelId}${draft.reasoningEffort ? ` (${draft.reasoningEffort})` : ""}`,
    ],
    [
      "Expires",
      draft.expiresAt === undefined ? undefined : when.format(draft.expiresAt),
    ],
  ];
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      title={title(draft)}
      description={`${draft.requestedByName} proposed this. Nothing changes until you approve.`}
      height="content"
      chromeSpacing="padded"
      actions={
        <>
          <Button
            variant="subtle"
            loading={pending === "reject"}
            disabled={!!pending}
            onClick={() => void answer("reject")}
          >
            Reject
          </Button>
          <Button
            variant="primary"
            loading={pending === "approve"}
            disabled={!!pending}
            onClick={() => void answer("approve")}
          >
            Approve
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <dl className="m-0 grid gap-2 text-body-sm">
          {rows.map(([label, value]) =>
            value ? (
              <div key={label} className="flex gap-2">
                <dt className="w-20 shrink-0 text-secondary">{label}</dt>
                <dd className="m-0 min-w-0 break-words">{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {draft.instructions && (
          <div className="grid gap-1">
            <span className="text-body-sm text-secondary">Instructions</span>
            <pre className="m-0 max-h-64 overflow-auto whitespace-pre-wrap text-body-sm">
              {draft.instructions}
            </pre>
          </div>
        )}
        {error && (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
