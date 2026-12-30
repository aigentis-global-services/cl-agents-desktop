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
import { AgentIntegrations } from "./AgentIntegrations";
import { DuplicateAgent } from "./DuplicateAgent";
import { LocalAgentsView } from "./LocalAgentsView";
import { commonText } from "./common-text";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { Agent } from "./schema";
import { usePagedList } from "./use-load";
import { useAllWorkspaces, useOwnerNames } from "./use-owners";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const agentsText = plain(
  defineMessages({
    integrationAccounts: {
      id: "admin.agents.integrationAccounts",
      defaultMessage: "Integration accounts",
    },
    integrationAccountsAria: {
      id: "admin.agents.integrationAccountsAria",
      defaultMessage: "Integration accounts of {name}",
    },
    accountsAll: {
      id: "admin.agents.accountsAll",
      defaultMessage: "All shared with the community",
    },
    accountsCount: {
      id: "admin.agents.accountsCount",
      defaultMessage:
        "{count, plural, =0 {None} one {# account} other {# accounts}}",
    },
    anyStatus: { id: "admin.agents.anyStatus", defaultMessage: "Any status" },
    refusalOwnerInactive: {
      id: "admin.agents.refusalOwnerInactive",
      defaultMessage:
        "The owner of this agent has left the organization or can no longer use remote agents, so it can’t be resumed. Delete it if it is no longer needed.",
    },
    refusalOrgSuspended: {
      id: "admin.agents.refusalOrgSuspended",
      defaultMessage:
        "This organization is suspended, so its agents can’t be resumed until it is reactivated.",
    },
    refusalQuota: {
      id: "admin.agents.refusalQuota",
      defaultMessage:
        "Resuming this agent would go over the limit on agents for its community or the organization. Delete or suspend another agent, or ask a Colmenis operator to raise the limit.",
    },
    refusalDirectory: {
      id: "admin.agents.refusalDirectory",
      defaultMessage:
        "Colmenis couldn’t check whether the owner is still a member of the organization. Try again in a moment.",
    },
    refusalProtected: {
      id: "admin.agents.refusalProtected",
      defaultMessage:
        "This agent is managed by Colmenis and can’t be deleted or copied.",
    },
    refusalInvalidStateResume: {
      id: "admin.agents.refusalInvalidStateResume",
      defaultMessage:
        "This agent can’t be resumed right now. It isn’t suspended, or its owner already has another agent waiting to be verified. Close this to see its current state.",
    },
    refusalInvalidState: {
      id: "admin.agents.refusalInvalidState",
      defaultMessage:
        "That isn’t possible while the agent is in its current state. Close this to see its current state.",
    },
    noticeFallback: {
      id: "admin.agents.noticeFallback",
      defaultMessage:
        "Its usual model isn’t available, so it is using {model}.",
    },
    anotherModel: {
      id: "admin.agents.anotherModel",
      defaultMessage: "another model",
    },
    noticeNoModel: {
      id: "admin.agents.noticeNoModel",
      defaultMessage:
        "No model is available for it, so it only answers with a message asking people to contact an administrator.",
    },
    noticeBudget: {
      id: "admin.agents.noticeBudget",
      defaultMessage:
        "The monthly budget is reached, so it only answers with a message asking people to contact an administrator.",
    },
    title: { id: "admin.agents.title", defaultMessage: "Agents" },
    subtitleRestricted: {
      id: "admin.agents.subtitleRestricted",
      defaultMessage:
        "Agents hosted by Colmenis in the communities you administer.",
    },
    subtitle: {
      id: "admin.agents.subtitle",
      defaultMessage:
        "Agents hosted by Colmenis for your organization, and agents your members run on their own computers.",
    },
    kindLabel: {
      id: "admin.agents.kindLabel",
      defaultMessage: "Kind of agent",
    },
    kindHosted: { id: "admin.agents.kindHosted", defaultMessage: "Hosted" },
    kindLocal: { id: "admin.agents.kindLocal", defaultMessage: "On computers" },
    hostedNote: {
      id: "admin.agents.hostedNote",
      defaultMessage:
        "These agents run on the server. You can stop, resume or delete them; only an agent’s owner changes who may instruct it.",
    },
    unknownCommunity: {
      id: "admin.agents.unknownCommunity",
      defaultMessage: "Unknown community",
    },
    anotherCommunity: {
      id: "admin.agents.anotherCommunity",
      defaultMessage: "Another community",
    },
    allCommunities: {
      id: "admin.agents.allCommunities",
      defaultMessage: "All communities",
    },
    loading: { id: "admin.agents.loading", defaultMessage: "Loading agents" },
    loadWhat: { id: "admin.agents.loadWhat", defaultMessage: "agents" },
    noMatchTitle: {
      id: "admin.agents.noMatchTitle",
      defaultMessage: "No agents match",
    },
    noneTitle: {
      id: "admin.agents.noneTitle",
      defaultMessage: "No agents yet",
    },
    noMatchDescription: {
      id: "admin.agents.noMatchDescription",
      defaultMessage: "No agent matches these filters.",
    },
    noneDescription: {
      id: "admin.agents.noneDescription",
      defaultMessage:
        "Agents appear here when people in your organization create them on the server.",
    },
    managedByPlatform: {
      id: "admin.agents.managedByPlatform",
      defaultMessage: "Colmenis (managed by the platform)",
    },
    modelEffort: {
      id: "admin.agents.modelEffort",
      defaultMessage: "{model} · {effort} effort",
    },
    noModel: {
      id: "admin.agents.noModel",
      defaultMessage: "No model chosen yet",
    },
    platform: { id: "admin.agents.platform", defaultMessage: "Platform" },
    resumeAria: {
      id: "admin.agents.resumeAria",
      defaultMessage: "Resume {name}",
    },
    suspendAria: {
      id: "admin.agents.suspendAria",
      defaultMessage: "Suspend {name}",
    },
    pause: { id: "admin.agents.pause", defaultMessage: "Pause" },
    suspend: { id: "admin.agents.suspend", defaultMessage: "Suspend" },
    copyAria: {
      id: "admin.agents.copyAria",
      defaultMessage: "Copy {name} to another community",
    },
    copyTo: { id: "admin.agents.copyTo", defaultMessage: "Copy to…" },
    deleteAria: {
      id: "admin.agents.deleteAria",
      defaultMessage: "Delete {name}",
    },
    owner: { id: "admin.agents.owner", defaultMessage: "Owner" },
    harness: { id: "admin.agents.harness", defaultMessage: "Harness" },
    model: { id: "admin.agents.model", defaultMessage: "Model" },
    canInstruct: {
      id: "admin.agents.canInstruct",
      defaultMessage: "Can instruct it",
    },
    suspendTitle: {
      id: "admin.agents.suspendTitle",
      defaultMessage: "Suspend {name}?",
    },
    suspendEffect: {
      id: "admin.agents.suspendEffect",
      defaultMessage:
        "It stops running now, which interrupts what it is doing, and nobody can use it until you resume it. Suspending keeps its identity, key and access, so resuming brings it back as it was.",
    },
    suspendConfirm: {
      id: "admin.agents.suspendConfirm",
      defaultMessage: "Suspend agent",
    },
    resumeTitle: {
      id: "admin.agents.resumeTitle",
      defaultMessage: "Resume {name}?",
    },
    resumeEffect: {
      id: "admin.agents.resumeEffect",
      defaultMessage:
        "It starts running again with the same identity and access; an agent that was never verified goes back to “Not verified yet”. It can’t resume while its owner is inactive or the organization is suspended, or if that would go over a limit on agents.",
    },
    resumeConfirm: {
      id: "admin.agents.resumeConfirm",
      defaultMessage: "Resume agent",
    },
    deleteTitle: {
      id: "admin.agents.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    deleteEffect: {
      id: "admin.agents.deleteEffect",
      defaultMessage:
        "This is permanent. The agent is stopped and removed, its model key is deleted and everyone’s access to it is revoked. It can’t be restored, and its owner would have to create a new agent. Its usage this month stays in Usage, marked as deleted. To keep it for later, suspend it instead.",
    },
    deleteConfirm: {
      id: "admin.agents.deleteConfirm",
      defaultMessage: "Delete agent",
    },
  }),
);

