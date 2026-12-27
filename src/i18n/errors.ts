import type { IntlShape } from "@formatjs/intl";
import { defineMessages } from "react-intl";
import { plain } from "./descriptors";

/** The text people see for a server error. The server's `error.code`,
 * and `error.reason` when present, are the stable API; the wording lives here.
 * Keys are `code` or `code.reason`; the catalog ids are `errors.<key>`. Add
 * an entry per code and reason the contract documents for people. */
const messages = plain(
  defineMessages({
    "authorization_denied.agent_creation": {
      id: "errors.authorization_denied.agent_creation",
      defaultMessage:
        "You don’t have permission to create agents in this community.",
    },
    "limit_reached.max_agents_per_member": {
      id: "errors.limit_reached.max_agents_per_member",
      defaultMessage:
        "You’ve reached the limit of {limit, plural, one {# agent} other {# agents}}.",
    },
    limit_reached: {
      id: "errors.limit_reached",
      defaultMessage: "You’ve reached a limit.",
    },
    unknown: {
      id: "errors.unknown",
      defaultMessage: "Something went wrong. Try again in a few minutes.",
    },
  }),
);

/** The fields of the §4 error envelope that decide the text. */
export type ServerError = {
  code?: string;
  reason?: string;
  /** The integer limit that comes with `limit_reached`. */
  limit?: number;
  /** The server's own text, shown for a code this client does not know. */
  message?: string;
};

const known = (key: string): key is keyof typeof messages =>
  Object.hasOwn(messages, key);

/** The message for `error`: the client text for `code.reason`, else for
 * `code`, else the server `message`, else a generic one. Parameters come from
 * the error's fields, never from parsing `message`. */
export function errorMessage(intl: IntlShape<string>, error: ServerError) {
  const { code, reason } = error;
  const keys = [code && reason && `${code}.${reason}`, code];
  const key = keys.find((value): value is string => !!value && known(value));
  if (key && known(key))
    return intl.formatMessage(messages[key], { limit: error.limit });
  return error.message?.trim() || intl.formatMessage(messages.unknown);
}
