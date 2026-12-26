import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { Select } from "../../../shared/design-system/ui/Select";
import { Tabs } from "../../../shared/design-system/ui/Tabs";
import { RobotIcon } from "../../../shared/design-system/icons";
import { AdminApiError, type AdminClient } from "./client";
import {
  accessText,
  agentStatusLabel,
  effortLabel,
  harnessLabel,
  modelStatusText,
  runtimeStateLabel,
  suspendedReasonText,
} from "./format";
import type { AdminCommunity } from "./communities";
import { DuplicateAgent } from "./DuplicateAgent";
import { LocalAgentsView } from "./LocalAgentsView";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { Agent } from "./schema";
import { usePagedList } from "./use-load";
import { useAllWorkspaces, useOwnerNames } from "./use-owners";
import { useSubmit } from "./use-submit";

type Action = "suspend" | "resume" | "delete";
type Dialogs = { action: Action; agent: Agent };

const ALL = "all";
const STATUS_FILTERS = [
  { value: ALL, label: "Any status" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "unattested", label: "Not verified yet" },
  { value: "moving", label: "Moving" },
] as const;
type StatusFilter = Exclude<(typeof STATUS_FILTERS)[number]["value"], "all">;

const isStatus = (value: string): value is StatusFilter =>
  STATUS_FILTERS.some((item) => item.value === value && value !== ALL);

/** What a refusal means for the action that was attempted, in plain words. */
function refusal(action: Action, error: unknown): string | undefined {
  if (!(error instanceof AdminApiError)) return undefined;
  switch (error.code) {
    case "owner_inactive":
      return "The owner of this agent has left the organization or can no longer use remote agents, so it can’t be resumed. Delete it if it is no longer needed.";
    case "organization_suspended":
      return "This organization is suspended, so its agents can’t be resumed until it is reactivated.";
    case "quota_exceeded":
      return "Resuming this agent would go over the limit on agents for its community or the organization. Delete or suspend another agent, or ask a Colmenis operator to raise the limit.";
    case "directory_unavailable":
      return action === "resume"
        ? "Colmenis couldn’t check whether the owner is still a member of the organization. Try again in a moment."
        : undefined;
    case "protected_target":
      return "This agent is managed by Colmenis and can’t be deleted or copied.";
    case "invalid_state":
      return action === "resume"
        ? "This agent can’t be resumed right now. It isn’t suspended, or its owner already has another agent waiting to be verified. Close this to see its current state."
        : "That isn’t possible while the agent is in its current state. Close this to see its current state.";
    default:
      return undefined;
  }
}

/** Why a platform-managed agent is limited, in plain words. */
function platformNoticeText(
  notice: Agent["platformNotice"],
  modelId: string | null,
): string | undefined {
  switch (notice) {
    case "model_fallback":
      return `Its usual model isn’t available, so it is using ${modelId ?? "another model"}.`;
    case "no_model":
      return "No model is available for it, so it only answers with a message asking people to contact an administrator.";
    case "budget_reached":
      return "The monthly budget is reached, so it only answers with a message asking people to contact an administrator.";
    default:
      return undefined;
  }
}

type Kind = "hosted" | "local";

/** Every agent of the organization: those hosted on the server and those the
 * members run on their own computers. */
export function AgentsView({
  client,
  orgId,
  communities,
  community,
  restricted = false,
}: {
  client: AdminClient;
  orgId: string;
  /** The organization's communities, where Builderlab names them. */
  communities?: readonly AdminCommunity[] | undefined;
  /** Show only this community's agents. */
  community?: AdminCommunity | undefined;
  /** The reader administers only some communities: no agents on computers,
   * and no organization-wide reads for names. */
  restricted?: boolean;
}) {
  const [kind, setKind] = useState<Kind>("hosted");
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Agents"
        subtitle={
          restricted
            ? "Agents hosted by Colmenis in the communities you administer."
            : "Agents hosted by Colmenis for your organization, and agents your members run on their own computers."
        }
      />
      {!restricted && (
        <Tabs<Kind>
          variant="segmented"
          label="Kind of agent"
          value={kind}
          onValueChange={setKind}
          items={[
            { value: "hosted", label: "Hosted" },
            { value: "local", label: "On computers" },
          ]}
        />
      )}
      {kind === "hosted" || restricted ? (
        <HostedAgents
          client={client}
          orgId={orgId}
          communities={communities}
          community={community}
          restricted={restricted}
        />
      ) : (
        <LocalAgentsView client={client} orgId={orgId} />
      )}
    </div>
  );
}

