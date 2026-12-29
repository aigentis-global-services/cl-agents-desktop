import { useState } from "react";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { RobotIcon } from "../../../shared/design-system/icons";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { commonText } from "./common-text";
import { dateTime, effortLabel } from "./format";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { AdminAgentDraft, AdminDraftStatus } from "./schema";
import { useLoad } from "./use-load";
import { useUserNames } from "./use-owners";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const requestsText = plain(
  defineMessages({
    statusPending: {
      id: "admin.requests.statusPending",
      defaultMessage: "Waiting for the person",
    },
    statusPendingAdmin: {
      id: "admin.requests.statusPendingAdmin",
      defaultMessage: "Waiting for approval",
    },
    statusApproved: {
      id: "admin.requests.statusApproved",
      defaultMessage: "Approved",
    },
    statusRejected: {
      id: "admin.requests.statusRejected",
      defaultMessage: "Rejected",
    },
    statusExpired: {
      id: "admin.requests.statusExpired",
      defaultMessage: "Expired",
    },
    statusUnknown: {
      id: "admin.requests.statusUnknown",
      defaultMessage: "Unknown",
    },
    title: { id: "admin.requests.title", defaultMessage: "Agent requests" },
    subtitle: {
      id: "admin.requests.subtitle",
      defaultMessage:
        "Agents that people asked for in communities where they can’t create agents themselves. Approving one creates the agent for the person who asked; it counts toward their agent limit.",
    },
    showWaiting: {
      id: "admin.requests.showWaiting",
      defaultMessage: "Show waiting requests",
    },
    showAnswered: {
      id: "admin.requests.showAnswered",
      defaultMessage: "Show answered requests",
    },
    loading: {
      id: "admin.requests.loading",
      defaultMessage: "Loading agent requests",
    },
    loadWhat: {
      id: "admin.requests.loadWhat",
      defaultMessage: "agent requests",
    },
    emptyHistory: {
      id: "admin.requests.emptyHistory",
      defaultMessage: "No requests yet",
    },
    emptyWaiting: {
      id: "admin.requests.emptyWaiting",
      defaultMessage: "No requests waiting",
    },
    emptyDescription: {
      id: "admin.requests.emptyDescription",
      defaultMessage:
        "When someone asks for an agent in a community where only some people may create agents, the request appears here.",
    },
    unnamed: { id: "admin.requests.unnamed", defaultMessage: "Unnamed agent" },
    rowLabel: {
      id: "admin.requests.rowLabel",
      defaultMessage: "{name} for {person}",
    },
    requestedBy: {
      id: "admin.requests.requestedBy",
      defaultMessage: "Requested by {person}",
    },
    requestedByThrough: {
      id: "admin.requests.requestedByThrough",
      defaultMessage: "Requested by {person} through {agent}",
    },
    purpose: { id: "admin.requests.purpose", defaultMessage: "Purpose" },
    model: { id: "admin.requests.model", defaultMessage: "Model" },
    modelEffort: {
      id: "admin.requests.modelEffort",
      defaultMessage: "{model} ({effort})",
    },
    communityDefault: {
      id: "admin.requests.communityDefault",
      defaultMessage: "The community’s default",
    },
    expires: { id: "admin.requests.expires", defaultMessage: "Expires" },
    answered: { id: "admin.requests.answered", defaultMessage: "Answered" },
    answeredBy: {
      id: "admin.requests.answeredBy",
      defaultMessage: "Answered by",
    },
    instructions: {
      id: "admin.requests.instructions",
      defaultMessage: "Instructions",
    },
    approve: { id: "admin.requests.approve", defaultMessage: "Approve" },
    reject: { id: "admin.requests.reject", defaultMessage: "Reject" },
  }),
);

const statusLabel = (status: AdminDraftStatus) =>
  activeIntl().formatMessage(
    {
      pending: requestsText.statusPending,
      pending_admin_approval: requestsText.statusPendingAdmin,
      approved: requestsText.statusApproved,
      rejected: requestsText.statusRejected,
      expired: requestsText.statusExpired,
      unknown: requestsText.statusUnknown,
    }[status],
  );

/**
 * Agent requests (guided agent creation D97): agents that people asked an
 * agent for in a community where they may not create agents themselves. An
 * administrator approves one, which creates the agent for the person who
 * asked, or rejects it. The person sees the answer in their Agents page and
 * finishes the agent's setup there.
 */
