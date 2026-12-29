import type { Agents } from "../../features/agents/service";
import { useAgentsSnapshot } from "../../features/agents/react";
import { useAgentChoices } from "../../features/agents/use-choices";
import { dmVoiceAgent } from "../../features/huddle/dm-agent";
import type { ChatMenuProps } from "../../features/conversation/service";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChannelLauncherProps } from "../../features/panels/service";
import type { RelayData } from "../../features/relay/service";
import { useRelayConnection } from "../../features/relay/react";
import { useIncomingHuddle } from "../../features/huddle/use-incoming";
import type { Huddles } from "../../features/huddle/service";
import {
  HeadphonesIcon,
  PhoneDisconnectIcon,
  CaretDownIcon,
  LinkIcon,
  UsersIcon,
} from "../../shared/design-system/icons";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuIcon,
  MenuNote,
} from "../../shared/design-system/ui/Menu";
import { ChannelMembersDialog } from "../channels/ChannelMembersDialog";
import styles from "./Huddles.module.css";
import { writeClipboardText } from "../../shared/clipboard";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    cancelConn: {
      id: "huddles.cancelConnection",
      defaultMessage: "Cancel Huddle connection",
    },
    showActive: {
      id: "huddles.showActive",
      defaultMessage: "Show active Huddle",
    },
    joinHuddle: { id: "huddles.joinHuddle", defaultMessage: "Join huddle" },
    joinActive: {
      id: "huddles.joinActive",
      defaultMessage:
        "Join active huddle ({count, plural, one {# participant} other {# participants}})",
    },
    talkWith: { id: "huddles.talkWith", defaultMessage: "Talk with {name}" },
    start: { id: "huddles.startLabel", defaultMessage: "Start a huddle" },
    startOrJoin: {
      id: "huddles.startOrJoin",
      defaultMessage: "Start or join a huddle",
    },
    startQ: { id: "huddles.startQuestion", defaultMessage: "Start a huddle?" },
    micAgent: {
      id: "huddles.micAgent",
      defaultMessage:
        "Your microphone will turn on and {name} will join automatically.",
    },
    mic: {
      id: "huddles.micOthers",
      defaultMessage:
        "Your microphone will turn on, and others in this conversation can join.",
    },
    cancel: { id: "huddles.cancel", defaultMessage: "Cancel" },
    startButton: { id: "huddles.startButton", defaultMessage: "Start huddle" },
    activeHere: {
      id: "huddles.activeInChat",
      defaultMessage: "Active Huddle in this chat",
    },
    leave: { id: "huddles.leave", defaultMessage: "Leave huddle" },
    options: { id: "huddles.options", defaultMessage: "Huddle options" },
    addSomeone: { id: "huddles.addSomeone", defaultMessage: "Add someone" },
    copied: { id: "huddles.linkCopied", defaultMessage: "Link copied" },
    copy: { id: "huddles.copyLink", defaultMessage: "Copy link" },
    copyFailed: {
      id: "huddles.copyFailed",
      defaultMessage: "Couldn’t copy. You can copy this link manually: {link}",
    },
    members: { id: "huddles.members", defaultMessage: "Huddle members" },
    membersBody: {
      id: "huddles.membersBody",
      defaultMessage:
        "People added here can join this Huddle and its thread. The original chat stays private.",
    },
  }),
);

type Props = Pick<
  ChannelLauncherProps,
  "context" | "available" | "openMembers"
> & {
  relay: RelayData;
  huddles: Huddles;
  showWindow(): Promise<void>;
  menu?: boolean;
  agents?: Agents;
};
const focusPlayer = () => document.getElementById("huddle-capsule")?.focus();

/** The same call action, contributed to Solo's existing action menus. */
export function SoloHuddleMenu({
  session,
  channelId,
  relay,
  huddles,
  showWindow,
}: ChatMenuProps & Pick<Props, "relay" | "huddles" | "showWindow">) {
  const connection = useRelayConnection(relay);
  const list = useSyncExternalStore(
    session.channels.subscribeList,
    session.channels.list,
  );
  const channel = list.channels.find((item) => item.id === channelId);
  if (
    connection.session !== session ||
    !connection.scope ||
    !connection.viewer ||
    channel?.channelType !== "solo" ||
    channel.archived ||
    channel.readOnly ||
    channel.cached
  )
    return null;
  const context = {
    scope: connection.scope,
    viewer: connection.viewer,
    channelId,
    channelName: channel.name,
    relayUrl: connection.scope
      .slice(0, -(connection.viewer.length + 1))
      .replace(/^https:/, "wss:")
      .replace(/^http:/, "ws:"),
  };
  return (
    <HuddleLauncher
      menu
      context={context}
      relay={relay}
      huddles={huddles}
      showWindow={showWindow}
      available={() => relay.snapshot() === connection}
    />
  );
}

