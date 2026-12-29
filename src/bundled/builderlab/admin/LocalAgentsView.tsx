import { useState } from "react";
import { formatDate } from "../../../i18n/format";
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
import { commonText } from "./common-text";
import { ErrorLine, Facts, LoadFailure } from "./parts";
import type { LocalAgent, LocalChannel } from "./schema";
import { usePagedList } from "./use-load";
import { useAllWorkspaces, useOwnerNames, useUserNames } from "./use-owners";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const localViewText = plain(
  defineMessages({
    unavailable: {
      id: "admin.localAgentsView.unavailable",
      defaultMessage: "Activity unavailable",
    },
    unknown: { id: "admin.localAgentsView.unknown", defaultMessage: "Unknown" },
    refusalRelayRevoke: {
      id: "admin.localAgentsView.refusalRelayRevoke",
      defaultMessage:
        "Access is already revoked: this agent can’t get new access. Colmenis couldn’t reach the relay to remove it from its channels. Try again to finish removing it.",
    },
    refusalRelayRemove: {
      id: "admin.localAgentsView.refusalRelayRemove",
      defaultMessage:
        "Colmenis couldn’t reach the relay, so the agent is still in this channel. Try again in a moment.",
    },
    refusalOwnsChannel: {
      id: "admin.localAgentsView.refusalOwnsChannel",
      defaultMessage:
        "This agent owns this channel, so it can’t leave until the channel has another owner.",
    },
    intro: {
      id: "admin.localAgentsView.intro",
      defaultMessage:
        "These agents run on people’s computers with their own account. You can remove one from a channel or revoke its access.",
    },
    loading: {
      id: "admin.localAgentsView.loading",
      defaultMessage: "Loading agents on computers",
    },
    loadWhat: {
      id: "admin.localAgentsView.loadWhat",
      defaultMessage: "agents on computers",
    },
    emptyTitle: {
      id: "admin.localAgentsView.emptyTitle",
      defaultMessage: "No agents on computers",
    },
    emptyDescription: {
      id: "admin.localAgentsView.emptyDescription",
      defaultMessage:
        "Agents appear here once people in your organization run them on their own computers.",
    },
    toggleAria: {
      id: "admin.localAgentsView.toggleAria",
      defaultMessage:
        "{open, select, true {Hide} other {Show}} channels of {name}",
    },
    hideChannels: {
      id: "admin.localAgentsView.hideChannels",
      defaultMessage: "Hide channels",
    },
    channels: {
      id: "admin.localAgentsView.channels",
      defaultMessage: "Channels",
    },
    restoreAria: {
      id: "admin.localAgentsView.restoreAria",
      defaultMessage: "Restore access of {name}",
    },
    revokeAria: {
      id: "admin.localAgentsView.revokeAria",
      defaultMessage: "Revoke access of {name}",
    },
    owner: { id: "admin.localAgentsView.owner", defaultMessage: "Owner" },
    lastActivity: {
      id: "admin.localAgentsView.lastActivity",
      defaultMessage: "Last activity",
    },
    messages: {
      id: "admin.localAgentsView.messages",
      defaultMessage: "Messages",
    },
    notInAny: {
      id: "admin.localAgentsView.notInAny",
      defaultMessage: "Not in any channel.",
    },
    lastMessage: {
      id: "admin.localAgentsView.lastMessage",
      defaultMessage: "Last message",
    },
    removeAria: {
      id: "admin.localAgentsView.removeAria",
      defaultMessage: "Remove {name} from {channel}",
    },
    removeFromChannel: {
      id: "admin.localAgentsView.removeFromChannel",
      defaultMessage: "Remove from channel",
    },
    showing50: {
      id: "admin.localAgentsView.showing50",
      defaultMessage: "Showing the 50 channels with the latest messages.",
    },
    revokeTitle: {
      id: "admin.localAgentsView.revokeTitle",
      defaultMessage: "Revoke access of {name}?",
    },
    removeTitle: {
      id: "admin.localAgentsView.removeTitle",
      defaultMessage: "Remove {name} from {channel}?",
    },
    revokeDescription: {
      id: "admin.localAgentsView.revokeDescription",
      defaultMessage:
        "The agent can’t get new access, its current access ends, and it is removed from every channel. Connections that are already open end within the relay’s connection lifetime. You can restore access later, but its channels are not restored: its owner adds it again.",
    },
    removeDescription: {
      id: "admin.localAgentsView.removeDescription",
      defaultMessage:
        "The agent leaves {channel} on {host}. Its messages stay. It keeps its access and its other channels.",
    },
  }),
);

