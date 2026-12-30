import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    nameShort: {
      id: "onboarding.org.nameShort",
      defaultMessage: "Enter the organization’s name.",
    },
    nameLong: {
      id: "onboarding.org.nameLong",
      defaultMessage: "Use at most 100 characters.",
    },
    nameControl: {
      id: "onboarding.org.nameControl",
      defaultMessage: "Remove the special characters.",
    },
    slugEmpty: {
      id: "onboarding.org.slugEmpty",
      defaultMessage: "Choose an address for your organization.",
    },
    slugRule: {
      id: "onboarding.org.slugRule",
      defaultMessage:
        "Use 3 to 30 lowercase letters and digits, starting with a letter. No hyphens.",
    },
    slugTaken: {
      id: "onboarding.org.slugTaken",
      defaultMessage: "That address is already taken. Choose another.",
    },
    slugReserved: {
      id: "onboarding.org.slugReserved",
      defaultMessage: "That address is reserved. Choose another.",
    },
    nameTaken: {
      id: "onboarding.org.nameTaken",
      defaultMessage: "An organization already has that name. Choose another.",
    },
    limitReached: {
      id: "onboarding.org.limitReached",
      defaultMessage:
        "You can’t create more organizations for now. Ask an administrator of an organization to invite you.",
    },
    emailNotVerified: {
      id: "onboarding.org.emailNotVerified",
      defaultMessage:
        "Verify your email address, then come back to create the organization.",
    },
    selfServiceDisabled: {
      id: "onboarding.org.selfServiceDisabled",
      defaultMessage:
        "Creating organizations isn’t available right now. Ask an administrator to invite you.",
    },
    authorizationDenied: {
      id: "onboarding.org.authorizationDenied",
      defaultMessage:
        "This account can’t create an organization. Sign in with your work account.",
    },
    invalidRequest: {
      id: "onboarding.org.invalidRequest",
      defaultMessage:
        "Colmenis didn’t accept these details. Check the name and the address.",
    },
    keyReused: {
      id: "onboarding.org.keyReused",
      defaultMessage:
        "These details changed after they were first sent. Check them and try again.",
    },
    sessionEnded: {
      id: "onboarding.org.sessionEnded",
      defaultMessage: "Your sign-in has ended. Sign in again.",
    },
    temporarilyUnavailable: {
      id: "onboarding.org.temporarilyUnavailable",
      defaultMessage:
        "Colmenis is temporarily unavailable. Trying again in a moment.",
    },
    rateLimitedWait: {
      id: "onboarding.org.rateLimitedWait",
      defaultMessage:
        "Too many attempts. Wait {seconds, plural, one {# second} other {# seconds}} and try again.",
    },
    rateLimited: {
      id: "onboarding.org.rateLimited",
      defaultMessage: "Too many attempts. Wait a moment and try again.",
    },
    createFailed: {
      id: "onboarding.org.createFailed",
      defaultMessage: "Colmenis couldn’t create the organization.",
    },
    reasonInvalid: {
      id: "onboarding.org.reasonInvalid",
      defaultMessage:
        "Use 3 to 30 lowercase letters and digits, starting with a letter.",
    },
  }),
);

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
  const intl = activeIntl();
  if (trimmed.length < 2) return intl.formatMessage(messages.nameShort);
  if (trimmed.length > 100) return intl.formatMessage(messages.nameLong);
  if (hasControl(trimmed)) return intl.formatMessage(messages.nameControl);
  return undefined;
}

/** Why a typed slug cannot be sent, or undefined. */
export function slugProblem(slug: string): string | undefined {
  const intl = activeIntl();
  if (!slug) return intl.formatMessage(messages.slugEmpty);
  if (!SLUG_PATTERN.test(slug)) return intl.formatMessage(messages.slugRule);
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
const FAILURES = {
  slug_taken: messages.slugTaken,
  slug_reserved: messages.slugReserved,
  name_taken: messages.nameTaken,
  limit_reached: messages.limitReached,
  email_not_verified: messages.emailNotVerified,
  self_service_disabled: messages.selfServiceDisabled,
  authorization_denied: messages.authorizationDenied,
  invalid_request: messages.invalidRequest,
  idempotency_key_reused: messages.keyReused,
  session_required: messages.sessionEnded,
  session_expired: messages.sessionEnded,
  temporarily_unavailable: messages.temporarilyUnavailable,
} as const;

export function failureText(code: string, retryAfterSeconds?: number): string {
  const intl = activeIntl();
  if (code === "rate_limited")
    return retryAfterSeconds
      ? intl.formatMessage(messages.rateLimitedWait, {
          seconds: retryAfterSeconds,
        })
      : intl.formatMessage(messages.rateLimited);
  return intl.formatMessage(
    Object.hasOwn(FAILURES, code)
      ? FAILURES[code as keyof typeof FAILURES]
      : messages.createFailed,
  );
}

/** The reason the suggestion endpoint gave, in words. */
export function reasonText(
  reason: "invalid" | "reserved" | "taken" | null,
): string | undefined {
  switch (reason) {
    case "invalid":
      return activeIntl().formatMessage(messages.reasonInvalid);
    case "reserved":
      return activeIntl().formatMessage(FAILURES.slug_reserved);
    case "taken":
      return activeIntl().formatMessage(FAILURES.slug_taken);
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
