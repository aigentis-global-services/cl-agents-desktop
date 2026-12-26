// What a channel reads when an agent's turn fails. Operators keep the full
// error in the turn's result and the Activity tab; the channel gets a short
// notice that names the situation and what the reader can do, without
// provider names, HTTP statuses, gateway output or JSON bodies: a raw
// provider error is not actionable for the people in a channel and can
// expose configuration. The categories and texts mirror the cloud harness.
//
// The notices are Spanish: user-facing chat text in this distribution is
// Spanish, and the runtimes have no locale mechanism yet.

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

const NOTICES: Record<FailureKind, string> = {
  "model-unavailable":
    "No pude completar tu solicitud: el modelo configurado para este agente no está disponible en este momento. Pide a tu administrador que elija otro modelo.",
  auth: "No pude completar tu solicitud: el agente no pudo conectarse a su servicio de modelos. Pide a tu administrador que revise la configuración del agente.",
  budget:
    "No pude completar tu solicitud: este agente alcanzó su límite de uso. Pide a tu administrador que revise el presupuesto del agente.",
  "rate-limited":
    "No pude completar tu solicitud porque el servicio de modelos está saturado en este momento. Inténtalo de nuevo en unos minutos.",
  timeout:
    "No pude completar tu solicitud porque tardó demasiado. Inténtalo de nuevo; si es una tarea larga, divídela en pasos más pequeños.",
  other:
    "No pude completar tu solicitud por un error interno. Inténtalo de nuevo en unos minutos; si el problema continúa, avisa a tu administrador.",
};

/** The channel text for a turn that failed with `error`. Never includes the
 * error itself. */
export function failureNotice(error: string) {
  return `⚠️ ${NOTICES[classify(error)]}`;
}
