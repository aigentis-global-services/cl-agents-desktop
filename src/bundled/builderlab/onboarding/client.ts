import type { HostResponse } from "../../../features/host/service";
import type { BuilderlabSession, Credential } from "../session";

/** What a signed-in account needs before it can work in Colmenis. */
export type AccountStatus = Readonly<{
  /** `ACCOUNT_STATUS_NEEDS_ORGANIZATION`: no organization and no community. */
  needsOrganization: boolean;
  /** `capabilities.can_create_organization` is literally true. */
  canCreateOrganization: boolean;
}>;

export type Suggestion = Readonly<{
  slug: string | null;
  available: boolean;
  reason: "invalid" | "reserved" | "taken" | null;
}>;

export type CreatedOrganization = Readonly<{
  id: string;
  slug: string;
  name: string;
  /** `active` once every step finished, `provisioning` before that. */
  status: string;
}>;
export type CreateResult = Readonly<{
  /** 201: finished. 202: still provisioning; repeat with the same key. */
  state: "created" | "provisioning";
  organization: CreatedOrganization;
  /** The host of the `general` community, once the server has written it. */
  communityHost?: string;
  /** The server's `Retry-After` on a 202, in seconds. */
  retryAfterSeconds?: number;
}>;

/** A refusal or failure, with the contract's error code. `code` is one of the
 * server's (`slug_taken`, `rate_limited`, ...) or this client's: `network`,
 * `invalid_response`. */
export class OnboardingError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly retryAfterSeconds?: number,
  ) {
    super(code);
    this.name = "OnboardingError";
  }
  /** Nothing was decided: repeating the same request is the right answer. */
  get retryable(): boolean {
    return (
      this.code === "network" ||
      this.code === "temporarily_unavailable" ||
      (this.status !== undefined && this.status >= 500)
    );
  }
}

const header = (response: HostResponse, name: string) =>
  Object.entries(response.headers).find(
    ([key]) => key.toLowerCase() === name,
  )?.[1];

const object = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

/** The error code of either envelope the contract allows: `{"error":"code"}`
 * or `{"error":{"code","message"}}`. */
function errorCode(value: Record<string, unknown> | undefined) {
  const error = value?.error;
  if (typeof error === "string") return error;
  const code = object(error)?.code;
  return typeof code === "string" ? code : undefined;
}

function parseOrganization(value: unknown): CreatedOrganization | undefined {
  const row = object(value);
  if (
    !row ||
    typeof row.id !== "string" ||
    typeof row.slug !== "string" ||
    typeof row.name !== "string"
  )
    return undefined;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: typeof row.status === "string" ? row.status : "unknown",
  };
}

/** The onboarding routes under the signed-in Builderlab session. Each call is
 * one request; nothing is retried here, because a create is repeated by its
 * caller with the same idempotency key. */
export function createOnboardingClient(session: BuilderlabSession) {
  function check(credential: Credential, signal: AbortSignal) {
    signal.throwIfAborted();
    if (
      session.snapshot().status !== "signed-in" ||
      session.credential() !== credential
    )
      throw new DOMException("Builderlab session changed.", "AbortError");
  }
  async function send(
    path: string,
    method: "GET" | "POST",
    body: unknown,
    signal: AbortSignal,
  ) {
    signal.throwIfAborted();
    const credential = session.credential();
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path,
        method,
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      // Not the error itself: it can echo what was sent.
      check(credential, signal);
      throw new OnboardingError("network");
    }
    check(credential, signal);
    let value: Record<string, unknown> | undefined;
    try {
      value = object(JSON.parse(response.body));
    } catch {
      /* A plain-text refusal: the status carries the meaning. */
    }
    return { response, value };
  }
  function refusal(response: HostResponse, value?: Record<string, unknown>) {
    const retry = Number(header(response, "retry-after"));
    const retryAfter = Number.isFinite(retry) && retry > 0 ? retry : undefined;
    const named = errorCode(value);
    const code =
      named ??
      (response.status === 401
        ? "session_required"
        : response.status === 429
          ? "rate_limited"
          : response.status === 503
            ? "temporarily_unavailable"
            : `http_${response.status}`);
    return new OnboardingError(code, response.status, retryAfter);
  }
  return {
    /** The account's onboarding state, from `GET v1/auth/me`. */
    async status(signal: AbortSignal): Promise<AccountStatus> {
      const { response, value } = await send(
        "/v1/auth/me",
        "GET",
        undefined,
        signal,
      );
      if (response.status < 200 || response.status >= 300 || !value)
        throw refusal(response, value);
      return {
        needsOrganization:
          value.account_status === "ACCOUNT_STATUS_NEEDS_ORGANIZATION",
        canCreateOrganization:
          object(value.capabilities)?.can_create_organization === true,
      };
    },
    /** A free slug for a name, or the verdict on a typed slug. Advisory:
     * `create` checks again. */
    async suggest(
      input: { name: string } | { slug: string },
      signal: AbortSignal,
    ): Promise<Suggestion> {
      const { response, value } = await send(
        "/v1/colmenis/organizations/slug-suggestion",
        "POST",
        input,
        signal,
      );
      if (response.status !== 200 || !value) throw refusal(response, value);
      const reason = value.reason;
      if (
        typeof value.available !== "boolean" ||
        (value.slug !== null && typeof value.slug !== "string") ||
        (reason !== null &&
          reason !== "invalid" &&
          reason !== "reserved" &&
          reason !== "taken")
      )
        throw new OnboardingError("invalid_response", response.status);
      return { slug: value.slug, available: value.available, reason };
    },
    /**
     * Creates the organization with its `general` community. The same
     * `idempotencyKey` with the same name and slug returns the current state,
     * so a 202 or a 503 is answered by repeating this call. Rejects with an
     * `OnboardingError` for every refusal, 429 and 503 included.
     */
    async create(
      input: { name: string; slug: string; idempotencyKey: string },
      signal: AbortSignal,
    ): Promise<CreateResult> {
      const { response, value } = await send(
        "/v1/colmenis/organizations/create",
        "POST",
        {
          name: input.name,
          slug: input.slug,
          idempotency_key: input.idempotencyKey,
        },
        signal,
      );
      if ((response.status !== 201 && response.status !== 202) || !value)
        throw refusal(response, value);
      const organization = parseOrganization(value.organization);
      if (!organization)
        throw new OnboardingError("invalid_response", response.status);
      const community = object(value.community);
      const host =
        typeof community?.host === "string"
          ? community.host
          : typeof community?.normalized_host === "string"
            ? community.normalized_host
            : undefined;
      const retry = Number(header(response, "retry-after"));
      return {
        state: response.status === 201 ? "created" : "provisioning",
        organization,
        ...(host ? { communityHost: host } : {}),
        ...(Number.isFinite(retry) && retry > 0
          ? { retryAfterSeconds: retry }
          : {}),
      };
    },
  };
}
export type OnboardingClient = ReturnType<typeof createOnboardingClient>;
