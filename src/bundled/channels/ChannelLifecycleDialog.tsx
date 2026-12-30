import { m, t } from "./messages";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import {
  ChannelLifecycleUnconfirmed,
  type ChannelLifecycleCapability,
} from "../../features/relay/channel-lifecycle";
import type { ChannelLifecycleAction } from "../../features/relay/channel-lifecycle-protocol";
import { ApiPaused } from "../../features/relay/http-admission";
import { Dialog, type DialogProps } from "../../shared/design-system/ui/Dialog";
import {
  ToastNotice,
  useToastNotification,
} from "../../shared/design-system/ui/Toast";

export type LifecycleNoun = "channel" | "chat";

/** Solo chats are channels on the relay; people should read them as chats. */
export const lifecycleNoun = (
  channel: Readonly<{ channelType?: string | undefined }> | undefined,
): LifecycleNoun => (channel?.channelType === "solo" ? "chat" : "channel");

const details = {
  channel: {
    archive: m["lifecycle.detail.channel.archive"],
    unarchive: m["lifecycle.detail.channel.unarchive"],
    delete: m["lifecycle.detail.channel.delete"],
    leave: m["lifecycle.detail.channel.leave"],
  },
  chat: {
    archive: m["lifecycle.detail.chat.archive"],
    unarchive: m["lifecycle.detail.chat.unarchive"],
    delete: m["lifecycle.detail.chat.delete"],
    leave: m["lifecycle.detail.chat.leave"],
  },
} as const;

const titles = {
  archive: m["lifecycle.title.archive"],
  unarchive: m["lifecycle.title.unarchive"],
  delete: m["lifecycle.title.delete"],
  leave: m["lifecycle.title.leave"],
} as const;
const pendings = {
  archive: m["lifecycle.pending.archive"],
  unarchive: m["lifecycle.pending.unarchive"],
  delete: m["lifecycle.pending.delete"],
  leave: m["lifecycle.pending.leave"],
} as const;
const dones = {
  archive: m["lifecycle.done.archive"],
  unarchive: m["lifecycle.done.unarchive"],
  delete: m["lifecycle.done.delete"],
  leave: m["lifecycle.done.leave"],
} as const;

function copyFor(action: ChannelLifecycleAction, noun: LifecycleNoun) {
  if (action === "hide")
    return {
      pending: t(m["lifecycle.pending.hide"]),
      done: t(m["lifecycle.done.hide"]),
      title: t(m["lifecycle.title.hide"]),
      detail: t(m["lifecycle.detail.hide"]),
    };
  return {
    pending: t(pendings[action], { noun }),
    done: t(dones[action], { noun }),
    title: t(titles[action], { noun }),
    detail: t(details[noun][action]),
  };
}

// Enter confirms unarchive and hide. Archive affects everyone, so it starts on
// Cancel while retaining the action's prominent treatment.
const reversible = new Set<ChannelLifecycleAction>(["unarchive", "hide"]);

function wait(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  if (seconds < 60) return t(m["lifecycle.waitSeconds"], { count: seconds });
  return t(m["lifecycle.waitMinutes"], { count: Math.ceil(seconds / 60) });
}

