import type { Reminder, RemindersState } from "../../features/relay/reminders";
import { relativeTimestamp } from "../../shared/relative-timestamp";
import type { MessageDescriptor } from "react-intl";
import { formatDate } from "../../i18n/format";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    overdueG: { id: "reminders.groupOverdue", defaultMessage: "Overdue" },
    todayG: { id: "reminders.groupToday", defaultMessage: "Today" },
    upcomingG: { id: "reminders.groupUpcoming", defaultMessage: "Upcoming" },
    doneG: { id: "reminders.groupDone", defaultMessage: "Done" },
    in30: { id: "reminders.presetIn30", defaultMessage: "In 30 minutes" },
    in1h: { id: "reminders.presetIn1h", defaultMessage: "In 1 hour" },
    in3h: { id: "reminders.presetIn3h", defaultMessage: "In 3 hours" },
    tomorrow9: {
      id: "reminders.presetTomorrow",
      defaultMessage: "Tomorrow at 9am",
    },
    monday9: {
      id: "reminders.presetMonday",
      defaultMessage: "Next Monday at 9am",
    },
    overdue: { id: "reminders.overdueAgo", defaultMessage: "Overdue · {time}" },
    dueAt: {
      id: "reminders.dueAt",
      defaultMessage:
        "{kind, select, today {Today at {time}} tomorrow {Tomorrow at {time}} yesterday {Yesterday at {time}} other {{day} at {time}}}",
    },
    dueShort: {
      id: "reminders.dueShort",
      defaultMessage:
        "Due {kind, select, today {at {time}} tomorrow {tomorrow at {time}} yesterday {yesterday at {time}} other {{day} at {time}}}",
    },
    presetHint: { id: "reminders.presetHint", defaultMessage: "{day} {time}" },
  }),
);

export const nowSeconds = () => Math.floor(Date.now() / 1000);

/** A pending reminder whose due time has arrived. */
export const isDue = (reminder: Reminder, now: number) =>
  reminder.status === "pending" &&
  reminder.notBefore !== undefined &&
  reminder.notBefore <= now;

export const countDue = (reminders: readonly Reminder[], now: number) =>
  reminders.filter((reminder) => isDue(reminder, now)).length;

/**
 * Pending reminders that came due in `(watermark, now]`. The strict lower bound
 * keeps reminders already overdue at launch from notifying again.
 */
export const dueSince = (
  reminders: readonly Reminder[],
  watermark: number,
  now: number,
) =>
  reminders.filter(
    (reminder) => isDue(reminder, now) && (reminder.notBefore ?? 0) > watermark,
  );

/** setTimeout fires at once past 2^31-1 ms, so long delays are re-checked. */
export const MAX_DELAY_MS = 2 ** 31 - 1;

/** Milliseconds until the next pending reminder comes due, capped. */
export function nextDelay(reminders: readonly Reminder[], now: number) {
  let next: number | undefined;
  for (const { status, notBefore } of reminders)
    if (status === "pending" && notBefore !== undefined && notBefore > now)
      next = Math.min(next ?? notBefore, notBefore);
  return next === undefined
    ? undefined
    : Math.min((next - now) * 1000, MAX_DELAY_MS);
}

const pendingIds = new WeakMap<RemindersState, ReadonlySet<string>>();
/** Message ids with a pending reminder, derived once per reminders snapshot. */
export function pendingMessageIds(state: RemindersState) {
  let ids = pendingIds.get(state);
  if (!ids) {
    ids = new Set(
      state.reminders.flatMap((reminder) =>
        reminder.status === "pending" && reminder.target
          ? [reminder.target.eventId]
          : [],
      ),
    );
    pendingIds.set(state, ids);
  }
  return ids;
}

export type ReminderGroup = Readonly<{ label: string; reminders: Reminder[] }>;

/** Overdue, Today and Upcoming pending reminders, then Done newest first; cancelled is hidden. */
export function groupReminders(
  reminders: readonly Reminder[],
  now: number,
  endOfToday: number,
): ReminderGroup[] {
  const groups = { Overdue: [], Today: [], Upcoming: [], Done: [] } as Record<
    string,
    Reminder[]
  >;
  for (const reminder of reminders) {
    const at = reminder.notBefore;
    if (reminder.status === "done") groups.Done?.push(reminder);
    if (reminder.status !== "pending" || at === undefined) continue;
    const label =
      at <= now ? "Overdue" : at <= endOfToday ? "Today" : "Upcoming";
    groups[label]?.push(reminder);
  }
  return Object.entries(groups)
    .filter(([, list]) => list.length)
    .map(([label, list]) => ({
      label,
      reminders: list.sort((a, b) =>
        label === "Done"
          ? b.createdAt - a.createdAt
          : (a.notBefore ?? 0) - (b.notBefore ?? 0),
      ),
    }));
}