export function HuddleLauncher(props: Props) {
  const { context, available, huddles } = props;
  useAgentsSnapshot(props.agents);
  const call = useSyncExternalStore(huddles.subscribe, huddles.snapshot);
  const connection = useRelayConnection(props.relay);
  const incoming = useIncomingHuddle(
    connection.scope === context.scope && connection.viewer === context.viewer
      ? connection.session
      : undefined,
    context.channelId,
  );
  const list = useSyncExternalStore(
    connection.session.channels.subscribeList,
    connection.session.channels.list,
  );
  const parent = list.channels.find(
    (channel) => channel.id === context.channelId,
  );
  // Bind a pending confirmation to its conversation so it never starts another.
  const target = [context.scope, context.viewer, context.channelId].join("\n");
  const [confirming, setConfirming] = useState<string>();
  if (confirming && confirming !== target) setConfirming(undefined);
  const proceed = useRef<HTMLButtonElement>(null);
  const active = ["connecting", "connected", "leaving"].includes(call.phase);
  const here =
    call.phase === "connected" &&
    call.destination?.scope === context.scope &&
    call.destination.viewer === context.viewer &&
    call.destination.channelId === context.channelId;
  // Load archive evidence so an archived agent is never offered or invited.
  useAgentChoices(connection.session, false, true);
  const voiceAgent =
    props.agents && dmVoiceAgent(connection, context, props.agents);
  if (parent?.archived) return null;
  if (props.menu && active) return null;
  if (here && call.id)
    return <ActiveHuddle key={call.id} {...props} callId={call.id} />;
  const joinable =
    !active && incoming && huddles.canJoin(context.scope, incoming.id);
  const label =
    call.phase === "connecting"
      ? activeIntl().formatMessage(messages.cancelConn)
      : active
        ? activeIntl().formatMessage(messages.showActive)
        : joinable
          ? parent?.channelType === "solo"
            ? activeIntl().formatMessage(messages.joinHuddle)
            : activeIntl().formatMessage(messages.joinActive, {
                count: incoming.participants,
              })
          : voiceAgent
            ? activeIntl().formatMessage(messages.talkWith, {
                name: voiceAgent.name,
              })
            : parent?.channelType === "solo"
              ? activeIntl().formatMessage(messages.start)
              : activeIntl().formatMessage(messages.startOrJoin);
  const activate = () => {
    if (!available()) return;
    if (call.phase === "connecting") void huddles.leave();
    else if (active) {
      if (document.getElementById("huddle-capsule")) focusPlayer();
      else void props.showWindow().catch(() => {});
    } else if (joinable) void huddles.join(context, incoming.id);
    else void huddles.start(context);
  };
  if (props.menu)
    return (
      <MenuItem onClick={activate}>
        <MenuIcon>
          <HeadphonesIcon size={16} />
        </MenuIcon>
        {label}
      </MenuItem>
    );
  // Keep active/incoming calls visible; idle Solo calls live in Chat actions.
  if (parent?.channelType === "solo" && !active && !joinable) return null;
  // The header button is easy to hit by accident, so a new call asks first.
  const close = () => setConfirming(undefined);
  return (
    <span className={joinable ? styles.activeLauncher : undefined}>
      <IconButton
        size="toolbar"
        variant="ghost"
        icon={<HeadphonesIcon size={16} aria-hidden="true" />}
        style={joinable ? { color: "var(--status-online)" } : undefined}
        aria-label={label}
        title={label}
        onClick={active || joinable ? activate : () => setConfirming(target)}
      />
      {confirming === target && (
        <AlertDialog
          title={activeIntl().formatMessage(messages.startQ)}
          description={
            voiceAgent
              ? activeIntl().formatMessage(messages.micAgent, {
                  name: voiceAgent.name,
                })
              : activeIntl().formatMessage(messages.mic)
          }
          initialFocus={proceed}
          onClose={close}
          actions={
            <>
              <Button onClick={close}>
                {activeIntl().formatMessage(messages.cancel)}
              </Button>
              <Button
                ref={proceed}
                variant="primary"
                onClick={() => {
                  close();
                  activate();
                }}
              >
                {activeIntl().formatMessage(messages.startButton)}
              </Button>
            </>
          }
        />
      )}
    </span>
  );
}

