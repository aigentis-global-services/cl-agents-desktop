import { defineMessages } from "react-intl";
import { plain } from "../i18n/descriptors";
import { formatDate } from "../i18n/format";
import { activeIntl } from "../i18n/intl";

const text = plain(
  defineMessages({
    justNow: { id: "time.relative.justNow", defaultMessage: "just now" },
    minutes: {
      id: "time.relative.minutes",
      defaultMessage:
        "{count, plural, one {# minute ago} other {# minutes ago}}",
    },
    hours: {
      id: "time.relative.hours",
      defaultMessage: "{count, plural, one {# hour ago} other {# hours ago}}",
    },
    days: {
      id: "time.relative.days",
      defaultMessage: "{count, plural, one {# day ago} other {# days ago}}",
    },
    onDate: { id: "time.relative.onDate", defaultMessage: "on {date}" },
    shortNow: { id: "time.short.now", defaultMessage: "now" },
    shortMinutes: { id: "time.short.minutes", defaultMessage: "{count}m" },
    shortHours: { id: "time.short.hours", defaultMessage: "{count}h" },
    shortDays: { id: "time.short.days", defaultMessage: "{count}d" },
  }),
);

/** A date a week old or older; one outside the current year shows its year. */
const calendarDate = (unixSeconds: number, nowSeconds: number) => {
  const date = new Date(unixSeconds * 1000);
  return formatDate(date, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== new Date(nowSeconds * 1000).getFullYear() && {
      year: "numeric",
    }),
  });
};

/** Colmenis desktop's thread-summary recency ladder (dateFormatters.ts), plus the
 * year on a date outside the current year. */
export function relativeTimestamp(
  unixSeconds: number,
  nowSeconds = Date.now() / 1000,
) {
  const intl = activeIntl();
  const age = Math.max(0, nowSeconds - unixSeconds);
  if (age < 60) return intl.formatMessage(text.justNow);
  if (age < 3600)
    return intl.formatMessage(text.minutes, { count: Math.floor(age / 60) });
  if (age < 86400)
    return intl.formatMessage(text.hours, { count: Math.floor(age / 3600) });
  if (age < 604800)
    return intl.formatMessage(text.days, { count: Math.floor(age / 86400) });
  return intl.formatMessage(text.onDate, {
    date: calendarDate(unixSeconds, nowSeconds),
  });
}

/** The same ladder abbreviated for cards too narrow for it, such as the
 * sidebar's activity previews: "now", "5m", "3h", "2d", then the date. */
export function shortRelativeTimestamp(
  unixSeconds: number,
  nowSeconds = Date.now() / 1000,
) {
  const intl = activeIntl();
  const age = Math.max(0, nowSeconds - unixSeconds);
  if (age < 60) return intl.formatMessage(text.shortNow);
  if (age < 3600)
    return intl.formatMessage(text.shortMinutes, {
      count: Math.floor(age / 60),
    });
  if (age < 86400)
    return intl.formatMessage(text.shortHours, {
      count: Math.floor(age / 3600),
    });
  if (age < 604800)
    return intl.formatMessage(text.shortDays, {
      count: Math.floor(age / 86400),
    });
  return calendarDate(unixSeconds, nowSeconds);
}