export function AgentRequestsView({
  client,
  orgId,
  communities,
  community,
  onAnswered,
}: {
  client: AdminClient;
  orgId: string;
  communities?: readonly AdminCommunity[] | undefined;
  /** One community; otherwise every community the reader administers. */
  community?: AdminCommunity | undefined;
  /** After an approval or a rejection, so a count elsewhere can follow. */
  onAnswered?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  const [history, setHistory] = useState(false);
  const communityId = community?.id;
  const list = useLoad<AdminAgentDraft[]>(
    (signal) => client.listAgentDrafts(orgId, { communityId, history }, signal),
    `${orgId}|${communityId ?? ""}|${history}`,
  );
  const personName = useUserNames(client, orgId, (subject) =>
    intl.formatMessage(commonText.unknownPerson, { subject }),
  );
  const communityName = (id: string | null) =>
    communities?.find((c) => c.id === id)?.name;
  const answered = () => {
    list.reload();
    onAnswered?.();
  };
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(requestsText.title)}
        subtitle={intl.formatMessage(requestsText.subtitle)}
      />
      <div>
        <Button variant="subtle" onClick={() => setHistory(!history)}>
          {history
            ? intl.formatMessage(requestsText.showWaiting)
            : intl.formatMessage(requestsText.showAnswered)}
        </Button>
      </div>
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(requestsText.loading)}>
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(requestsText.loadWhat)}
        />
      ) : list.state.value.length === 0 ? (
        <EmptyState
          icon={<RobotIcon size={24} aria-hidden="true" />}
          title={
            history
              ? intl.formatMessage(requestsText.emptyHistory)
              : intl.formatMessage(requestsText.emptyWaiting)
          }
          description={intl.formatMessage(requestsText.emptyDescription)}
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.state.value.map((draft) => (
            <RequestRow
              key={draft.draftId}
              client={client}
              orgId={orgId}
              draft={draft}
              person={
                draft.requestedBySubject
                  ? personName(draft.requestedBySubject)
                  : intl.formatMessage(commonText.unknownPersonShort)
              }
              community={communityName(draft.communityId)}
              personName={personName}
              onAnswered={answered}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestRow({
  client,
  orgId,
  draft,
  person,
  community,
  personName,
  onAnswered,
}: {
  client: AdminClient;
  orgId: string;
  draft: AdminAgentDraft;
  person: string;
  community: string | undefined;
  personName(subject: string): string;
  onAnswered(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  const [choice, setChoice] = useState<"approve" | "reject">();
  const waiting = draft.status === "pending_admin_approval";
  const answer = (next: "approve" | "reject") => {
    setChoice(next);
    void run(async (signal) => {
      if (next === "approve")
        await client.approveAgentDraft(orgId, draft.draftId, signal);
      else await client.rejectAgentDraft(orgId, draft.draftId, signal);
      onAnswered();
    });
  };
  const name = draft.name ?? intl.formatMessage(requestsText.unnamed);
  const answeredBy = draft.approvedBySubject ?? draft.rejectedBySubject;
  return (
    <li
      aria-label={intl.formatMessage(requestsText.rowLabel, { name, person })}
      className="grid gap-3 rounded-lg border border-default p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 break-words text-label-sm">{name}</p>
          <p className="m-0 break-words text-caption text-subtle">
            {draft.requestedByAgentName
              ? intl.formatMessage(requestsText.requestedByThrough, {
                  person,
                  agent: draft.requestedByAgentName,
                })
              : intl.formatMessage(requestsText.requestedBy, { person })}
          </p>
        </div>
        <Badge>{statusLabel(draft.status)}</Badge>
      </div>
      <Facts
        items={[
          ...(community
            ? [
                {
                  label: intl.formatMessage(commonText.community),
                  value: community,
                },
              ]
            : []),
          ...(draft.purpose
            ? [
                {
                  label: intl.formatMessage(requestsText.purpose),
                  value: draft.purpose,
                },
              ]
            : []),
          {
            label: intl.formatMessage(requestsText.model),
            value: draft.modelId
              ? draft.reasoningEffort
                ? intl.formatMessage(requestsText.modelEffort, {
                    model: draft.modelId,
                    effort: effortLabel(draft.reasoningEffort),
                  })
                : draft.modelId
              : intl.formatMessage(requestsText.communityDefault),
          },
          {
            label: waiting
              ? intl.formatMessage(requestsText.expires)
              : intl.formatMessage(requestsText.answered),
            value: dateTime(waiting ? draft.expiresAt : draft.resolvedAt),
          },
          ...(answeredBy
            ? [
                {
                  label: intl.formatMessage(requestsText.answeredBy),
                  value: personName(answeredBy),
                },
              ]
            : []),
        ]}
      />
      {draft.instructions && (
        <details>
          <summary className="cursor-pointer text-body-sm">
            {intl.formatMessage(requestsText.instructions)}
          </summary>
          <pre className="m-0 mt-1 max-h-64 overflow-auto whitespace-pre-wrap text-body-sm">
            {draft.instructions}
          </pre>
        </details>
      )}
      {waiting && (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            loading={pending && choice === "approve"}
            disabled={pending}
            onClick={() => answer("approve")}
          >
            {intl.formatMessage(requestsText.approve)}
          </Button>
          <Button
            variant="subtle"
            loading={pending && choice === "reject"}
            disabled={pending}
            onClick={() => answer("reject")}
          >
            {intl.formatMessage(requestsText.reject)}
          </Button>
        </div>
      )}
      {error !== undefined && <ErrorLine error={error} />}
    </li>
  );
}
