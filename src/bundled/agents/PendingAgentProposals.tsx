import { useEffect, useState, useSyncExternalStore } from "react";
import { defineMessages } from "react-intl";
import { formatDate } from "../../i18n/format";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";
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
const messages = plain(
  defineMessages({
    expires: {
      id: "agentProposals.expires",
      defaultMessage: "Expires {date}",
    },
    createTitle: {
      id: "agentProposals.title.create",
      defaultMessage: "Create {name}",
    },
    createUnnamed: {
      id: "agentProposals.title.createUnnamed",
      defaultMessage: "Create an agent",
    },
    changeTitle: {
      id: "agentProposals.title.change",
      defaultMessage: "Change {name}",
    },
    changeUnnamed: {
      id: "agentProposals.title.changeUnnamed",
      defaultMessage: "Change an agent",
    },
    statusPending: {
      id: "agentProposals.status.pending",
      defaultMessage: "Waiting for you",
    },
    statusAdmin: {
      id: "agentProposals.status.pendingAdmin",
      defaultMessage: "Waiting for an administrator",
    },
    statusApproved: {
      id: "agentProposals.status.approved",
      defaultMessage: "Approved",
    },
    statusRejected: {
      id: "agentProposals.status.rejected",
      defaultMessage: "Rejected",
    },
    statusExpired: {
      id: "agentProposals.status.expired",
      defaultMessage: "Expired",
    },
    sentToAdmins: {
      id: "agentProposals.sentToAdmins",
      defaultMessage:
        "You can't create agents in this community, so the proposal was sent to its administrators. Their answer appears here.",
    },
    pendingLabel: {
      id: "agentProposals.pending.label",
      defaultMessage: "Pending agent proposals",
    },
    pendingCount: {
      id: "agentProposals.pending.count",
      defaultMessage: "{count} pending agent proposals",
    },
    retry: { id: "agentProposals.retry", defaultMessage: "Try again" },
    readFailed: {
      id: "agentProposals.readFailed",
      defaultMessage: "Could not read agent proposals.",
    },
    proposedBy: {
      id: "agentProposals.proposedBy",
      defaultMessage: "Proposed by {name}",
    },
    review: { id: "agentProposals.review", defaultMessage: "Review" },
    requests: {
      id: "agentProposals.requests",
      defaultMessage: "Agent requests",
    },
    finishSetup: {
      id: "agentProposals.finishSetup",
      defaultMessage: "Finish setup",
    },
    proposedThis: {
      id: "agentProposals.review.description",
      defaultMessage:
        "{name} proposed this. Nothing changes until you approve.",
    },
    reject: { id: "agentProposals.reject", defaultMessage: "Reject" },
    approve: { id: "agentProposals.approve", defaultMessage: "Approve" },
    rowName: { id: "agentProposals.row.name", defaultMessage: "Name" },
    rowModel: { id: "agentProposals.row.model", defaultMessage: "Model" },
    rowExpires: {
      id: "agentProposals.row.expires",
      defaultMessage: "Expires",
    },
    instructions: {
      id: "agentProposals.instructions",
      defaultMessage: "Instructions",
    },
  }),
);

const formatWhen = (date: Date | number) =>
  formatDate(date, { dateStyle: "medium", timeStyle: "short" });
const expires = (draft: AgentDraft) =>
  draft.expiresAt === undefined
    ? undefined
    : activeIntl().formatMessage(messages.expires, {
        date: formatWhen(draft.expiresAt),
      });

function title(draft: AgentDraft) {
  const intl = activeIntl();
  if (draft.action === "create")
    return draft.name
      ? intl.formatMessage(messages.createTitle, { name: draft.name })
      : intl.formatMessage(messages.createUnnamed);
  const name = draft.targetName ?? draft.name;
  return name
    ? intl.formatMessage(messages.changeTitle, { name })
    : intl.formatMessage(messages.changeUnnamed);
}

