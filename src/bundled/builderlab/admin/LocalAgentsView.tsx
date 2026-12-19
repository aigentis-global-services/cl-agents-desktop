import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { MonitorIcon } from "../../../shared/design-system/icons";
import { relativeTimestamp } from "../../../shared/relative-timestamp";
import { AdminApiError, type AdminClient } from "./client";
import {
  channelCount,
  channelRoleLabel,
  localAccessLabel,
  messageCount,
} from "./format";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { LocalAgent, LocalChannel } from "./schema";
import { usePagedList } from "./use-load";
import { useAllWorkspaces, useOwnerNames, useUserNames } from "./use-owners";
import { useSubmit } from "./use-submit";

const UNAVAILABLE = "Activity unavailable";

const agentLabel = (agent: LocalAgent) =>
  agent.agentName ?? `${agent.agentPubkey.slice(0, 8)}…`;

function When({ value }: { value: string }) {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return <>Unknown</>;
  return (
    <time dateTime={value} title={new Date(time).toLocaleString()}>
      {relativeTimestamp(time / 1000)}
    </time>
  );
}

type Dialogs =
  | { action: "revoke"; agent: LocalAgent }
  | { action: "remove"; agent: LocalAgent; channel: LocalChannel };

/** What a refusal means for the action that was attempted, in plain words. */
function refusal(dialog: Dialogs, error: unknown): string | undefined {
  if (!(error instanceof AdminApiError)) return undefined;
  if (error.code === "relay_unavailable")
    return dialog.action === "revoke"
      ? "Access is already revoked: this agent can’t get new access. Colmenis couldn’t reach the relay to remove it from its channels. Try again to finish removing it."
      : "Colmenis couldn’t reach the relay, so the agent is still in this channel. Try again in a moment.";
  if (error.code === "invalid_state" && dialog.action === "remove")
    return "This agent owns this channel, so it can’t leave until the channel has another owner.";
  return undefined;
}

/** The agents members run on their own computers: who owns them, whether they
 * can still get access, which channels they are in, and what an administrator
 * may do about it. */
export function LocalAgentsView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const list = usePagedList(
    (cursor, signal) => client.listLocalAgents(orgId, { cursor }, signal),
    orgId,
  );
  const workspaces = useAllWorkspaces(client, orgId);
  const memberName = useOwnerNames(
    client,
    orgId,
    workspaces.state.kind === "ready"
      ? workspaces.state.value.map((w) => w.workspaceId)
      : [],
  );
  const ownerName = useUserNames(client, orgId, memberName);
  // Agents as the server returned them after an action, until the list is read again.
  const [replaced, setReplaced] = useState<ReadonlyMap<string, LocalAgent>>(
    new Map(),
  );
  const [dialog, setDialog] = useState<Dialogs>();
  const replace = (agent: LocalAgent) =>
    setReplaced((previous) => new Map(previous).set(agent.agentPubkey, agent));
  const reload = () => {
    setReplaced(new Map());
    list.reload();
  };

  return (
    <div className="grid gap-4">
      <p className="m-0 text-body-sm text-subtle">
        These agents run on people’s computers with their own account. You can
        remove one from a channel or revoke its access.
      </p>
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading agents on computers">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="agents on computers"
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<MonitorIcon size={24} aria-hidden="true" />}
          title="No agents on computers"
          description="Agents appear here once people in your organization run them on their own computers."
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.items.map((item) => {
            const agent = replaced.get(item.agentPubkey) ?? item;
            return (
              <LocalRow
                key={agent.agentPubkey}
                client={client}
                orgId={orgId}
                agent={agent}
                owner={ownerName(agent.ownerSubject)}
                onChanged={replace}
                onRevoke={() => setDialog({ action: "revoke", agent })}
                onRemove={(channel) =>
                  setDialog({ action: "remove", agent, channel })
                }
              />
            );
          })}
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
      {dialog && (
        <ConfirmLocalAction
          client={client}
          orgId={orgId}
          dialog={dialog}
          onClose={(refused) => {
            setDialog(undefined);
            // A refusal can mean the agent changed: read it again.
            if (refused) reload();
          }}
          onDone={(agent) => {
            setDialog(undefined);
            replace(agent);
          }}
        />
      )}
    </div>
  );
}

