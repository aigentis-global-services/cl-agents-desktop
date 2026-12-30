import {
  timerSpent,
  timerState,
  type TimerState,
} from "../../features/agents/attention";
import { formatItemTimestamp } from "../../shared/datetime";
import { relativeTimestamp } from "../../shared/relative-timestamp";
import {
  ChatCircleIcon,
  LockIcon,
  HashIcon,
} from "../../shared/design-system/icons";
import type { Watch } from "./model";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    hours: { id: "watching.intervalHours", defaultMessage: "{count}h" },
    minutes: { id: "watching.intervalMinutes", defaultMessage: "{count}m" },
    seconds: { id: "watching.intervalSeconds", defaultMessage: "{count}s" },
    once: {
      id: "watching.once",
      defaultMessage:
        "Once · {kind, select, overdue {overdue since {at}} at {{at}} expires {expires before it runs} other {date out of range}}",
    },
    every: {
      id: "watching.every",
      defaultMessage:
        "Every {interval}{hasRuns, select, yes { · {runs} runs} other {}}{upcoming, select, overdue { · overdue since {at}} next { · next {at}} other {}}",
    },
    messages: { id: "watching.messages", defaultMessage: "Messages" },
  }),
);

export const title = (id: string) =>
  id
    .replace(/^interest\//, "")
    .replace(
      /-(?:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|[a-f0-9]{32,64})$/i,
      "",
    )
    .replace(/[-_]+/g, " ");
export const recentMessages = (output: string) =>
  output.replace(
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z) · ([^\n]+)\n/gm,
    (_header, timestamp: string, author: string) =>
      `${relativeTimestamp(Date.parse(timestamp) / 1000)}${/^[a-f0-9]{64}$/i.test(author) ? "" : ` · ${author}`}\n`,
  );
export function heading(value: string) {
  return {
    text: value
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/^#+\s*/, "")
      .replace(/\*\*|__|`/g, "")
      .trim(),
    url: /\]\((https:\/\/[^)\s]+)\)/.exec(value)?.[1],
  };
}
export function describe(
  watch: Watch,
  now = Date.now() / 1000,
  saved?: TimerState,
  /** Its Interest is paused, so the runner skips it. */
  paused = false,
) {
  if (watch.type === "timer") {
    // The runner's saved state while it describes this schedule: after a late
    // run, an edit or a rearm, only it knows when the timer runs next.
    const state = timerState(watch, saved, now);
    const spent = timerSpent(watch, state, now);
    const interval =
      watch.interval_secs % 3600 === 0
        ? activeIntl().formatMessage(messages.hours, {
            count: watch.interval_secs / 3600,
          })
        : watch.interval_secs % 60 === 0
          ? activeIntl().formatMessage(messages.minutes, {
              count: watch.interval_secs / 60,
            })
          : activeIntl().formatMessage(messages.seconds, {
              count: watch.interval_secs,
            });
    // `watch_rearm` accepts times past what Date can hold, which cannot be
    // formatted; such a run never comes.
    const when = (at: number) =>
      Number.isNaN(new Date(at * 1000).getTime())
        ? undefined
        : formatItemTimestamp(at, { withTime: true, nowSeconds: now });
    // A run due at or after the deadline never starts; nor does a paused one.
    const fires = watch.expires_at === null || state.nextDue < watch.expires_at;
    const runnable = watch.enabled && !paused && !spent && fires;
    // The runner keeps a missed run's deadline while its Interest is busy or
    // its channel is not joined, so a past deadline reads as overdue.
    const nextAt = when(state.nextDue);
    const overdue = runnable && state.nextDue <= now;
    // A one-shot shows the runner's deadline until it runs, since an interval
    // edit keeps that deadline, then its configured time as a record.
    const recorded = spent
      ? when(watch.armed_at + watch.interval_secs)
      : undefined;
    const onceKind = spent
      ? recorded
        ? "at"
        : "none"
      : fires
        ? nextAt
          ? overdue
            ? "overdue"
            : "at"
          : "none"
        : "expires";
    const schedule =
      watch.max_occurrences === 1
        ? activeIntl().formatMessage(messages.once, {
            kind: onceKind,
            at: spent ? recorded : nextAt,
          })
        : activeIntl().formatMessage(messages.every, {
            interval,
            hasRuns: watch.max_occurrences === null ? "no" : "yes",
            runs: watch.max_occurrences ?? 0,
            upcoming:
              runnable && nextAt ? (overdue ? "overdue" : "next") : "none",
            at: nextAt ?? "",
          });
    return { title: schedule, spent };
  }
  if (watch.type === "source")
    return {
      title: watch.name || watch.provider,
    };
  return {
    title: watch.name || activeIntl().formatMessage(messages.messages),
  };
}
export type Channel = {
  id: string;
  name: string;
  channelType?: string;
  private?: true;
};
/** Matches the sidebar: chats and DMs, private channels, then ordinary channels. */
export const channelIcon = (channel?: Channel) =>
  channel?.channelType === "solo" || channel?.channelType === "dm"
    ? ChatCircleIcon
    : channel?.private
      ? LockIcon
      : HashIcon;
