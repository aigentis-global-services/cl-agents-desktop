import { useState } from "react";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { RobotIcon } from "../../../shared/design-system/icons";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { dateTime, effortLabel } from "./format";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { AdminAgentDraft, AdminDraftStatus } from "./schema";
import { useLoad } from "./use-load";
import { useUserNames } from "./use-owners";
import { useSubmit } from "./use-submit";

const STATUS_LABELS: Record<AdminDraftStatus, string> = {
  pending: "Waiting for the person",
  pending_admin_approval: "Waiting for approval",
  approved: "Approved",
  rejected: "Rejected",
  expired: "Expired",
  unknown: "Unknown",
};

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
  const [history, setHistory] = useState(false);
  const communityId = community?.id;
  const list = useLoad<AdminAgentDraft[]>(
    (signal) => client.listAgentDrafts(orgId, { communityId, history }, signal),
    `${orgId}|${communityId ?? ""}|${history}`,
  );
  const personName = useUserNames(
    client,
    orgId,
    (subject) => `Unknown person (${subject})`,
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
        title="Agent requests"
        subtitle="Agents that people asked for in communities where they can’t create agents themselves. Approving one creates the agent for the person who asked; it counts toward their agent limit."
      />
      <div>
        <Button variant="subtle" onClick={() => setHistory(!history)}>
          {history ? "Show waiting requests" : "Show answered requests"}
        </Button>
      </div>
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading agent requests">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="agent requests"
        />
      ) : list.state.value.length === 0 ? (
        <EmptyState
          icon={<RobotIcon size={24} aria-hidden="true" />}
          title={history ? "No requests yet" : "No requests waiting"}
          description="When someone asks for an agent in a community where only some people may create agents, the request appears here."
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
                  : "Unknown person"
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
  const name = draft.name ?? "Unnamed agent";
  const answeredBy = draft.approvedBySubject ?? draft.rejectedBySubject;
  return (
    <li
      aria-label={`${name} for ${person}`}
      className="grid gap-3 rounded-lg border border-default p-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="m-0 break-words text-label-sm">{name}</p>
          <p className="m-0 break-words text-caption text-subtle">
            Requested by {person}
            {draft.requestedByAgentName
              ? ` through ${draft.requestedByAgentName}`
              : ""}
          </p>
        </div>
        <Badge>{STATUS_LABELS[draft.status]}</Badge>
      </div>
      <Facts
        items={[
          ...(community ? [{ label: "Community", value: community }] : []),
          ...(draft.purpose
            ? [{ label: "Purpose", value: draft.purpose }]
            : []),
          {
            label: "Model",
            value: draft.modelId
              ? `${draft.modelId}${draft.reasoningEffort ? ` (${effortLabel(draft.reasoningEffort)})` : ""}`
              : "The community’s default",
          },
          {
            label: waiting ? "Expires" : "Answered",
            value: dateTime(waiting ? draft.expiresAt : draft.resolvedAt),
          },
          ...(answeredBy
            ? [{ label: "Answered by", value: personName(answeredBy) }]
            : []),
        ]}
      />
      {draft.instructions && (
        <details>
          <summary className="cursor-pointer text-body-sm">
            Instructions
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
            Approve
          </Button>
          <Button
            variant="subtle"
            loading={pending && choice === "reject"}
            disabled={pending}
            onClick={() => answer("reject")}
          >
            Reject
          </Button>
        </div>
      )}
      {error !== undefined && <ErrorLine error={error} />}
    </li>
  );
}
