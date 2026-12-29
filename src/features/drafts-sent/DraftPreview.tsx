import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ConversationChannel,
  ConversationComposer,
  ConversationThread,
  ConversationTimeline,
  useConversation,
} from "../conversation/Conversation";
import type { ConversationHostServices } from "../conversation/ConversationHost";
import type { ConversationExtensions } from "../conversation/contracts";
import {
  attachmentDraftCount,
  subscribeAttachmentDraftCounts,
} from "../messages/attachment-draft";
import { ChannelJoinNotice } from "../messages/ChannelJoinNotice";
import { MessageEditScope } from "../messages/MessageEditScope";
import { mentionDraft } from "../messages/mention-draft";
import type { RelaySession } from "../relay/session";
import type { ChannelSummary } from "../relay/contracts";
import { viewerMember } from "../relay/membership";
import { useChannelWindow } from "../relay/react";
import { flushPendingDraft } from "../messages/MessageComposer";
import { readView, viewRevision } from "../../shared/view-state";
import { writeClipboardText } from "../../shared/clipboard";
import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import {
  PanelHeader,
  PanelHeaderLabel,
} from "../../shared/design-system/ui/PanelHeader";
import { LoadingRegion } from "../../shared/design-system/ui/LoadingRegion";
import { EmptyState } from "../../shared/design-system/ui/EmptyState";
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  ChatCircleIcon,
  XIcon,
} from "../../shared/design-system/icons";
import type { Entry } from "./model";
import styles from "./DraftsSent.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    noText: {
      id: "draftsSent.preview.noText",
      defaultMessage: "This draft has no text to copy.",
    },
    copied: {
      id: "draftsSent.preview.copied",
      defaultMessage: "Draft text copied.",
    },
    copyFailed: {
      id: "draftsSent.preview.copyFailed",
      defaultMessage: "Could not copy the text. Try again.",
    },
    open: {
      id: "draftsSent.preview.open",
      defaultMessage: "Open conversation",
    },
    closeDraft: {
      id: "draftsSent.preview.closeDraft",
      defaultMessage: "Close draft preview",
    },
    closeSent: {
      id: "draftsSent.preview.closeSent",
      defaultMessage: "Close sent preview",
    },
    loading: {
      id: "draftsSent.preview.loading",
      defaultMessage: "Loading conversation…",
    },
    notAvailableReply: {
      id: "draftsSent.preview.notAvailableReply",
      defaultMessage:
        "This conversation is not available for replying right now.",
    },
    cantPost: {
      id: "draftsSent.preview.cantPost",
      defaultMessage:
        "You can’t post in {title} anymore. Your draft is still saved.",
    },
    notAvailable: {
      id: "draftsSent.preview.notAvailable",
      defaultMessage:
        "This conversation isn’t available right now. Your draft is still saved.",
    },
    copyText: {
      id: "draftsSent.preview.copyText",
      defaultMessage: "Copy text",
    },
    notFound: {
      id: "draftsSent.preview.notFound",
      defaultMessage:
        "The selected message could not be found in this conversation.",
    },
    loadFailed: {
      id: "draftsSent.preview.loadFailed",
      defaultMessage: "Could not load conversation.",
    },
    retry: {
      id: "draftsSent.preview.retry",
      defaultMessage: "Retry conversation",
    },
    noMessages: {
      id: "draftsSent.preview.noMessages",
      defaultMessage: "No messages yet",
    },
    startBelow: {
      id: "draftsSent.preview.startBelow",
      defaultMessage: "Start the conversation below.",
    },
    messageTo: {
      id: "draftsSent.preview.messageTo",
      defaultMessage: "Message {title}",
    },
  }),
);