function ActiveHuddle({
  context,
  available,
  relay,
  huddles,
  callId,
}: Props & { callId: string }) {
  const connection = useRelayConnection(relay);
  const call = useSyncExternalStore(huddles.subscribe, huddles.snapshot);
  const [membersOpen, setMembersOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useSyncExternalStore(
    connection.session.channels.subscribeList,
    connection.session.channels.list,
  );
  const room =
    list.channels.find((c) => c.id === call.room) ??
    (call.room ? connection.session.channels.get?.(call.room) : undefined);
  const canInvite =
    !!room &&
    room.huddle === true &&
    room.parentChannelId === context.channelId &&
    !room.archived;
  useEffect(() => {
    if (call.room)
      void connection.session.channels.resolve?.([call.room]).catch(() => {});
  }, [connection.session, call.room]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(false);
  const current = () =>
    available() &&
    huddles.snapshot().id === callId &&
    huddles.snapshot().phase === "connected";
  // Existing Colmenis channel links preserve membership checks. Joining remains an
  // explicit headphone click in the destination, never automatic mic capture.
  const link = `colmenis://channel/${encodeURIComponent(context.channelId)}`;
  return (
    <>
      <fieldset
        className={styles.activeLauncher}
        aria-label={activeIntl().formatMessage(messages.activeHere)}
      >
        <IconButton
          size="toolbar"
          variant="ghost"
          style={{ color: "var(--status-online)" }}
          data-huddle-leave=""
          aria-label={activeIntl().formatMessage(messages.leave)}
          title={activeIntl().formatMessage(messages.leave)}
          icon={
            <span className={styles.leaveGlyph} aria-hidden="true">
              <HeadphonesIcon size={16} className={styles.headphonesGlyph} />
              <PhoneDisconnectIcon
                size={16}
                className={styles.disconnectGlyph}
              />
            </span>
          }
          onClick={() => {
            if (current()) void huddles.leave();
          }}
        />
        <span className={styles.launcherDivider} aria-hidden="true" />
        <MenuRoot
          onOpenChange={(open) => {
            if (open) {
              setCopied(false);
              setError(false);
            }
          }}
        >
          <MenuTrigger
            render={
              <IconButton
                size="toolbar"
                variant="ghost"
                style={{ color: "var(--status-online)" }}
                ref={trigger}
                aria-label={activeIntl().formatMessage(messages.options)}
                icon={<CaretDownIcon size={16} aria-hidden="true" />}
              />
            }
          />
          <MenuPopup align="end" size="compact">
            <MenuItem
              disabled={!canInvite}
              onClick={() => {
                if (current()) setMembersOpen(true);
              }}
            >
              <MenuIcon>
                <UsersIcon size={16} />
              </MenuIcon>
              {activeIntl().formatMessage(messages.addSomeone)}
            </MenuItem>
            <MenuItem
              closeOnClick={false}
              onClick={async () => {
                if (!current()) return;
                setError(false);
                try {
                  await writeClipboardText(link);
                  setCopied(true);
                } catch {
                  setError(true);
                }
              }}
            >
              <MenuIcon>
                <LinkIcon size={16} />
              </MenuIcon>
              {copied
                ? activeIntl().formatMessage(messages.copied)
                : activeIntl().formatMessage(messages.copy)}
            </MenuItem>
            {error && (
              <MenuNote role="alert">
                {activeIntl().formatMessage(messages.copyFailed, { link })}
              </MenuNote>
            )}
          </MenuPopup>
        </MenuRoot>
      </fieldset>
      {membersOpen && current() && canInvite && call.room && (
        <ChannelMembersDialog
          session={connection.session}
          channelId={call.room}
          title={activeIntl().formatMessage(messages.members)}
          description={activeIntl().formatMessage(messages.membersBody)}
          close={() => setMembersOpen(false)}
          trigger={trigger}
        />
      )}
    </>
  );
}
