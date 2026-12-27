// What a channel reads when an agent's turn fails. Operators keep the full
// error in the turn's result and the Activity tab; the channel gets a short
// notice that names the situation and what the reader can do, without
// provider names, HTTP statuses, gateway output or JSON bodies: a raw
// provider error is not actionable for the people in a channel and can
// expose configuration. The categories and texts mirror the cloud harness.
//
// A notice is text a whole channel reads, so it follows the language chosen
// for the channel's organization, not the reader's: Spanish until the
// organization default language reaches the runtimes. The wording lives in the
// catalogs (src/i18n/messages).
import { defineMessages } from "react-intl";
import { intlFor } from "../../i18n/intl";
import type { Language } from "../../i18n/locale";

type FailureKind =
  | "model-unavailable"
  | "auth"
  | "budget"
  | "rate-limited"
  | "timeout"
  | "other";

/** Phrases meaning the configured model cannot be used: missing, not enabled
 * for the account, or denied by an access policy. Kept specific so an
 * unrelated "permission denied" (a file the agent could not read) is not
 * taken for a model problem. */
const MODEL_UNAVAILABLE = [
  "model not found",
  "model_not_found",
  "not available for this account",
  "permissiondeniederror",
  "accessdeniedexception",
  "does not have access to model",
  "do not have access to the model",
  "don't have access to the model",
  "model is not available",
  "invalid model",
  "no such model",
];

const BUDGET = [
  "budget",
  "quota",
  "insufficient_quota",
  "credit balance",
  "usage credits",
  "spend limit",
  "billing",
];

const RATE_LIMITED = [
  "rate limit",
  "ratelimit",
  "rate_limit",
  "too many requests",
  "throttl",
  "overloaded",
  "429",
  "529",
];

const AUTH = [
  "re-authenticate",
  "api error: 401",
  "unauthorized",
  "invalid api key",
  "invalid x-api-key",
  "authentication_error",
  "authenticationerror",
  "authentication required",
  "missing an api key",
  "configuration value not found",
  "/login",
];

const TIMEOUT = ["timed out", "timeout"];

const has = (text: string, markers: readonly string[]) =>
  markers.some((marker) => text.includes(marker));

/** What a failed turn's error means for the person waiting on it. Budget is
 * checked before model access because a gateway may answer an exhausted
 * budget with a permission-style status. */
function classify(error: string): FailureKind {
  const text = error.toLowerCase();
  if (has(text, BUDGET)) return "budget";
  if (has(text, MODEL_UNAVAILABLE)) return "model-unavailable";
  if (has(text, RATE_LIMITED)) return "rate-limited";
  if (has(text, AUTH)) return "auth";
  if (has(text, TIMEOUT)) return "timeout";
  return "other";
}

const NOTICES = defineMessages({
  "model-unavailable": {
    id: "agentHarness.failure.modelUnavailable",
    defaultMessage:
      "I couldn’t complete your request: the model set for this agent isn’t available right now. Ask your administrator to choose another model.",
  },
  auth: {
    id: "agentHarness.failure.auth",
    defaultMessage:
      "I couldn’t complete your request: the agent couldn’t connect to its model service. Ask your administrator to check the agent’s configuration.",
  },
  budget: {
    id: "agentHarness.failure.budget",
    defaultMessage:
      "I couldn’t complete your request: this agent reached its usage limit. Ask your administrator to review the agent’s budget.",
  },
  "rate-limited": {
    id: "agentHarness.failure.rateLimited",
    defaultMessage:
      "I couldn’t complete your request because the model service is overloaded right now. Try again in a few minutes.",
  },
  timeout: {
    id: "agentHarness.failure.timeout",
    defaultMessage:
      "I couldn’t complete your request because it took too long. Try again; if it’s a long task, split it into smaller steps.",
  },
  other: {
    id: "agentHarness.failure.other",
    defaultMessage:
      "I couldn’t complete your request because of an internal error. Try again in a few minutes; if the problem continues, let your administrator know.",
  },
});

/** The channel text for a turn that failed with `error`, in `language` (the
 * organization's, Spanish by default). Never includes the error itself. */
export function failureNotice(error: string, language: Language = "es") {
  return `⚠️ ${intlFor(language).formatMessage(NOTICES[classify(error)])}`;
}