export function DraftPreview({
  entry,
  mode = "draft",
  title,
  channel,
  loading = false,
  session,
  host,
  extensions,
  autoFocus,
  onClose,
  onOpen,
  onSaved,
}: {
  entry: Entry;
  mode?: "draft" | "sent";
  title: string;
  channel: ChannelSummary | undefined;
  loading?: boolean;
  session: RelaySession;
  host: ConversationHostServices;
  extensions?: ConversationExtensions | undefined;
  autoFocus: boolean;
  onClose(): void;
  onOpen(): void;
  onSaved(restoreFocus: boolean): void;
}) {
  const region = useRef<HTMLElement>(null);
  const [sent, setSent] = useState<string>();
  const sending = useRef<string | undefined>(undefined);
  const [received, setReceived] = useState<string>();
  const attachmentCount = useSyncExternalStore(
    useCallback(
      (notify) => subscribeAttachmentDraftCounts(session, notify),
      [session],
    ),
    () => attachmentDraftCount(session, `${session.scope}:${entry.id}`),
  );
  // Receipts include fast echoes already retired from the pending outbox.
  // Observe delivery only; the composer still owns saving and recovery.
  useEffect(() => {
    let live = true;
    const stop = session.outbox?.observeSend((event) => () => {
      if (live && sending.current === event.id) setReceived(event.id);
    });
    return () => {
      live = false;
      stop?.();
    };
  }, [session]);
  const [cleaned, setCleaned] = useState<{
    revision: string | null | undefined;
  }>();
  useEffect(() => {
    if (
      mode === "draft" &&
      cleaned &&
      sent &&
      received === sent &&
      attachmentCount === 0 &&
      flushPendingDraft(session.scope, entry.id) &&
      viewRevision(session.scope, entry.id) === cleaned.revision
    )
      onSaved(
        document.activeElement === document.body ||
          !!region.current?.contains(document.activeElement),
      );
  }, [
    cleaned,
    sent,
    received,
    session,
    entry.id,
    onSaved,
    mode,
    attachmentCount,
  ]);
  const sentMessage = (id: string) => {
    sending.current = id;
    setSent(id);
  };
  const draftSaved = () =>
    setCleaned({ revision: viewRevision(session.scope, entry.id) });
  const close = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [copyStatus, setCopyStatus] = useState("");
  const waiting =
    loading ||
    !!channel?.cached ||
    !!channel?.pending ||
    (!!channel && !channel.members && !channel.viewerMembership);
  const writable =
    channel &&
    !channel.cached &&
    !channel.pending &&
    !channel.archived &&
    !channel.readOnly &&
    !!session.viewer &&
    viewerMember(channel, session.viewer);
  const readable =
    channel && (channel.readOnly || viewerMember(channel, session.viewer));
  useEffect(() => {
    const narrow = !!back.current?.getClientRects().length;
    // Sent never autofocuses its composer; a narrow open hides the list row.
    if (autoFocus && writable && (mode === "draft" || !narrow)) return;
    if (region.current?.contains(document.activeElement)) return;
    (narrow ? back.current : close.current)?.focus();
  }, [autoFocus, writable, mode]);
  async function copy() {
    try {
      const text = mentionDraft(readView(session.scope, entry.id, "")).text;
      if (!text) {
        setCopyStatus(activeIntl().formatMessage(uiText.noText));
        return;
      }
      await writeClipboardText(text);
      setCopyStatus(activeIntl().formatMessage(uiText.copied));
    } catch {
      setCopyStatus(activeIntl().formatMessage(uiText.copyFailed));
    }
  }
  return (
    <section
      ref={region}
      className={styles.draftPreview}
      aria-label={`${mode === "draft" ? "Draft for" : "Sent message in"} ${title}`}
      onKeyDown={(event) => {
        if (
          event.key !== "Escape" ||
          event.defaultPrevented ||
          event.shiftKey ||
          event.nativeEvent.isComposing ||
          event.nativeEvent.keyCode === 229 ||
          !event.currentTarget.contains(event.target as Node)
        )
          return;
        event.stopPropagation();
        onClose();
      }}
    >
      <PanelHeader
        navigation={
          <span className={styles.draftBack}>
            <IconButton
              ref={back}
              size="sm"
              aria-label={mode === "draft" ? "Back to drafts" : "Back to sent"}
              icon={<ArrowLeftIcon size="1rem" />}
              onClick={onClose}
            />
          </span>
        }
        title={
          <PanelHeaderLabel
            title={`${title}${entry.threadRootId ? " · Thread" : ""}`}
          />
        }
        actions={
          <>
            <IconButton
              size="sm"
              aria-label={activeIntl().formatMessage(uiText.open)}
              title={activeIntl().formatMessage(uiText.open)}
              icon={<ArrowSquareOutIcon size="1rem" />}
              onClick={onOpen}
              disabled={!channel || channel.cached || channel.pending}
            />
            <span className={styles.draftClose}>
              <IconButton
                ref={close}
                size="sm"
                aria-label={
                  mode === "draft"
                    ? activeIntl().formatMessage(uiText.closeDraft)
                    : activeIntl().formatMessage(uiText.closeSent)
                }
                icon={<XIcon size="1rem" />}
                onClick={onClose}
              />
            </span>
          </>
        }
      />
      {waiting ? (
        <LoadingRegion
          pending
          label={activeIntl().formatMessage(uiText.loading)}
        >
          {null}
        </LoadingRegion>
      ) : channel && (writable || (mode === "sent" && readable)) ? (
        <ConversationChannel
          session={session}
          scope={session.scope}
          channel={channel}
          host={host}
          extensions={extensions}
          threadId={entry.subthreadId ?? entry.threadRootId}
          active={false}
        >
          {entry.threadRootId ? (
            <ConversationThread
              messageId={
                mode === "sent"
                  ? entry.id
                  : (entry.subthreadId ?? entry.threadRootId)
              }
              subthreadId={entry.subthreadId}
              sourceThreadId={
                entry.subthreadId ? entry.threadRootId : undefined
              }
              revealSelected={mode === "sent"}
              revealFocus={false}
              requireReadyRoot={mode === "draft"}
              autoFocus={autoFocus && mode === "draft"}
              onDraftSaved={draftSaved}
              onSend={sentMessage}
              active={mode === "sent"}
            />
          ) : (
            <DraftChannel
              title={title}
              target={mode === "sent" ? entry : undefined}
              channel={channel}
              writable={!!writable}
              autoFocus={autoFocus && mode === "draft"}
              onSaved={draftSaved}
              onSend={sentMessage}
            />
          )}
        </ConversationChannel>
      ) : (
        <div className={styles.draftUnavailable}>
          <p className="text-body-sm text-subtle">
            {mode === "sent"
              ? activeIntl().formatMessage(uiText.notAvailableReply)
              : channel
                ? activeIntl().formatMessage(uiText.cantPost, { title })
                : activeIntl().formatMessage(uiText.notAvailable)}
          </p>
          {mode === "draft" && (
            <Button size="sm" onClick={() => void copy()}>
              {activeIntl().formatMessage(uiText.copyText)}
            </Button>
          )}
          <p role="status" className="text-body-sm text-subtle">
            {copyStatus}
          </p>
        </div>
      )}
    </section>
  );
}

