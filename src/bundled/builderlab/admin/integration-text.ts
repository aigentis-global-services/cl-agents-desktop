import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const integrationText = plain(
  defineMessages({
    invalid_credentials: {
      id: "admin.integration.invalid_credentials",
      defaultMessage:
        "Odoo refused the API key. Check that it was copied whole, hasn’t expired, and belongs to the Odoo user you meant.",
    },
    unsupported_version: {
      id: "admin.integration.unsupported_version",
      defaultMessage:
        "This Odoo version isn’t supported. Colmenis works with Odoo 19 and 20.",
    },
    administrator_user: {
      id: "admin.integration.administrator_user",
      defaultMessage:
        "The key’s Odoo user has the Settings right, so the stored key could read and change everything in Odoo. Use a dedicated Odoo user without Settings rights, or enter the key again under Edit and accept the risk.",
    },
    not_found: {
      id: "admin.integration.not_found",
      defaultMessage:
        "There is no Odoo at that address or database. Check the URL and, on Odoo.sh, the database name.",
    },
    not_odoo: {
      id: "admin.integration.not_odoo",
      defaultMessage:
        "That address doesn’t answer like Odoo. Check the URL: use the address you open Odoo at, such as {example}.",
    },
    odoo_blocked: {
      id: "admin.integration.odoo_blocked",
      defaultMessage:
        "The Odoo server’s firewall blocked the request, so the key couldn’t be checked. Ask whoever runs it (for example in Cloudflare) to allow /json/2/ and /web/version from Colmenis’s egress addresses.",
    },
    odoo_unavailable: {
      id: "admin.integration.odoo_unavailable",
      defaultMessage: "Odoo is slow or down right now. Try again in a moment.",
    },
    invalid_response: {
      id: "admin.integration.invalid_response",
      defaultMessage:
        "Odoo sent an unexpected reply, so the key couldn’t be checked.",
    },
    credential_expired: {
      id: "admin.integration.credential_expired",
      defaultMessage:
        "The key expired, so agents can’t use this account. Save a new key under Edit to use it again.",
    },
    generic: {
      id: "admin.integration.generic",
      defaultMessage: "The key couldn’t be checked against Odoo.",
    },
    adminUserRisk: {
      id: "admin.integration.adminUserRisk",
      defaultMessage:
        "This key’s Odoo user has the Settings right, so the stored key can read and change everything in Odoo, including users and configuration. Agents still only read the areas you choose, but if the key leaked, all of Odoo would be exposed. We recommend a dedicated Odoo user without Settings rights, with only the groups of the chosen areas.",
    },
    adminUserRiskAccept: {
      id: "admin.integration.adminUserRiskAccept",
      defaultMessage: "I understand the risk and want to use this key anyway",
    },
    days: {
      id: "admin.integration.days",
      defaultMessage: "{count, plural, one {# day} other {# days}}",
    },
    today: { id: "admin.integration.today", defaultMessage: "today" },
    daysAgo: { id: "admin.integration.daysAgo", defaultMessage: "{days} ago" },
    expired: {
      id: "admin.integration.expired",
      defaultMessage: "The key has expired. Rotate it now.",
    },
    expiresUrgent: {
      id: "admin.integration.expiresUrgent",
      defaultMessage: "The key expires in {days}. Rotate it now.",
    },
    expiresSoon: {
      id: "admin.integration.expiresSoon",
      defaultMessage: "The key expires in {days}. Rotate it soon.",
    },
  }),
);

// Plain-English words for Odoo integration outcomes. The server sends only a
// code; its own text is never shown.

const FAILURES: ReadonlyMap<string, MessageDescriptor> = new Map([
  ["invalid_credentials", integrationText.invalid_credentials],
  ["unsupported_version", integrationText.unsupported_version],
  ["administrator_user", integrationText.administrator_user],
  ["not_found", integrationText.not_found],
  ["not_odoo", integrationText.not_odoo],
  ["odoo_blocked", integrationText.odoo_blocked],
  ["odoo_unavailable", integrationText.odoo_unavailable],
  ["invalid_response", integrationText.invalid_response],
  ["credential_expired", integrationText.credential_expired],
]);

