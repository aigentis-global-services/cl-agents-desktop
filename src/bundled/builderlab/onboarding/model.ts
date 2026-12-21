/** The organization slug rule of the contract: 3 to 30 lowercase letters and
 * digits, starting with a letter, no hyphen. The server decides; this only
 * saves a round trip. */
export const SLUG_PATTERN = /^[a-z][a-z0-9]{2,29}$/;

const hasControl = (text: string) =>
  [...text].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);

/** Why a name cannot be sent, or undefined. 2 to 100 characters once trimmed,
 * no control characters. */
export function nameProblem(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length < 2) return "Enter the organization’s name.";
  if (trimmed.length > 100) return "Use at most 100 characters.";
  if (hasControl(trimmed)) return "Remove the special characters.";
  return undefined;
}

/** Why a typed slug cannot be sent, or undefined. */
export function slugProblem(slug: string): string | undefined {
  if (!slug) return "Choose an address for your organization.";
  if (!SLUG_PATTERN.test(slug))
    return "Use 3 to 30 lowercase letters and digits, starting with a letter. No hyphens.";
  return undefined;
}

/** The part of the community hosts after the slug: the build's first
 * `*.suffix` pattern, such as `relay.dev.colmenis.ai`. */
export function communityHostSuffix(
  communityHosts: readonly string[],
): string | undefined {
  const pattern = communityHosts.find(
    (host) => host.startsWith("*.") && host.length > 2,
  );
  return pattern?.slice(2);
}

/** The host of the organization's first community, `general`, which the
 * server creates with the organization: `<slug>-general.<suffix>` (a new
 * organization never has a legacy host prefix). */
export function hostPreview(
  slug: string,
  suffix: string | undefined,
): string | undefined {
  if (!SLUG_PATTERN.test(slug) || !suffix) return undefined;
  return `${slug}-general.${suffix}`;
}

/** The words for each refusal of `organizations/create` and
 * `organizations/slug-suggestion`. Never the server's own text. */
const FAILURES: Record<string, string> = {
  slug_taken: "That address is already taken. Choose another.",
  slug_reserved: "That address is reserved. Choose another.",
  name_taken: "An organization already has that name. Choose another.",
  limit_reached:
    "You can’t create more organizations for now. Ask an administrator of an organization to invite you.",
  email_not_verified:
    "Verify your email address, then come back to create the organization.",
  self_service_disabled:
    "Creating organizations isn’t available right now. Ask an administrator to invite you.",
  authorization_denied:
    "This account can’t create an organization. Sign in with your work account.",
  invalid_request:
    "Colmenis didn’t accept these details. Check the name and the address.",
  idempotency_key_reused:
    "These details changed after they were first sent. Check them and try again.",
  session_required: "Your sign-in has ended. Sign in again.",
  session_expired: "Your sign-in has ended. Sign in again.",
  temporarily_unavailable:
    "Colmenis is temporarily unavailable. Trying again in a moment.",
};

export function failureText(code: string, retryAfterSeconds?: number): string {
  if (code === "rate_limited")
    return retryAfterSeconds
      ? `Too many attempts. Wait ${retryAfterSeconds} seconds and try again.`
      : "Too many attempts. Wait a moment and try again.";
  return FAILURES[code] ?? "Colmenis couldn’t create the organization.";
}

/** The reason the suggestion endpoint gave, in words. */
export function reasonText(
  reason: "invalid" | "reserved" | "taken" | null,
): string | undefined {
  switch (reason) {
    case "invalid":
      return "Use 3 to 30 lowercase letters and digits, starting with a letter.";
    case "reserved":
      return FAILURES.slug_reserved;
    case "taken":
      return FAILURES.slug_taken;
    default:
      return undefined;
  }
}

/** How long to wait before repeating a create that is still provisioning or
 * that Builderlab could not complete: its `Retry-After`, else a short pause
 * that grows, never under one second nor over thirty. */
export function retryDelayMs(
  retryAfterSeconds: number | undefined,
  attempt: number,
): number {
  const base =
    retryAfterSeconds !== undefined && retryAfterSeconds > 0
      ? retryAfterSeconds * 1000
      : 2000 * 1.5 ** Math.min(attempt, 6);
  return Math.min(30_000, Math.max(1000, Math.round(base)));
}

/** Builderlab abandons an organization still provisioning after 10 minutes, so
 * the client stops repeating a little later and says so. */
export const PROVISIONING_GIVE_UP_MS = 11 * 60_000;
