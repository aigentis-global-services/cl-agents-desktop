import { useHuddleRequestFocus } from "./useHuddleRequestFocus";
import { HuddleAudioSettings } from "./HuddleAudioSettings";
import { LayoutGroup } from "motion/react";
import { useId } from "react";
import { formatPublicKey } from "../../shared/identity/public-key";
import { useState, useSyncExternalStore } from "react";
import type { RelayData } from "../../features/relay/service";
import { HuddleAvatarStack } from "./HuddleAvatarStack";
import type { HuddleWindow } from "../../features/huddle/window";
import type { Huddles } from "../../features/huddle/service";
import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import {
  MicrophoneIcon,
  MicrophoneSlashIcon,
} from "../../shared/design-system/icons";
import styles from "./Huddles.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    audioUnavailable: {
      id: "huddles.audioUnavailableTitle",
      defaultMessage: "Huddle audio unavailable",
    },
    connectFailed: {
      id: "huddles.connectFailedTitle",
      defaultMessage: "Couldn’t connect to Huddle",
    },
    audioUnavailableBody: {
      id: "huddles.audioUnavailableBody",
      defaultMessage:
        "Huddle audio isn’t available on this server. A relay administrator needs to check its configuration.",
    },
    connectFailedBody: {
      id: "huddles.connectFailedBody",
      defaultMessage: "{error} Try the headphone button again.",
    },
    connectionFailed: {
      id: "huddles.connectionFailed",
      defaultMessage: "The connection failed.",
    },
    dismissError: {
      id: "huddles.dismissError",
      defaultMessage: "Dismiss Huddle error",
    },
    someone: { id: "huddles.someone", defaultMessage: "Someone" },
    request: { id: "huddles.request", defaultMessage: "Huddle request" },
    openRequest: {
      id: "huddles.openRequest",
      defaultMessage: "Open Huddle request",
    },
    calling: {
      id: "huddles.callerCalling",
      defaultMessage: "{caller} calling",
    },
    join: { id: "huddles.join", defaultMessage: "Join" },
    cancel: { id: "huddles.cancel", defaultMessage: "Cancel" },
    decline: { id: "huddles.decline", defaultMessage: "Decline" },
    connectingLabel: {
      id: "huddles.connectingAria",
      defaultMessage: "Connecting to Huddle",
    },
    connecting: {
      id: "huddles.connecting",
      defaultMessage: "Connecting to Huddle…",
    },
    voiceStopped: {
      id: "huddles.agentVoiceStopped",
      defaultMessage: "Agent voice stopped",
    },
    dismissVoice: {
      id: "huddles.dismissVoiceError",
      defaultMessage: "Dismiss agent voice error",
    },
    updateFailed: {
      id: "huddles.updateFailedTitle",
      defaultMessage: "Couldn’t update Huddle",
    },
    dismissWindow: {
      id: "huddles.dismissWindowError",
      defaultMessage: "Dismiss Huddle window error",
    },
    active: { id: "huddles.active", defaultMessage: "Active Huddle" },
    openWindowFor: {
      id: "huddles.openWindowFor",
      defaultMessage: "Open Huddle window for {name}",
    },
    conversation: {
      id: "huddles.conversationFallback",
      defaultMessage: "conversation",
    },
    openWindow: {
      id: "huddles.openWindow",
      defaultMessage: "Open Huddle window",
    },
    mute: { id: "huddles.mute", defaultMessage: "Mute" },
    unmute: { id: "huddles.unmute", defaultMessage: "Unmute" },
    leave: { id: "huddles.leave", defaultMessage: "Leave huddle" },
    leaveShort: { id: "huddles.leaveShort", defaultMessage: "Leave" },
    openWindowFailed: {
      id: "huddles.openWindowFailed",
      defaultMessage: "Couldn’t open Huddle window. Try again.",
    },
  }),
);

