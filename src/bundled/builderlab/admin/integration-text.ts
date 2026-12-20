// Plain-English words for Odoo integration outcomes. The server sends only a
// code; its own text is never shown.

const FAILURES: ReadonlyMap<string, string> = new Map([
  [
    "invalid_credentials",
    "Odoo refused the API key. Check that it was copied whole, hasn’t expired, and belongs to the Odoo user you meant.",
  ],
  [
    "unsupported_version",
    "This Odoo version isn’t supported. Colmenis works with Odoo 19 and 20.",
  ],
  [
    "administrator_user",
    "The key’s Odoo user has the Settings right, so the stored key could read and change everything in Odoo. Use a dedicated Odoo user without Settings rights, or enter the key again under Edit and accept the risk.",
  ],
  [
    "not_found",
    "There is no Odoo at that address or database. Check the URL and, on Odoo.sh, the database name.",
  ],
  [
    "not_odoo",
    "That address doesn’t answer like Odoo. Check the URL: use the address you open Odoo at, such as https://odoo.example.com.",
  ],
  [
    "odoo_blocked",
    "The Odoo server’s firewall blocked the request, so the key couldn’t be checked. Ask whoever runs it (for example in Cloudflare) to allow /json/2/ and /web/version from Colmenis’s egress addresses.",
  ],
  [
    "odoo_unavailable",
    "Odoo is slow or down right now. Try again in a moment.",
  ],
  [
    "invalid_response",
    "Odoo sent an unexpected reply, so the key couldn’t be checked.",
  ],
]);
const GENERIC = "The key couldn’t be checked against Odoo.";

/** Shown before an admin may accept a key whose Odoo user has the Settings right. */
export const ADMIN_USER_RISK =
  "This key’s Odoo user has the Settings right, so the stored key can read and change everything in Odoo, including users and configuration. Agents still only read the areas you choose, but if the key leaked, all of Odoo would be exposed. We recommend a dedicated Odoo user without Settings rights, with only the groups of the chosen areas.";
export const ADMIN_USER_RISK_ACCEPT =
  "I understand the risk and want to use this key anyway";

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
  (code ? FAILURES.get(code) : undefined) ?? GENERIC;
export const isKnownIntegrationFailure = (code: string) => FAILURES.has(code);

const DAY = 86_400_000;
const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/** Whole days from `now` to `then`, rounding a part of a day up. */
export const daysUntil = (then: string, now = Date.now()) =>
  Math.ceil((Date.parse(then) - now) / DAY);

/** How long ago a key was set: "today", "1 day ago", "40 days ago". */
export function keyAge(updatedAt: string | null, now = Date.now()) {
  const time = updatedAt ? Date.parse(updatedAt) : Number.NaN;
  if (!Number.isFinite(time)) return undefined;
  const count = Math.max(0, Math.floor((now - time) / DAY));
  return count === 0 ? "today" : `${days(count)} ago`;
}

/** Warns 14 days and 3 days before a key expires, and once it has. */
export function expiryWarning(
  expiresAt: string | null,
  now = Date.now(),
): { urgent: boolean; text: string } | undefined {
  if (!expiresAt || !Number.isFinite(Date.parse(expiresAt))) return undefined;
  const left = daysUntil(expiresAt, now);
  if (left <= 0)
    return { urgent: true, text: "The key has expired. Rotate it now." };
  if (left <= 3)
    return {
      urgent: true,
      text: `The key expires in ${days(left)}. Rotate it now.`,
    };
  if (left <= 14)
    return {
      urgent: false,
      text: `The key expires in ${days(left)}. Rotate it soon.`,
    };
  return undefined;
}