/** Borrows the shared channel reader, returning it to live history on exit. */
function DraftChannel({
  title,
  target,
  channel,
  writable,
  autoFocus,
  onSaved,
  onSend,
}: {
  title: string;
  target?: Entry | undefined;
  channel: ChannelSummary;
  writable: boolean;
  autoFocus: boolean;
  onSaved(): void;
  onSend(id: string): void;
}) {
  const { session, channelId } = useConversation();
  const channelWindow = useChannelWindow(session.channels, channelId);
  const [seekError, setSeekError] = useState(false);
  const [noticeHeight, setNoticeHeight] = useState(0);
  const [outgoing, setOutgoing] = useState<string>();
  const [reveal, setReveal] = useState<{
    messageId: string;
    signal: AbortSignal;
    focus: false;
  }>();
  useEffect(() => {
    if (!target) return;
    if (channelWindow.status !== "ready" || channelWindow.refreshing) return;
    const request = new AbortController();
    setSeekError(false);
    setReveal({
      messageId: outgoing ?? target.id,
      signal: request.signal,
      focus: false,
    });
    if (outgoing) {
      session.channels.attach?.(channelId);
      return () => request.abort();
    }
    void session.channels
      .seek?.(channelId, target.createdAt ?? 0, request.signal)
      .then(() => {
        if (!request.signal.aborted)
          setSeekError(
            !session.channels
              .window(channelId)
              .rows.some((row) => row.id === target.id),
          );
      })
      .catch(() => {
        if (!request.signal.aborted) setSeekError(true);
      });
    return () => {
      request.abort();
      session.channels.attach?.(channelId);
    };
  }, [
    session,
    channelId,
    target,
    outgoing,
    channelWindow.status,
    channelWindow.refreshing,
  ]);
  useEffect(() => {
    if (!target) session.channels.refresh?.(channelId);
  }, [session, channelId, target]);
  useEffect(() => {
    if (channelWindow.status === "idle") session.channels.ensure(channelId);
  }, [session, channelId, channelWindow.status]);
  return (
    <MessageEditScope>
      <div className={styles.draftConversation}>
        <div className={styles.draftHistory} data-reading-surface="">
          {seekError && (
            <p role="status" className={styles.sectionCopy}>
              {activeIntl().formatMessage(uiText.notFound)}
            </p>
          )}
          {!!channelWindow.rows.length && (
            <ConversationTimeline
              window={channelWindow}
              transient
              inlineTarget={reveal}
            />
          )}
          {channelWindow.status === "error" || channelWindow.error ? (
            <div className={styles.draftUnavailable}>
              <p role="alert" className="text-body-sm">
                {channelWindow.error ??
                  activeIntl().formatMessage(uiText.loadFailed)}
              </p>
              <Button
                size="sm"
                onClick={() => session.channels.refresh?.(channelId)}
              >
                {activeIntl().formatMessage(uiText.retry)}
              </Button>
            </div>
          ) : (
            !channelWindow.rows.length &&
            (channelWindow.status === "ready" ? (
              <EmptyState
                icon={<ChatCircleIcon />}
                title={activeIntl().formatMessage(uiText.noMessages)}
                description={activeIntl().formatMessage(uiText.startBelow)}
              />
            ) : (
              <LoadingRegion
                pending
                label={activeIntl().formatMessage(uiText.loading)}
              >
                {null}
              </LoadingRegion>
            ))
          )}
        </div>
        {!writable && (
          <div
            className={styles.channelNotice}
            style={{ height: noticeHeight }}
          >
            <ChannelJoinNotice
              channelId={channelId}
              ready={
                channelWindow.status === "ready" || !!channelWindow.rows.length
              }
              archived={!!channel.archived}
              guest={channel.viewerRole === "guest"}
              joinRole={channel.joinRole}
              place={channel.channelType === "solo" ? "chat" : "channel"}
              lifecycle={session.channelLifecycle}
              joinable={
                !!channel.readOnly &&
                (channel.channelType === "stream" ||
                  channel.channelType === "forum" ||
                  (channel.channelType === "solo" &&
                    channel.joinRole === "guest"))
              }
              onJoin={() => {}}
              onHeightChange={setNoticeHeight}
            />
          </div>
        )}
        {writable && (
          <ConversationComposer
            label={activeIntl().formatMessage(uiText.messageTo, { title })}
            autoFocus={autoFocus}
            onDraftSaved={onSaved}
            onSend={(id) => {
              setOutgoing(id);
              onSend(id);
            }}
          />
        )}
      </div>
    </MessageEditScope>
  );
}