export function HuddleWaveform({
  level = 0,
  muted = false,
}: {
  level?: number;
  muted?: boolean;
}) {
  return (
    <span className={styles.waveform} data-muted={muted} aria-hidden="true">
      {[0.4, 0.75, 1, 0.6, 0.35].map((weight, i) => (
        <span
          key={weight}
          style={{
            height: `${3 + (muted ? 0 : level * weight * 17 + (i % 2) * 2)}px`,
          }}
        />
      ))}
    </span>
  );
}
export function HuddleCapsule(props: {
  huddles: Huddles;
  relay: RelayData;
  companion: HuddleWindow;
}) {
  return (
    <LayoutGroup id={useId()}>
      <HuddleCapsuleContent {...props} />
    </LayoutGroup>
  );
}
function HuddleCapsuleContent({
  huddles,
  relay,
  companion,
}: {
  huddles: Huddles;
  relay: RelayData;
  companion: HuddleWindow;
}) {
  const call = useSyncExternalStore(huddles.subscribe, huddles.snapshot);
  const { session } = useSyncExternalStore(relay.subscribe, relay.snapshot);
  const profiles = useSyncExternalStore(
    session.profiles.subscribe,
    session.profiles.snapshot,
  );
  const presentation = useSyncExternalStore(
    companion.subscribe,
    companion.snapshot,
  );
  const [error, setError] = useState<string>();
  const focus = useHuddleRequestFocus(call.phase === "connected", call.error);
  const audioUnavailable = call.error
    ?.toLowerCase()
    .includes("huddle audio unavailable in this deployment");
  if (call.phase === "error")
    return (
      <ToastNotice
        title={
          audioUnavailable
            ? activeIntl().formatMessage(messages.audioUnavailable)
            : activeIntl().formatMessage(messages.connectFailed)
        }
        description={
          audioUnavailable
            ? activeIntl().formatMessage(messages.audioUnavailableBody)
            : activeIntl().formatMessage(messages.connectFailedBody, {
                error:
                  call.error ||
                  activeIntl().formatMessage(messages.connectionFailed),
              })
        }
        closeLabel={activeIntl().formatMessage(messages.dismissError)}
        onDismiss={() => void huddles.leave()}
      />
    );
  if (
    (call.phase === "incoming" ||
      (call.phase === "connecting" && call.requester)) &&
    call.destination &&
    call.room
  ) {
    const { destination, room } = call;
    const caller =
      profiles.get(call.requester ?? "")?.name ||
      formatPublicKey(call.requester ?? "") ||
      activeIntl().formatMessage(messages.someone);
    return (
      <fieldset
        id="huddle-capsule"
        tabIndex={-1}
        className={`${styles.capsule} glass-primary`}
        ref={focus.requestRef}
        aria-label={activeIntl().formatMessage(messages.request)}
      >
        <Button
          size="sm"
          variant="ghost"
          aria-label={activeIntl().formatMessage(messages.openRequest)}
          style={{ padding: "var(--space-1)" }}
          onClick={() => {
            void companion.open().catch(() => {});
          }}
        >
          <span className={styles.capsuleContent}>
            <HuddleAvatarStack
              thinking={call.thinking}
              speakers={call.speakers}
              participants={call.participants}
              relay={relay}
              transition
            />
            <span className={styles.callerName}>
              {activeIntl().formatMessage(messages.calling, {
                caller: Array.from(caller).slice(0, 80).join(""),
              })}
            </span>
          </span>
        </Button>
        {call.error && (
          <span role="alert" className="text-caption text-danger">
            {call.error}
          </span>
        )}
        <span className={styles.requestCompactActions}>
          <Button
            size="sm"
            variant="subtle"
            data-huddle-join=""
            disabled={call.phase === "connecting"}
            onClick={() => {
              focus.cancel.current?.focus({ preventScroll: true });
              void huddles.join(destination, room);
            }}
          >
            {activeIntl().formatMessage(messages.join)}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            ref={focus.cancel}
            onClick={() => {
              void huddles.leave();
            }}
          >
            {call.phase === "connecting"
              ? activeIntl().formatMessage(messages.cancel)
              : activeIntl().formatMessage(messages.decline)}
          </Button>
        </span>
      </fieldset>
    );
  }
  if (call.phase === "connecting")
    return (
      <fieldset
        id="huddle-capsule"
        tabIndex={-1}
        className={`${styles.capsule} glass-primary`}
        ref={focus.requestRef}
        aria-label={activeIntl().formatMessage(messages.connectingLabel)}
      >
        <span className={styles.callerName}>
          {activeIntl().formatMessage(messages.connecting)}
        </span>
        <Button
          size="sm"
          variant="destructive"
          ref={focus.cancel}
          onClick={() => void huddles.leave()}
        >
          {activeIntl().formatMessage(messages.cancel)}
        </Button>
      </fieldset>
    );
  if (call.phase !== "connected") return null;
  return (
    <div className={styles.capsuleWrap}>
      {call.error && (
        <ToastNotice
          title={activeIntl().formatMessage(messages.voiceStopped)}
          description={call.error}
          closeLabel={activeIntl().formatMessage(messages.dismissVoice)}
          onDismiss={() => {
            if (call.id) huddles.voiceError(call.id);
          }}
        />
      )}
      {presentation.error && (
        <ToastNotice
          title={activeIntl().formatMessage(messages.updateFailed)}
          description={presentation.error}
          closeLabel={activeIntl().formatMessage(messages.dismissWindow)}
          onDismiss={companion.dismissError}
        />
      )}
      <fieldset
        id="huddle-capsule"
        tabIndex={-1}
        className={`${styles.capsule} glass-primary`}
        aria-label={activeIntl().formatMessage(messages.active)}
      >
        <Button
          variant="ghost"
          size="sm"
          style={{ padding: "var(--space-1)", paddingLeft: "var(--space-2)" }}
          aria-label={activeIntl().formatMessage(messages.openWindowFor, {
            name:
              call.destination?.channelName ??
              activeIntl().formatMessage(messages.conversation),
          })}
          title={activeIntl().formatMessage(messages.openWindow)}
          onClick={() => {
            setError(undefined);
            void companion.open().catch((e) => setError(String(e)));
          }}
        >
          <span className={styles.capsuleContent}>
            <HuddleWaveform level={call.level ?? 0} muted={call.muted} />
            <HuddleAvatarStack
              thinking={call.thinking}
              speakers={call.speakers}
              participants={call.participants}
              relay={relay}
              transition
            />
          </span>
        </Button>
        <IconButton
          hint="familiar"
          size="toolbar"
          variant="ghost"
          ref={focus.mute}
          aria-label={
            call.muted
              ? activeIntl().formatMessage(messages.unmute)
              : activeIntl().formatMessage(messages.mute)
          }
          title={
            call.muted
              ? activeIntl().formatMessage(messages.unmute)
              : activeIntl().formatMessage(messages.mute)
          }
          aria-pressed={call.muted}
          onClick={() => huddles.mute()}
          icon={
            call.muted ? (
              <MicrophoneSlashIcon size={16} />
            ) : (
              <MicrophoneIcon size={16} />
            )
          }
        />
        <HuddleAudioSettings
          compact
          state={call.audioSettings}
          refresh={huddles.refreshAudioSettings}
          select={huddles.selectAudioDevice}
        />
        <span className={styles.capsuleDivider} aria-hidden="true" />
        <Button
          size="sm"
          variant="destructive"
          data-huddle-leave=""
          style={{ alignSelf: "stretch" }}
          aria-label={activeIntl().formatMessage(messages.leave)}
          onClick={() => void huddles.leave()}
        >
          {activeIntl().formatMessage(messages.leaveShort)}
        </Button>
      </fieldset>
      {(error || presentation.failed) && (
        <span role="alert" className={styles.capsuleError}>
          {activeIntl().formatMessage(messages.openWindowFailed)}
        </span>
      )}
    </div>
  );
}
