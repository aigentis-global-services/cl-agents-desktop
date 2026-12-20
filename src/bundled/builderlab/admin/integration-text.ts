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
    "The key’s Odoo user has the Settings right, which is too much. Use a dedicated Odoo user without Settings rights.",
  ],
  [
    "not_found",
    "There is no Odoo at that address or database. Check the URL and, on Odoo.sh, the database name.",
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
