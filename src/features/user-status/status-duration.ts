import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    hour1: { id: "status.duration.hour", defaultMessage: "1 hour" },
    hours8: { id: "status.duration.hours8", defaultMessage: "8 hours" },
    today: { id: "status.duration.today", defaultMessage: "Today" },
    week: { id: "status.duration.week", defaultMessage: "This week" },
    custom: { id: "status.duration.custom", defaultMessage: "Custom" },
    never: { id: "status.duration.never", defaultMessage: "Don’t clear" },
  }),
);
const DURATION_TEXT = {
  "3600": copy.hour1,
  "28800": copy.hours8,
  today: copy.today,
  week: copy.week,
  custom: copy.custom,
  never: copy.never,
} as const;

/** The duration choices, in menu order, with their text in the active language. */
export const statusDurations = () =>
  (["3600", "28800", "today", "week", "custom", "never"] as const).map(
    (value) =>
      [value, activeIntl().formatMessage(DURATION_TEXT[value])] as const,
  );

export function statusDeadline(duration: string, now: number) {
  const date = new Date(now * 1000);
  if (duration === "today") date.setHours(24, 0, 0, 0);
  else if (duration === "week") {
    date.setDate(date.getDate() + ((8 - date.getDay()) % 7 || 7));
    date.setHours(0, 0, 0, 0);
  } else return now + Number(duration);
  return Math.floor(date.getTime() / 1000);
}

/** Presets are not saved, so infer the one whose deadline is closest to the
 * saved expiry. Near 16:00 both "8 hours" and "Today" fall within tolerance;
 * at 16:00 exactly they end at the same midnight, as "This week" does on a
 * Sunday, and Today wins the tie. */
export function statusDuration(
  expiresAt: number | undefined,
  updatedAt: number,
) {
  if (expiresAt === undefined) return "never";
  let best: string = "custom";
  let bestDistance = 121;
  for (const value of ["3600", "28800", "today", "week", "custom", "never"]) {
    if (value === "custom" || value === "never") continue;
    const distance = Math.abs(statusDeadline(value, updatedAt) - expiresAt);
    if (
      distance < bestDistance ||
      (distance === bestDistance && value === "today" && best !== "custom")
    ) {
      best = value;
      bestDistance = distance;
    }
  }
  return best;
}