/** Shown before an admin may accept a key whose Odoo user has the Settings right. */
export const adminUserRisk = () =>
  activeIntl().formatMessage(integrationText.adminUserRisk);
export const adminUserRiskAccept = () =>
  activeIntl().formatMessage(integrationText.adminUserRiskAccept);

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const LOCAL_SUFFIXES = ["localhost", "local", "internal", "arpa"];
const ODOO_RESERVED = ["www", "accounts", "apps", "upgrade", "dev"];

/**
 * The `https` origin of an Odoo server as the runtime stores it (contract
 * §4.10): Odoo Online or Odoo.sh (`<name>.odoo.com`, `<name>.dev.odoo.com`)
 * or a custom domain. The web client's path (`/odoo`, `/web...`), a trailing
 * slash and `:443` are dropped. Anything else is `undefined`. The runtime
 * checks the address again and refuses non-public ones.
 */
export function odooOrigin(value: string): string | undefined {
  const text = value.trim();
  if (!/^https:\/\//i.test(text) || /[\s\\]/.test(text)) return undefined;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return undefined;
  }
  const first = url.pathname.split("/")[1] ?? "";
  const plain =
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    url.port === "" &&
    !url.search &&
    !url.hash &&
    !text.includes("?") &&
    !text.includes("#") &&
    (url.pathname === "/" || first === "odoo" || first === "web");
  const host = url.hostname;
  const labels = host.split(".");
  const named =
    labels.length >= 2 &&
    labels.every((label) => LABEL.test(label)) &&
    /[a-z]/.test(labels[labels.length - 1] ?? "") &&
    !LOCAL_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  const odooName = /^(.+?)(\.dev)?\.odoo\.com$/.exec(host)?.[1];
  const underOdoo = host === "odoo.com" || host.endsWith(".odoo.com");
  const odooOk =
    !underOdoo ||
    (odooName !== undefined &&
      LABEL.test(odooName) &&
      !ODOO_RESERVED.includes(odooName));
  return plain && named && odooOk ? `https://${host}` : undefined;
}

/** The words for a verification `error_code`; any other code is generic. */
export const integrationFailureText = (code: string | null | undefined) =>
  activeIntl().formatMessage(
    (code ? FAILURES.get(code) : undefined) ?? integrationText.generic,
    { example: "https://odoo.example.com" },
  );
export const isKnownIntegrationFailure = (code: string) => FAILURES.has(code);

const DAY = 86_400_000;
const days = (count: number) =>
  activeIntl().formatMessage(integrationText.days, { count });

/** Whole days from `now` to `then`, rounding a part of a day up. */
export const daysUntil = (then: string, now = Date.now()) =>
  Math.ceil((Date.parse(then) - now) / DAY);

/** How long ago a key was set: "today", "1 day ago", "40 days ago". */
export function keyAge(updatedAt: string | null, now = Date.now()) {
  const time = updatedAt ? Date.parse(updatedAt) : Number.NaN;
  if (!Number.isFinite(time)) return undefined;
  const count = Math.max(0, Math.floor((now - time) / DAY));
  const intl = activeIntl();
  return count === 0
    ? intl.formatMessage(integrationText.today)
    : intl.formatMessage(integrationText.daysAgo, { days: days(count) });
}

/** Warns 14 days and 3 days before a key expires, and once it has. */
export function expiryWarning(
  expiresAt: string | null,
  now = Date.now(),
): { urgent: boolean; text: string } | undefined {
  if (!expiresAt || !Number.isFinite(Date.parse(expiresAt))) return undefined;
  const left = daysUntil(expiresAt, now);
  if (left <= 0)
    return {
      urgent: true,
      text: activeIntl().formatMessage(integrationText.expired),
    };
  if (left <= 3)
    return {
      urgent: true,
      text: activeIntl().formatMessage(integrationText.expiresUrgent, {
        days: days(left),
      }),
    };
  if (left <= 14)
    return {
      urgent: false,
      text: activeIntl().formatMessage(integrationText.expiresSoon, {
        days: days(left),
      }),
    };
  return undefined;
}