/** The agents that run on the server, with who can instruct them and what an administrator may do. */
function HostedAgents({
  client,
  orgId,
  communities,
  community,
  restricted,
}: {
  client: AdminClient;
  orgId: string;
  communities?: readonly AdminCommunity[] | undefined;
  community?: AdminCommunity | undefined;
  restricted: boolean;
}) {
  const [workspaceId, setWorkspaceId] = useState(ALL);
  const [status, setStatus] = useState<StatusFilter | typeof ALL>(ALL);
  const list = usePagedList(
    (cursor, signal) =>
      client.listAgents(
        orgId,
        {
          cursor,
          workspaceId: workspaceId === ALL ? undefined : workspaceId,
          communityId: community?.id,
          status: status === ALL ? undefined : status,
        },
        signal,
      ),
    `${orgId}|${workspaceId}|${community?.id ?? ""}|${status}`,
  );
  // Names for the rows and the workspace filter; a community administrator
  // may read neither the workspaces nor the members.
  const workspaces = useAllWorkspaces(client, orgId, !restricted);
  const ownerName = useOwnerNames(
    client,
    orgId,
    restricted ? [] : list.items.map((agent) => agent.workspaceId),
  );
  const [dialog, setDialog] = useState<Dialogs>();
  const [copying, setCopying] = useState<Agent>();
  const known = workspaces.state.kind === "ready" ? workspaces.state.value : [];
  const workspaceName = (id: string) =>
    known.find((w) => w.workspaceId === id)?.name ?? "Unknown community";
  const filtered = workspaceId !== ALL || status !== ALL || !!community;
  const agents = list.items;

  return (
    <div className="grid gap-4">
      <p className="m-0 text-body-sm text-subtle">
        These agents run on the server. You can stop, resume or delete them;
        only an agent’s owner changes who may instruct it.
      </p>
      {(workspaces.state.kind === "ready" || restricted) &&
        list.state.kind !== "failed" && (
          <div className="flex flex-wrap gap-3">
            {!communities && (
              <Select
                variant="field"
                label="Community"
                value={workspaceId}
                onValueChange={setWorkspaceId}
                groups={[
                  {
                    label: "",
                    options: [
                      { value: ALL, label: "All communities" },
                      ...known.map((w) => ({
                        value: w.workspaceId,
                        label: w.name,
                      })),
                    ],
                  },
                ]}
              />
            )}
            <Select
              variant="field"
              label="Status"
              value={status}
              onValueChange={(value) =>
                setStatus(isStatus(value) ? value : ALL)
              }
              groups={[{ label: "", options: STATUS_FILTERS }]}
            />
          </div>
        )}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading agents">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="agents"
        />
      ) : agents.length === 0 ? (
        <EmptyState
          icon={<RobotIcon size={24} aria-hidden="true" />}
          title={filtered ? "No agents match" : "No agents yet"}
          description={
            filtered
              ? "No agent matches these filters."
              : "Agents appear here when people in your organization create them on the server."
          }
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {agents.map((agent) => (
            <AgentRow
              key={agent.agentId}
              agent={agent}
              owner={
                agent.managedBy === "platform"
                  ? "Colmenis (managed by the platform)"
                  : ownerName(agent.ownerSubject)
              }
              restricted={restricted}
              workspace={workspaceName(agent.workspaceId)}
              community={
                communities && agent.communityId
                  ? (communities.find((c) => c.id === agent.communityId)
                      ?.name ?? "Another community")
                  : undefined
              }
              onAct={(action) => setDialog({ action, agent })}
              onDuplicate={
                communities &&
                agent.communityId &&
                agent.status !== "moving" &&
                communities.some((c) => c.id !== agent.communityId)
                  ? () => setCopying(agent)
                  : undefined
              }
            />
          ))}
        </ul>
      )}
      {list.hasMore && (
        <div>
          <Button
            loading={list.loadingMore}
            onClick={() => void list.loadMore()}
          >
            Show more
          </Button>
        </div>
      )}
      {list.moreError !== undefined && <ErrorLine error={list.moreError} />}
      {copying && communities && (
        <DuplicateAgent
          client={client}
          orgId={orgId}
          agent={copying}
          communities={communities}
          onClose={() => setCopying(undefined)}
          onDone={() => {
            setCopying(undefined);
            list.reload();
          }}
        />
      )}
      {dialog && (
        <ConfirmAction
          client={client}
          orgId={orgId}
          action={dialog.action}
          agent={dialog.agent}
          onClose={(refused) => {
            setDialog(undefined);
            // A refusal can mean the agent changed: read it again.
            if (refused) list.reload();
          }}
          onDone={() => {
            setDialog(undefined);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function AgentRow({
  agent,
  owner,
  workspace,
  community,
  restricted,
  onAct,
  onDuplicate,
}: {
  agent: Agent;
  /** The reader administers only some communities. */
  restricted: boolean;
  owner: string;
  workspace: string;
  /** The agent's community, where communities are named. */
  community?: string | undefined;
  onAct(action: Action): void;
  /** Absent where the agent cannot be copied to another community. */
  onDuplicate?: (() => void) | undefined;
}) {
  const access = accessText(agent.access);
  const suspended = agent.status === "suspended";
  const moving = agent.status === "moving";
  const model = agent.modelId
    ? agent.reasoningEffort
      ? `${agent.modelId} · ${effortLabel(agent.reasoningEffort)} effort`
      : agent.modelId
    : "No model chosen yet";
  const modelNote = modelStatusText(agent.modelStatus);
  const platform = agent.managedBy === "platform";
  const notice = platform
    ? platformNoticeText(agent.platformNotice, agent.modelId)
    : undefined;
  // Only organization owners and administrators pause a platform agent.
  const mayPause = !platform || !restricted;
  return (
    <li className="grid gap-3 rounded-lg border border-default p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 break-words text-label-sm">{agent.name}</p>
          <p className="m-0 mt-1 flex flex-wrap gap-2">
            <Badge tone={agent.status === "active" ? "success" : "neutral"}>
              {agentStatusLabel(agent.status)}
            </Badge>
            <Badge>{runtimeStateLabel(agent.runtimeState)}</Badge>
            {platform && <Badge>Platform</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mayPause &&
            (suspended ? (
              <Button
                size="sm"
                aria-label={`Resume ${agent.name}`}
                onClick={() => onAct("resume")}
              >
                Resume
              </Button>
            ) : (
              <Button
                size="sm"
                aria-label={`Suspend ${agent.name}`}
                disabled={moving}
                onClick={() => onAct("suspend")}
              >
                {platform ? "Pause" : "Suspend"}
              </Button>
            ))}
          {onDuplicate && !platform && (
            <Button
              size="sm"
              aria-label={`Copy ${agent.name} to another community`}
              onClick={onDuplicate}
            >
              Copy to…
            </Button>
          )}
          {!platform && (
            <Button
              size="sm"
              variant="destructive"
              aria-label={`Delete ${agent.name}`}
              onClick={() => onAct("delete")}
            >
              Delete
            </Button>
          )}
        </div>
      </div>
      <Facts
        items={[
          { label: "Owner", value: owner },
          community
            ? { label: "Community", value: community }
            : { label: "Community", value: workspace },
          { label: "Harness", value: harnessLabel(agent.harness) },
          { label: "Model", value: model },
          {
            label: "Can instruct it",
            value: (
              <>
                {access.summary}
                {access.note && (
                  <span className="block text-caption text-subtle">
                    {access.note}
                  </span>
                )}
              </>
            ),
          },
        ]}
      />
      {suspended && (
        <p className="m-0 text-body-sm">
          {suspendedReasonText(agent.suspendedReason)}
        </p>
      )}
      {modelNote && <p className="m-0 text-body-sm">{modelNote}</p>}
      {notice && <p className="m-0 text-body-sm">{notice}</p>}
    </li>
  );
}

const COPY: Record<
  Action,
  { title: (name: string) => string; effect: string; confirm: string }
> = {
  suspend: {
    title: (name) => `Suspend ${name}?`,
    effect:
      "It stops running now, which interrupts what it is doing, and nobody can use it until you resume it. Suspending keeps its identity, key and access, so resuming brings it back as it was.",
    confirm: "Suspend agent",
  },
  resume: {
    title: (name) => `Resume ${name}?`,
    effect:
      "It starts running again with the same identity and access; an agent that was never verified goes back to “Not verified yet”. It can’t resume while its owner is inactive or the organization is suspended, or if that would go over a limit on agents.",
    confirm: "Resume agent",
  },
  delete: {
    title: (name) => `Delete ${name}?`,
    effect:
      "This is permanent. The agent is stopped and removed, its model key is deleted and everyone’s access to it is revoked. It can’t be restored, and its owner would have to create a new agent. Its usage this month stays in Usage, marked as deleted. To keep it for later, suspend it instead.",
    confirm: "Delete agent",
  },
};

function ConfirmAction({
  client,
  orgId,
  action,
  agent,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  action: Action;
  agent: Agent;
  onClose(refused: boolean): void;
  onDone(): void;
}) {
  const { pending, error, run } = useSubmit();
  const close = () => onClose(error !== undefined);
  const copy = COPY[action];
  return (
    <AlertDialog
      title={copy.title(agent.name)}
      description={copy.effect}
      pending={pending}
      onClose={close}
      actions={
        <>
          <Button disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button
            variant={action === "delete" ? "destructive" : "prominent"}
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                if (action === "suspend")
                  await client.suspendAgent(orgId, agent.agentId, signal);
                else if (action === "resume")
                  await client.resumeAgent(orgId, agent.agentId, signal);
                else await client.deleteAgent(orgId, agent.agentId, signal);
              }).then((done) => done && onDone())
            }
          >
            {copy.confirm}
          </Button>
        </>
      }
    >
      {error !== undefined && (
        <ErrorLine error={error} message={refusal(action, error)} />
      )}
    </AlertDialog>
  );
}
