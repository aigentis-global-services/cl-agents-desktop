import { IconButton } from "../../shared/design-system/ui/IconButton";
import { useState, useSyncExternalStore, type RefObject } from "react";
import type { RelaySession } from "../relay/session";
import type { ConversationExtensions } from "../conversation/contracts";
import { ReactionTool } from "../conversation/ReactionTool";
import { mediaTimeReply } from "./media-timecode";
import styles from "./VideoPlayer.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    failed: {
      id: "messages.videoReactions.failed",
      defaultMessage: "Could not post reaction.",
    },
    label: {
      id: "messages.videoReactions.label",
      defaultMessage: "React at current frame",
    },
    emoji: {
      id: "messages.videoReactions.emoji",
      defaultMessage: "React {emoji} at current frame",
    },
  }),
);

/** Quick review reactions are timecoded comments, using the existing reply writer. */
export function VideoReviewReactions({
  session,
  scope,
  channelId,
  rootId,
  replyParentId,
  mediaTargetUrl,
  videoRef,
  extensions,
}: {
  session: RelaySession;
  scope: string;
  channelId: string;
  rootId: string;
  replyParentId: string;
  mediaTargetUrl: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  extensions?: ConversationExtensions | undefined;
}) {
  const channels = useSyncExternalStore(
    session.channels.subscribeList,
    session.channels.list,
    session.channels.list,
  );
  const disabled = !channels.channels.some(
    (channel) => channel.id === channelId && !channel.readOnly,
  );
  const [error, setError] = useState<string>();
  const select = (emoji: string) => {
    if (disabled) return false;
    try {
      videoRef.current?.pause();
      session.messages.reply(
        channelId,
        rootId,
        mediaTimeReply(videoRef.current?.currentTime ?? 0, emoji),
        [],
        [],
        replyParentId,
        [],
        {},
        mediaTargetUrl,
      );
      setError(undefined);
      return true;
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : activeIntl().formatMessage(uiText.failed),
      );
      return false;
    }
  };
  return (
    <div className={styles.reactions} data-review-chrome="">
      <fieldset aria-label={activeIntl().formatMessage(uiText.label)}>
        {["😂", "😍", "😮", "🙌", "👍", "👎"].map((emoji) => (
          <IconButton
            size="sm"
            key={emoji}
            disabled={disabled}
            aria-label={activeIntl().formatMessage(uiText.emoji, { emoji })}
            onClick={() => select(emoji)}
            icon={
              <span
                className={`${styles.reactionEmoji}${emoji === "🙌" ? ` ${styles.raisedHandsEmoji}` : ""}`}
                aria-hidden="true"
              >
                {emoji}
              </span>
            }
          />
        ))}
        {extensions && (
          <ReactionTool
            registry={extensions.tools}
            session={session}
            scope={scope}
            messageId={rootId}
            disabled={disabled}
            select={select}
            showDelivery={false}
          />
        )}
      </fieldset>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