function LocalRow({
  client,
  orgId,
  agent,
  owner,
  onChanged,
  onRevoke,
  onRemove,
}: {
  client: AdminClient;
  orgId: string;
  agent: LocalAgent;
  owner: string;
  onChanged(agent: LocalAgent): void;
  onRevoke(): void;
  onRemove(channel: LocalChannel): void;
}) {
  const [open, setOpen] = useState(false);
  const restore = useSubmit();
  const name = agentLabel(agent);
  const revoked = agent.access === "revoked";
  const channels = agent.channels;
  return (
    <li className="grid gap-3 rounded-lg border border-default p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 break-words text-label-sm">{name}</p>
          <p className="m-0 mt-1 flex flex-wrap gap-2">
            <Badge tone={agent.access === "active" ? "success" : "neutral"}>
              {localAccessLabel(agent.access)}
            </Badge>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {channels && (
            <Button
              size="sm"
              aria-label={`${open ? "Hide" : "Show"} channels of ${name}`}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? "Hide channels" : "Channels"}
            </Button>
          )}
          {revoked ? (
            <Button
              size="sm"
              aria-label={`Restore access of ${name}`}
              loading={restore.pending}
              onClick={() =>
                void restore.run(async (signal) =>
                  onChanged(
                    await client.localAgentAccess(
                      orgId,
                      { agentPubkey: agent.agentPubkey, action: "restore" },
                      signal,
                    ),
                  ),
                )
              }
            >
              Restore access
            </Button>
          ) : (
            <Button
              size="sm"
              variant="destructive"
              aria-label={`Revoke access of ${name}`}
              onClick={onRevoke}
            >
              Revoke access
            </Button>
          )}
        </div>
      </div>
      <Facts
        items={[
          { label: "Owner", value: owner },
          {
            label: "Last activity",
            value: <When value={agent.lastActivityAt ?? agent.lastSeenAt} />,
          },
          {
            label: "Channels",
            value: channels ? channelCount(channels.length) : UNAVAILABLE,
          },
          {
            label: "Messages",
            value:
              agent.messages === null
                ? UNAVAILABLE
                : messageCount(agent.messages),
          },
        ]}
      />
      {restore.error !== undefined && <ErrorLine error={restore.error} />}
      {open && channels && (
        <ChannelList
          name={name}
          channels={channels}
          truncated={agent.channelsTruncated}
          onRemove={onRemove}
        />
      )}
    </li>
  );
}

function ChannelList({
  name,
  channels,
  truncated,
  onRemove,
}: {
  name: string;
  channels: readonly LocalChannel[];
  truncated: boolean;
  onRemove(channel: LocalChannel): void;
}) {
  if (channels.length === 0)
    return <p className="m-0 text-body-sm text-subtle">Not in any channel.</p>;
  return (
    <div className="grid gap-2">
      <ul className="m-0 grid list-none gap-2 p-0">
        {channels.map((channel) => (
          <li
            key={`${channel.communityHost}/${channel.channelId}`}
            className="flex flex-wrap items-start gap-3 rounded-md bg-subtle p-2"
          >
            <div className="min-w-0 flex-1">
              <p className="m-0 break-words text-label-sm">
                {channel.channelName}
              </p>
              <p className="m-0 break-words text-caption text-subtle">
                {channel.communityHost}
              </p>
              <p className="m-0 mt-1 flex flex-wrap gap-x-3 text-body-sm">
                <span>{channelRoleLabel(channel.role)}</span>
                <span>{messageCount(channel.messages)}</span>
                {channel.lastMessageAt && (
                  <span>
                    Last message <When value={channel.lastMessageAt} />
                  </span>
                )}
              </p>
            </div>
            <Button
              size="sm"
              aria-label={`Remove ${name} from ${channel.channelName}`}
              onClick={() => onRemove(channel)}
            >
              Remove from channel
            </Button>
          </li>
        ))}
      </ul>
      {truncated && (
        <p className="m-0 text-caption text-subtle">
          Showing the 50 channels with the latest messages.
        </p>
      )}
    </div>
  );
}

function ConfirmLocalAction({
  client,
  orgId,
  dialog,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  dialog: Dialogs;
  onClose(refused: boolean): void;
  onDone(agent: LocalAgent): void;
}) {
  const { pending, error, run } = useSubmit();
  const close = () => onClose(error !== undefined);
  const name = agentLabel(dialog.agent);
  const revoke = dialog.action === "revoke";
  return (
    <AlertDialog
      title={
        revoke
          ? `Revoke access of ${name}?`
          : `Remove ${name} from ${dialog.channel.channelName}?`
      }
      description={
        revoke
          ? "The agent can’t get new access, its current access ends, and it is removed from every channel. Connections that are already open end within the relay’s connection lifetime. You can restore access later, but its channels are not restored: its owner adds it again."
          : `The agent leaves ${dialog.channel.channelName} on ${dialog.channel.communityHost}. Its messages stay. It keeps its access and its other channels.`
      }
      pending={pending}
      onClose={close}
      actions={
        <>
          <Button disabled={pending} onClick={close}>
            Cancel
          </Button>
          <Button
            variant={revoke ? "destructive" : "prominent"}
            loading={pending}
            onClick={() =>
              void run(async (signal) =>
                onDone(
                  await client.localAgentAccess(
                    orgId,
                    dialog.action === "revoke"
                      ? {
                          agentPubkey: dialog.agent.agentPubkey,
                          action: "revoke",
                        }
                      : {
                          agentPubkey: dialog.agent.agentPubkey,
                          action: "remove_from_channel",
                          communityHost: dialog.channel.communityHost,
                          channelId: dialog.channel.channelId,
                        },
                    signal,
                  ),
                ),
              )
            }
          >
            {revoke ? "Revoke access" : "Remove from channel"}
          </Button>
        </>
      }
    >
      {error !== undefined && (
        <ErrorLine error={error} message={refusal(dialog, error)} />
      )}
    </AlertDialog>
  );
}