type Action = "suspend" | "resume" | "delete";
type Dialogs = { action: Action; agent: Agent };

const ALL = "all";
const STATUS_VALUES = ["active", "suspended", "unattested", "moving"] as const;
type StatusFilter = (typeof STATUS_VALUES)[number];
const statusFilters = () => [
  { value: ALL, label: activeIntl().formatMessage(agentsText.anyStatus) },
  ...STATUS_VALUES.map((value) => ({
    value,
    label: agentStatusLabel(value),
  })),
];

const isStatus = (value: string): value is StatusFilter =>
  (STATUS_VALUES as readonly string[]).includes(value);

/** What a refusal means for the action that was attempted, in plain words. */
function refusal(action: Action, error: unknown): string | undefined {
  if (!(error instanceof AdminApiError)) return undefined;
  const intl = activeIntl();
  switch (error.code) {
    case "owner_inactive":
      return intl.formatMessage(agentsText.refusalOwnerInactive);
    case "organization_suspended":
      return intl.formatMessage(agentsText.refusalOrgSuspended);
    case "quota_exceeded":
      return intl.formatMessage(agentsText.refusalQuota);
    case "directory_unavailable":
      return action === "resume"
        ? intl.formatMessage(agentsText.refusalDirectory)
        : undefined;
    case "protected_target":
      return intl.formatMessage(agentsText.refusalProtected);
    case "invalid_state":
      return action === "resume"
        ? intl.formatMessage(agentsText.refusalInvalidStateResume)
        : intl.formatMessage(agentsText.refusalInvalidState);
    default:
      return undefined;
  }
}