const requestStatus = (status: AgentDraft["status"]) => {
  const intl = activeIntl();
  switch (status) {
    case "pending":
      return intl.formatMessage(messages.statusPending);
    case "pending_admin_approval":
      return intl.formatMessage(messages.statusAdmin);
    case "approved":
      return intl.formatMessage(messages.statusApproved);
    case "rejected":
      return intl.formatMessage(messages.statusRejected);
    case "expired":
      return intl.formatMessage(messages.statusExpired);
  }
};

/** Proposals waiting for the owner, each opened in a review that answers it,
 * and the ones sent to the community's administrators (D97). */
export function PendingAgentProposals({ agents }: { agents: Agents }) {
  const { drafts, status, error, requested = [] } = useAgentDrafts(agents);
  // Kept as opened: an accepted proposal leaves the list while its review
  // still reports how the setup went.
  const intl = activeIntl();
  const [opened, setOpened] = useState<AgentDraft>();
  const [notice, setNotice] = useState("");
  const open = drafts.find((draft) => draft.id === opened?.id) ?? opened;
  if (!drafts.length && !requested.length && status !== "error" && !open)
    return null;
  const close = (outcome?: "sent_to_admins") => {
    setOpened(undefined);
    if (outcome === "sent_to_admins")
      setNotice(intl.formatMessage(messages.sentToAdmins));
  };
  return (
    <>
      {(drafts.length > 0 || status === "error" || !!open) && (
        <section
          aria-label={intl.formatMessage(messages.pendingLabel)}
          className="mb-4 grid gap-2 rounded-lg border border-default p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 flex items-center gap-2 text-body-sm font-medium">
              {intl.formatMessage(messages.pendingLabel)}
              <CountBadge
                count={drafts.length}
                label={intl.formatMessage(messages.pendingCount, {
                  count: drafts.length,
                })}
              />
            </h2>
            {status === "error" && (
              <Button
                variant="subtle"
                onClick={() => void agents.refreshAgentDrafts()}
              >
                {intl.formatMessage(messages.retry)}
              </Button>
            )}
          </div>
          {status === "error" && (
            <p role="alert" className="m-0 text-body-sm text-danger">
              {error ?? intl.formatMessage(messages.readFailed)}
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
                    {intl.formatMessage(messages.proposedBy, {
                      name: draft.requestedByName,
                    })}
                    {expires(draft) ? ` · ${expires(draft)}` : ""}
                  </span>
                </span>
                <Button variant="subtle" onClick={() => setOpened(draft)}>
                  {intl.formatMessage(messages.review)}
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
  const intl = activeIntl();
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
      aria-label={intl.formatMessage(messages.requests)}
      className="mb-4 grid gap-2 rounded-lg border border-default p-3"
    >
      <h2 className="m-0 text-body-sm font-medium">
        {intl.formatMessage(messages.requests)}
      </h2>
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
                {requestStatus(draft.status)}
              </span>
            </span>
            {draft.status === "approved" && agent?.status === "unattested" && (
              <Button
                variant="subtle"
                loading={pending === draft.id}
                disabled={!!pending}
                onClick={() => void finish(draft.id)}
              >
                {intl.formatMessage(messages.finishSetup)}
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
  const intl = activeIntl();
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
    [intl.formatMessage(messages.rowName), draft.name],
    [
      intl.formatMessage(messages.rowModel),
      draft.modelId &&
        `${draft.modelId}${draft.reasoningEffort ? ` (${draft.reasoningEffort})` : ""}`,
    ],
    [
      intl.formatMessage(messages.rowExpires),
      draft.expiresAt === undefined ? undefined : formatWhen(draft.expiresAt),
    ],
  ];
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      title={title(draft)}
      description={intl.formatMessage(messages.proposedThis, {
        name: draft.requestedByName,
      })}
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
            {intl.formatMessage(messages.reject)}
          </Button>
          <Button
            variant="primary"
            loading={pending === "approve"}
            disabled={!!pending}
            onClick={() => void answer("approve")}
          >
            {intl.formatMessage(messages.approve)}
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
            <span className="text-body-sm text-secondary">
              {intl.formatMessage(messages.instructions)}
            </span>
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