export function ChannelLifecycleDialog({
  channelId,
  channelName,
  noun = "channel",
  action,
  lifecycle,
  close,
  completed,
  onSubmit,
  failed,
  finalFocus,
  confirmed = false,
  undo,
  autoJoin = false,
}: {
  channelId: string;
  channelName: string;
  noun?: LifecycleNoun;
  action: ChannelLifecycleAction;
  lifecycle: ChannelLifecycleCapability;
  close(): void;
  completed(): void;
  onSubmit?(): void;
  finalFocus?: DialogProps["finalFocus"];
  /** `unconfirmed`: the relay may have applied it anyway
   * (`ChannelLifecycleUnconfirmed`). */
  failed?(title: string, message: string, unconfirmed: boolean): void;
  /** Already chosen without a dialog, as Undo is: run it on mount. */
  confirmed?: boolean;
  /** Offered from an immediate archive's result toast. */
  undo?(): void;
  /** A starter channel: the relay keeps the flag while archived. */
  autoJoin?: boolean;
}) {
  const callbacks = useRef({ completed, failed });
  useLayoutEffect(() => {
    callbacks.current = { completed, failed };
  });
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const confirms = reversible.has(action);
  const copy = copyFor(action, noun);
  // The switch is hidden while archived, and Unarchive applies the flag again.
  const description =
    action === "archive" && autoJoin
      ? t(m["lifecycle.starterDetail"], { detail: copy.detail })
      : copy.detail;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // A paused delete keeps its confirmation, with Retry once the pause ends.
  const [pausedUntil, setPausedUntil] = useState<number>();
  const [now, setNow] = useState(0);
  const cooldown =
    pausedUntil === undefined ? 0 : Math.max(0, pausedUntil - now);
  useEffect(() => {
    if (pausedUntil === undefined || !cooldown) return;
    // Tick on whole-second boundaries, measured from the admission lane's
    // monotonic clock rather than this render, so a late tick stays exact.
    // Whole-millisecond delays let a coarse clock advance, so each tick re-renders.
    const left = pausedUntil - performance.now();
    const timer = setTimeout(
      () => setNow(performance.now()),
      left > 0 ? Math.ceil(left % 1000) || 1000 : 0,
    );
    return () => clearTimeout(timer);
  }, [pausedUntil, cooldown]);
  const notify = useToastNotification();
  const operation = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    return () => {
      operation.current?.abort();
    };
  }, []);
  // Archiving a chat is undoable from its result toast, so it skips
  // confirmation; channels archive for everyone and still confirm. Undo was
  // chosen from that toast, so it runs at once too.
  // Deferring the start lets a development StrictMode remount cancel it.
  const immediate = confirmed || (action === "archive" && noun === "chat");
  // biome-ignore lint/correctness/useExhaustiveDependencies: start once per mounted archive request.
  useEffect(() => {
    if (!immediate) return;
    const timer = setTimeout(() => void submit());
    return () => clearTimeout(timer);
  }, []);
  // Without a confirmation to dismiss, a fast archive needs no progress
  // feedback: the result toast follows. Announce only a slow write.
  const [slow, setSlow] = useState(!immediate);
  useEffect(() => {
    if (!immediate || !busy) return;
    const timer = setTimeout(() => setSlow(true), 1000);
    return () => clearTimeout(timer);
  }, [immediate, busy]);
  const submit = async () => {
    if (operation.current || error || cooldown) return;
    const controller = new AbortController();
    operation.current = controller;
    onSubmit?.();
    setBusy(true);
    setError("");
    setPausedUntil(undefined);
    try {
      await lifecycle.run(action, channelId, controller.signal);
      if (!controller.signal.aborted) {
        notify(
          t(m["lifecycle.titleWithName"], {
            title: copy.done,
            name: channelName,
          }),
          "success",
          immediate && action === "archive" && undo
            ? { label: t(m["common.undo"]), onClick: undo, timeout: 3000 }
            : undefined,
        );
        callbacks.current.completed();
      }
    } catch (error) {
      if (
        !controller.signal.aborted &&
        action === "delete" &&
        !immediate &&
        error instanceof ApiPaused
      ) {
        // Admission refused it before sending, and `run` wraps anything after
        // publication, so a bare pause proves nothing was sent.
        const at = performance.now();
        setNow(at);
        setPausedUntil(at + (error.retryAfterMs ?? 0));
      } else if (!controller.signal.aborted) {
        const message = error instanceof Error ? error.message : String(error);
        if (callbacks.current.failed)
          callbacks.current.failed(
            t(m["lifecycle.failedTitle"], { title: copy.title }),
            message,
            error instanceof ChannelLifecycleUnconfirmed,
          );
        else setError(message);
      }
    } finally {
      operation.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  };
  // Keep the owner mounted while closing the modal, so shared focus restoration
  // runs and the caller's duplicate gate remains held until the result settles.
  return (
    <>
      {((busy && slow) || error) && (
        <ToastNotice
          title={
            busy
              ? copy.pending
              : t(m["lifecycle.failedTitle"], { title: copy.title })
          }
          description={busy ? channelName : error}
          tone={busy ? "info" : "error"}
          {...(!busy && { onDismiss: close })}
        />
      )}
      <Dialog
        size="compact"
        open={!immediate && !busy && !error}
        dismissOnOutsideClick
        initialFocus={confirms ? confirm : cancel}
        // Cancellation remains sidebar-owned; submission returns to the trigger.
        finalFocus={busy || error ? finalFocus : false}
        onOpenChange={(open) => {
          if (!open) close();
        }}
        title={
          action === "delete"
            ? t(m["lifecycle.deleteTitle"], { name: channelName })
            : t(m["lifecycle.titleWithName"], {
                title: copy.title,
                name: channelName,
              })
        }
        description={
          pausedUntil === undefined
            ? description
            : t(m["lifecycle.paused"], {
                description,
                cooldown: cooldown ? "active" : "over",
                wait: wait(cooldown),
              })
        }
        actions={
          <>
            <Button ref={cancel} type="button" onClick={close}>
              {t(m["common.cancel"])}
            </Button>
            <Button
              type="button"
              ref={confirm}
              variant={
                action === "delete"
                  ? "destructive"
                  : action === "archive" || confirms
                    ? "prominent"
                    : "subtle"
              }
              disabled={cooldown > 0}
              focusableWhenDisabled
              onClick={() => void submit()}
            >
              {pausedUntil === undefined ? copy.title : t(m["common.retry"])}
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </>
  );
}