/** Why a platform-managed agent is limited, in plain words. */
function platformNoticeText(
  notice: Agent["platformNotice"],
  modelId: string | null,
): string | undefined {
  const intl = activeIntl();
  switch (notice) {
    case "model_fallback":
      return intl.formatMessage(agentsText.noticeFallback, {
        model: modelId ?? intl.formatMessage(agentsText.anotherModel),
      });
    case "no_model":
      return intl.formatMessage(agentsText.noticeNoModel);
    case "budget_reached":
      return intl.formatMessage(agentsText.noticeBudget);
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
  const intl = activeIntl();
  const [kind, setKind] = useState<Kind>("hosted");
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(agentsText.title)}
        subtitle={
          restricted
            ? intl.formatMessage(agentsText.subtitleRestricted)
            : intl.formatMessage(agentsText.subtitle)
        }
      />
      {!restricted && (
        <Tabs<Kind>
          variant="segmented"
          label={intl.formatMessage(agentsText.kindLabel)}
          value={kind}
          onValueChange={setKind}
          items={[
            {
              value: "hosted",
              label: intl.formatMessage(agentsText.kindHosted),
            },
            { value: "local", label: intl.formatMessage(agentsText.kindLocal) },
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
  const intl = activeIntl();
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
  const [pinning, setPinning] = useState<Agent>();
  const known = workspaces.state.kind === "ready" ? workspaces.state.value : [];
  const workspaceName = (id: string) =>
    known.find((w) => w.workspaceId === id)?.name ??
    intl.formatMessage(agentsText.unknownCommunity);
  const filtered = workspaceId !== ALL || status !== ALL || !!community;
  const agents = list.items;

  return (
    <div className="grid gap-4">
      <p className="m-0 text-body-sm text-subtle">
        {intl.formatMessage(agentsText.hostedNote)}
      </p>
      {(workspaces.state.kind === "ready" || restricted) &&
        list.state.kind !== "failed" && (
          <div className="flex flex-wrap gap-3">
            {!communities && (
              <Select
                variant="field"
                label={intl.formatMessage(commonText.community)}
                value={workspaceId}
                onValueChange={setWorkspaceId}
                groups={[
                  {
                    label: "",
                    options: [
                      {
                        value: ALL,
                        label: intl.formatMessage(agentsText.allCommunities),
                      },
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
              label={intl.formatMessage(commonText.status)}
              value={status}
              onValueChange={(value) =>
                setStatus(isStatus(value) ? value : ALL)
              }
              groups={[{ label: "", options: statusFilters() }]}
            />
          </div>
        )}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(agentsText.loading)}>
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(agentsText.loadWhat)}
        />
      ) : agents.length === 0 ? (
        <EmptyState
          icon={<RobotIcon size={24} aria-hidden="true" />}
          title={
            filtered
              ? intl.formatMessage(agentsText.noMatchTitle)
              : intl.formatMessage(agentsText.noneTitle)
          }
          description={
            filtered
              ? intl.formatMessage(agentsText.noMatchDescription)
              : intl.formatMessage(agentsText.noneDescription)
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
                  ? intl.formatMessage(agentsText.managedByPlatform)
                  : ownerName(agent.ownerSubject)
              }
              restricted={restricted}
              workspace={workspaceName(agent.workspaceId)}
              community={
                communities && agent.communityId
                  ? (communities.find((c) => c.id === agent.communityId)
                      ?.name ?? intl.formatMessage(agentsText.anotherCommunity))
                  : undefined
              }
              onAct={(action) => setDialog({ action, agent })}
              onAccounts={() => setPinning(agent)}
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
            {intl.formatMessage(commonText.showMore)}
          </Button>
        </div>
      )}
      {list.moreError !== undefined && <ErrorLine error={list.moreError} />}
      {pinning && (
        <AgentIntegrations
          client={client}
          orgId={orgId}
          agent={pinning}
          onClose={(changed) => {
            setPinning(undefined);
            // A refusal can mean the agent changed: read it again.
            if (changed) list.reload();
          }}
          onDone={() => {
            setPinning(undefined);
            list.reload();
          }}
        />
      )}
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
  onAccounts,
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
  onAccounts(): void;
  /** Absent where the agent cannot be copied to another community. */
  onDuplicate?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  const access = accessText(agent.access);
  const suspended = agent.status === "suspended";
  const moving = agent.status === "moving";
  const model = agent.modelId
    ? agent.reasoningEffort
      ? intl.formatMessage(agentsText.modelEffort, {
          model: agent.modelId,
          effort: effortLabel(agent.reasoningEffort),
        })
      : agent.modelId
    : intl.formatMessage(agentsText.noModel);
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
            {platform && (
              <Badge>{intl.formatMessage(agentsText.platform)}</Badge>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mayPause &&
            (suspended ? (
              <Button
                size="sm"
                aria-label={intl.formatMessage(agentsText.resumeAria, {
                  name: agent.name,
                })}
                onClick={() => onAct("resume")}
              >
                {intl.formatMessage(commonText.resume)}
              </Button>
            ) : (
              <Button
                size="sm"
                aria-label={intl.formatMessage(agentsText.suspendAria, {
                  name: agent.name,
                })}
                disabled={moving}
                onClick={() => onAct("suspend")}
              >
                {platform
                  ? intl.formatMessage(agentsText.pause)
                  : intl.formatMessage(agentsText.suspend)}
              </Button>
            ))}
          {!platform && (
            <Button
              size="sm"
              aria-label={intl.formatMessage(
                agentsText.integrationAccountsAria,
                {
                  name: agent.name,
                },
              )}
              onClick={onAccounts}
            >
              {intl.formatMessage(agentsText.integrationAccounts)}
            </Button>
          )}
          {onDuplicate && !platform && (
            <Button
              size="sm"
              aria-label={intl.formatMessage(agentsText.copyAria, {
                name: agent.name,
              })}
              onClick={onDuplicate}
            >
              {intl.formatMessage(agentsText.copyTo)}
            </Button>
          )}
          {!platform && (
            <Button
              size="sm"
              variant="destructive"
              aria-label={intl.formatMessage(agentsText.deleteAria, {
                name: agent.name,
              })}
              onClick={() => onAct("delete")}
            >
              {intl.formatMessage(commonText.delete)}
            </Button>
          )}
        </div>
      </div>
      <Facts
        items={[
          { label: intl.formatMessage(agentsText.owner), value: owner },
          community
            ? {
                label: intl.formatMessage(commonText.community),
                value: community,
              }
            : {
                label: intl.formatMessage(commonText.community),
                value: workspace,
              },
          {
            label: intl.formatMessage(agentsText.harness),
            value: harnessLabel(agent.harness),
          },
          { label: intl.formatMessage(agentsText.model), value: model },
          ...(platform
            ? []
            : [
                {
                  label: intl.formatMessage(agentsText.integrationAccounts),
                  value:
                    agent.integrationAccountIds === null
                      ? intl.formatMessage(agentsText.accountsAll)
                      : intl.formatMessage(agentsText.accountsCount, {
                          count: agent.integrationAccountIds.length,
                        }),
                },
              ]),
          {
            label: intl.formatMessage(agentsText.canInstruct),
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

const copyText = (action: Action) => {
  const intl = activeIntl();
  return {
    suspend: {
      title: (name: string) =>
        intl.formatMessage(agentsText.suspendTitle, { name }),
      effect: intl.formatMessage(agentsText.suspendEffect),
      confirm: intl.formatMessage(agentsText.suspendConfirm),
    },
    resume: {
      title: (name: string) =>
        intl.formatMessage(agentsText.resumeTitle, { name }),
      effect: intl.formatMessage(agentsText.resumeEffect),
      confirm: intl.formatMessage(agentsText.resumeConfirm),
    },
    delete: {
      title: (name: string) =>
        intl.formatMessage(agentsText.deleteTitle, { name }),
      effect: intl.formatMessage(agentsText.deleteEffect),
      confirm: intl.formatMessage(agentsText.deleteConfirm),
    },
  }[action];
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
  const intl = activeIntl();
  const copy = copyText(action);
  return (
    <AlertDialog
      title={copy.title(agent.name)}
      description={copy.effect}
      pending={pending}
      onClose={close}
      actions={
        <>
          <Button disabled={pending} onClick={close}>
            {intl.formatMessage(commonText.cancel)}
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