export function endOfToday() {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return Math.floor(end.getTime() / 1000);
}

/** The given day offset at 9am local, rolled forward a day if already past. */
function nextDayAt9am(dayOffset: number) {
  const now = new Date();
  const target = new Date(now);
  target.setDate(target.getDate() + dayOffset);
  target.setHours(9, 0, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return Math.floor(target.getTime() / 1000);
}

/** The text of a group's English `label`, which stays its key. */
export const groupTitle = (label: string) => {
  const message = {
    Overdue: messages.overdueG,
    Today: messages.todayG,
    Upcoming: messages.upcomingG,
    Done: messages.doneG,
  }[label as "Overdue" | "Today" | "Upcoming" | "Done"];
  return message ? activeIntl().formatMessage(message) : label;
};

/** `label` is the preset's stable English key; `message` is what people read. */
export type TimePreset = Readonly<{
  label: string;
  message: MessageDescriptor;
  at(): number;
}>;
export const TIME_PRESETS: readonly TimePreset[] = [
  {
    label: "In 30 minutes",
    message: messages.in30,
    at: () => nowSeconds() + 30 * 60,
  },
  {
    label: "In 1 hour",
    message: messages.in1h,
    at: () => nowSeconds() + 60 * 60,
  },
  {
    label: "In 3 hours",
    message: messages.in3h,
    at: () => nowSeconds() + 3 * 60 * 60,
  },
  {
    label: "Tomorrow at 9am",
    message: messages.tomorrow9,
    at: () => nextDayAt9am(1),
  },
  {
    label: "Next Monday at 9am",
    message: messages.monday9,
    at: () => nextDayAt9am((8 - new Date().getDay()) % 7 || 7),
  },
];

/** Today as local `YYYY-MM-DD`, for the custom date input. */
export function todayDateString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** A strictly future local date and time in unix seconds, or null. */
export function parseCustomDateTime(date: string, time: string) {
  if (!date || !time) return null;
  const at = Math.floor(new Date(`${date}T${time}`).getTime() / 1000);
  return Number.isNaN(at) || at <= nowSeconds() ? null : at;
}

/** True when the clock skipped the entered local time (a DST gap) and `at` moved. */
export const shiftedFrom = (time: string, at: number) =>
  new Date(at * 1000).toTimeString().slice(0, 5) !== time.slice(0, 5);

/** Relay-valid not_before values can exceed JavaScript's Date range. */
export const isDisplayable = (at: number) =>
  !Number.isNaN(new Date(at * 1000).getTime());

export const formatDue = (at: number) =>
  formatDate(at * 1000, { dateStyle: "medium", timeStyle: "short" });

/** Beta may store empty target fields; those reminders cannot open a message. */
export const navigableTarget = (reminder: Reminder) =>
  reminder.target?.channelId && reminder.target.eventId
    ? reminder.target
    : undefined;

const timeOf = (date: Date) =>
  formatDate(date, { hour: "numeric", minute: "2-digit" });

/** Slack-style due copy: relative when overdue, otherwise the day and time. */
export function dueLabel(at: number, now: number) {
  if (at <= now)
    return activeIntl().formatMessage(messages.overdue, {
      time: relativeTimestamp(at, now),
    });
  return dueDateLabel(at, now);
}

/** Original scheduled day and time, including dates that are already overdue. */
export function dueDateLabel(at: number, now: number) {
  return activeIntl().formatMessage(messages.dueAt, dueParts(at, now));
}

/** The same day and time as a short "Due …" caption. */
export function dueShortLabel(at: number, now: number) {
  return activeIntl().formatMessage(messages.dueShort, dueParts(at, now));
}

function dueParts(at: number, now: number) {
  const due = new Date(at * 1000);
  const today = new Date(now * 1000);
  const days = Math.round(
    (new Date(due).setHours(0, 0, 0, 0) -
      new Date(today).setHours(0, 0, 0, 0)) /
      86_400_000,
  );
  const kind =
    days === 0
      ? "today"
      : days === 1
        ? "tomorrow"
        : days === -1
          ? "yesterday"
          : "date";
  const day =
    days > 1 && days < 7
      ? formatDate(due, { weekday: "long" })
      : formatDate(due, {
          month: "short",
          day: "numeric",
          ...(due.getFullYear() !== today.getFullYear()
            ? { year: "numeric" }
            : {}),
        });
  return { kind, day, time: timeOf(due) };
}

/** Where a snooze preset lands: its time, with a short weekday unless today. */
export function presetHint(at: number, now: number) {
  const due = new Date(at * 1000);
  return due.toDateString() === new Date(now * 1000).toDateString()
    ? timeOf(due)
    : activeIntl().formatMessage(messages.presetHint, {
        day: formatDate(due, { weekday: "short" }),
        time: timeOf(due),
      });
}