const unavailable = () => activeIntl().formatMessage(localViewText.unavailable);

const agentLabel = (agent: LocalAgent) =>
  agent.agentName ?? `${agent.agentPubkey.slice(0, 8)}…`;

function When({ value }: { value: string }) {
  const time = Date.parse(value);
  const intl = activeIntl();
  if (Number.isNaN(time))
    return <>{intl.formatMessage(localViewText.unknown)}</>;
  return (
    <time
      dateTime={value}
      title={formatDate(time, {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
      })}
    >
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
  const intl = activeIntl();
  if (error.code === "relay_unavailable")
    return dialog.action === "revoke"
      ? intl.formatMessage(localViewText.refusalRelayRevoke)
      : intl.formatMessage(localViewText.refusalRelayRemove);
  if (error.code === "invalid_state" && dialog.action === "remove")
    return intl.formatMessage(localViewText.refusalOwnsChannel);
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
  const intl = activeIntl();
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
        {intl.formatMessage(localViewText.intro)}
      </p>
      {list.state.kind === "loading" ? (
        <LoadingRegion
          pending
          label={intl.formatMessage(localViewText.loading)}
        >
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(localViewText.loadWhat)}
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<MonitorIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(localViewText.emptyTitle)}
          description={intl.formatMessage(localViewText.emptyDescription)}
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
            {intl.formatMessage(commonText.showMore)}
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
  const intl = activeIntl();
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
              aria-label={intl.formatMessage(localViewText.toggleAria, {
                open: String(open),
                name,
              })}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open
                ? intl.formatMessage(localViewText.hideChannels)
                : intl.formatMessage(localViewText.channels)}
            </Button>
          )}
          {revoked ? (
            <Button
              size="sm"
              aria-label={intl.formatMessage(localViewText.restoreAria, {
                name,
              })}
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
              {intl.formatMessage(commonText.restoreAccess)}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="destructive"
              aria-label={intl.formatMessage(localViewText.revokeAria, {
                name,
              })}
              onClick={onRevoke}
            >
              {intl.formatMessage(commonText.revokeAccess)}
            </Button>
          )}
        </div>
      </div>
      <Facts
        items={[
          { label: intl.formatMessage(localViewText.owner), value: owner },
          {
            label: intl.formatMessage(localViewText.lastActivity),
            value: <When value={agent.lastActivityAt ?? agent.lastSeenAt} />,
          },
          {
            label: intl.formatMessage(localViewText.channels),
            value: channels ? channelCount(channels.length) : unavailable(),
          },
          {
            label: intl.formatMessage(localViewText.messages),
            value:
              agent.messages === null
                ? unavailable()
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
  const intl = activeIntl();
  if (channels.length === 0)
    return (
      <p className="m-0 text-body-sm text-subtle">
        {intl.formatMessage(localViewText.notInAny)}
      </p>
    );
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
                    {intl.formatMessage(localViewText.lastMessage)}{" "}
                    <When value={channel.lastMessageAt} />
                  </span>
                )}
              </p>
            </div>
            <Button
              size="sm"
              aria-label={intl.formatMessage(localViewText.removeAria, {
                name,
                channel: channel.channelName,
              })}
              onClick={() => onRemove(channel)}
            >
              {intl.formatMessage(localViewText.removeFromChannel)}
            </Button>
          </li>
        ))}
      </ul>
      {truncated && (
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(localViewText.showing50)}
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
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  const close = () => onClose(error !== undefined);
  const name = agentLabel(dialog.agent);
  const revoke = dialog.action === "revoke";
  return (
    <AlertDialog
      title={
        revoke
          ? intl.formatMessage(localViewText.revokeTitle, { name })
          : intl.formatMessage(localViewText.removeTitle, {
              name,
              channel: dialog.channel.channelName,
            })
      }
      description={
        revoke
          ? intl.formatMessage(localViewText.revokeDescription)
          : intl.formatMessage(localViewText.removeDescription, {
              channel: dialog.channel.channelName,
              host: dialog.channel.communityHost,
            })
      }
      pending={pending}
      onClose={close}
      actions={
        <>
          <Button disabled={pending} onClick={close}>
            {intl.formatMessage(commonText.cancel)}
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
            {revoke
              ? intl.formatMessage(commonText.revokeAccess)
              : intl.formatMessage(localViewText.removeFromChannel)}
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
