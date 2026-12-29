import { formatCompactNumber, formatUsd } from "../../i18n/format";
import type { Total } from "./stats";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    sessions: {
      id: "usage.sessionCount",
      defaultMessage:
        "{count, plural, one {{formatted} session} other {{formatted} sessions}}",
    },
    agents: {
      id: "usage.agentCount",
      defaultMessage:
        "{count, plural, one {{formatted} agent} other {{formatted} agents}}",
    },
    unavailable: { id: "usage.unavailable", defaultMessage: "Unavailable" },
    partialCost: {
      id: "usage.partialCost",
      defaultMessage: "{amount} · partial",
    },
  }),
);

/** USD to the cent; a nonzero amount under a cent as such. */
export const cost = (usd: number) =>
  usd > 0 && usd < 0.005 ? `<${formatUsd(0.01)}` : formatUsd(usd);
export const percent = (share: number) => `${Math.round(share * 100)}%`;
/** A count in compact form, e.g. 12.4M, with `noun` pluralized. */
export function count(value: number, noun?: "session" | "agent") {
  const formatted = formatCompactNumber(value);
  if (!noun) return formatted;
  return activeIntl().formatMessage(
    noun === "session" ? messages.sessions : messages.agents,
    { count: value, formatted },
  );
}
/** A cost total as text: `Unavailable` when unknown, marked when partial. */
export const costText = (total: Total) =>
  total.value === undefined
    ? activeIntl().formatMessage(messages.unavailable)
    : total.partial
      ? activeIntl().formatMessage(messages.partialCost, {
          amount: cost(total.value),
        })
      : cost(total.value);
/** A total's known value in `format`; `Unavailable` when none was known. */
export const amount = (total: Total, format: (value: number) => string) =>
  total.value === undefined
    ? activeIntl().formatMessage(messages.unavailable)
    : format(total.value);
