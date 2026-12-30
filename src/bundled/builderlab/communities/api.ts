// Hosted community accounts through a Builderlab account backend.
import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { hasErrorText, errorMessage } from "../../../i18n/errors";
import { activeIntl } from "../../../i18n/intl";
// aiGentis: the suffix is a build input (`COLMENIS_COMMUNITY_HOST_SUFFIX`).
export const HOST_SUFFIX: string =
  import.meta.env.VITE_COLMENIS_COMMUNITY_HOST_SUFFIX || "relay.colmenis.ai";
export const VALID_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ACKNOWLEDGEMENT_VERSION = 1;
export const DELETION_PENDING_KEY = "colmenis.hosted-community-deletion.v1";

const MAX_RESPONSE_BYTES = 64 * 1024;
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** An organization of `v1/auth/me` (contract §3) the account belongs to. */
export type AccountOrganization = Readonly<{
  id: string;
  slug: string;
  name: string;
  /** Owner or admin of an active organization under its community limit
   * (D63); only a literal `true` from Builderlab enables it. */
  canCreateCommunities: boolean;
}>;
export type Account = {
  email?: string;
  name?: string;
  expiresAt: string;
  capabilities?: { can_delete_colmenis_communities?: boolean };
  /** Absent while Builderlab has no organization model: communities are then
   * created by name, owned by the account's key. */
  organizations?: AccountOrganization[];
};

/** `me`'s `organizations`, or undefined when Builderlab sends none (no
 * organization model). Rows without an id or slug are left out. */
export function accountOrganizations(
  rows: unknown,
): AccountOrganization[] | undefined {
  if (!Array.isArray(rows)) return undefined;
  return rows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const { id, slug, name, capabilities } = row as Record<string, unknown>;
    if (typeof id !== "string" || !id || typeof slug !== "string" || !slug)
      return [];
    return [
      {
        id,
        slug,
        name: typeof name === "string" && name.trim() ? name : slug,
        canCreateCommunities:
          (capabilities as { can_create_communities?: unknown } | null)
            ?.can_create_communities === true,
      },
    ];
  });
}
export type ApiError = {
  code?: string;
  message?: string;
  setup_needed?: boolean;
};
export type Identity = { npub?: string; pubkey_hex?: string };
export type Community = {
  id?: string;
  name?: string;
  slug?: string;
  normalized_host?: string;
  archived_at?: string | null;
  owner_pubkey?: string;
  created_at?: string;
};
export type DeletionRequest = {
  community_id: string;
  host: string;
  request_id: string;
  acknowledgement_version: 1;
};
export type DeletionAttempt = "fresh" | "recovery";
export type PendingDeletion = {
  version: 1;
  owner_pubkey: string;
  backend_origin: string;
  request: DeletionRequest;
};
export type Quota = { used: number; limit: number; canCreate: boolean };
export type Reply = {
  error?: ApiError;
  correlation_id?: string;
  identity?: Identity;
  communities?: Community[];
  community?: Community;
  available?: boolean;
  quota_used?: number;
  quota_limit?: number;
  can_create?: boolean;
  request_id?: string;
  community_id?: string;
  host?: string;
  acknowledgement_version?: number;
  status?: string;
};
type Body = Record<string, string | number>;

const messages = plain(
  defineMessages({
    missingMapping: {
      id: "communities.error.missing_mapping",
      defaultMessage:
        "Connect your Colmenis identity before creating a community.",
    },
    invalidName: {
      id: "communities.error.invalid_name",
      defaultMessage: "Use lowercase letters, numbers, and hyphens.",
    },
    taken: {
      id: "communities.error.taken",
      defaultMessage: "That Colmenis address is already taken.",
    },
    limitReached: {
      id: "communities.error.limit_reached",
      defaultMessage: "You've reached your community limit.",
    },
    organizationRequired: {
      id: "communities.error.organization_required",
      defaultMessage: "Create the community inside an organization.",
    },
    unauthorized: {
      id: "communities.error.unauthorized",
      defaultMessage:
        "This Builderlab account can't manage Colmenis identities right now. Try signing in again.",
    },
    relayUnavailable: {
      id: "communities.error.relay_unavailable",
      defaultMessage: "Community provisioning is temporarily unavailable.",
    },
    identityAlreadyBound: {
      id: "communities.error.identity_already_bound",
      defaultMessage:
        "This Builderlab account is connected to another Colmenis identity.",
    },
    pubkeyAlreadyBound: {
      id: "communities.error.pubkey_already_bound",
      defaultMessage:
        "This Colmenis identity is connected to another Builderlab account.",
    },
    notOwner: {
      id: "communities.error.not_owner",
      defaultMessage: "Only the community owner can do that.",
    },
    transfereeNotRegistered: {
      id: "communities.error.transferee_not_registered",
      defaultMessage:
        "That person needs a connected Colmenis identity before you can transfer ownership to them.",
    },
    invalidRequest: {
      id: "communities.error.invalid_request",
      defaultMessage: "The deletion request is invalid.",
    },
    confirmationMismatch: {
      id: "communities.error.confirmation_mismatch",
      defaultMessage: "The host confirmation does not match exactly.",
    },
    mustArchive: {
      id: "communities.error.must_archive",
      defaultMessage: "Archive the community before deleting it.",
    },
    protectedTarget: {
      id: "communities.error.protected_target",
      defaultMessage: "This community cannot be deleted.",
    },
    deletionConflict: {
      id: "communities.error.deletion_conflict",
      defaultMessage:
        "This deletion conflicts with another community lifecycle change.",
    },
    unsupportedAcknowledgementVersion: {
      id: "communities.error.unsupported_acknowledgement_version",
      defaultMessage: "This deletion confirmation version is not supported.",
    },
    acceptanceUnknown: {
      id: "communities.error.acceptance_unknown",
      defaultMessage:
        "Deletion status is unknown. Keep this request and check its status; do not start a new deletion.",
    },
    unknown: {
      id: "communities.error.unknown",
      defaultMessage:
        "The deletion service returned an invalid response. Check deletion status before trying anything else.",
    },
    limitCount: {
      id: "communities.error.limitCount",
      defaultMessage: "You've reached your limit of {limit} communities.",
    },
    noMore: {
      id: "communities.error.noMore",
      defaultMessage: "You can't create more communities right now.",
    },
    brokerOnly: {
      id: "communities.error.brokerOnly",
      defaultMessage:
        "Hosted communities need the Colmenis development broker and are unavailable in this build.",
    },
    requestFailed: {
      id: "communities.error.requestFailed",
      defaultMessage: "Builderlab request failed ({status})",
    },
    tooLarge: {
      id: "communities.error.tooLarge",
      defaultMessage: "Builderlab response was too large",
    },
    invalidResponse: {
      id: "communities.error.invalidResponse",
      defaultMessage: "Builderlab returned an invalid response",
    },
    targetIncomplete: {
      id: "communities.error.targetIncomplete",
      defaultMessage: "The community deletion target is incomplete",
    },
    anotherPending: {
      id: "communities.error.anotherPending",
      defaultMessage: "Another community deletion is already pending",
    },
    notVerified: {
      id: "communities.error.notVerified",
      defaultMessage: "The pending deletion could not be verified",
    },
    aborted: {
      id: "communities.error.deletionAborted",
      defaultMessage:
        "Deletion of {host} stopped. This community is not being deleted.",
    },
    withCorrelation: {
      id: "communities.error.withCorrelation",
      defaultMessage: "{message} Correlation ID: {id}",
    },
    startFailed: {
      id: "communities.error.startFailed",
      defaultMessage: "Could not start deletion.",
    },
  }),
);

/** The contextual text for a community error code, or undefined for a code
 * this screen has none for. */
const codeText = (code: string) => {
  const byCode: Readonly<Record<string, MessageDescriptor>> = {
    missing_mapping: messages.missingMapping,
    invalid_name: messages.invalidName,
    taken: messages.taken,
    limit_reached: messages.limitReached,
    organization_required: messages.organizationRequired,
    unauthorized: messages.unauthorized,
    relay_unavailable: messages.relayUnavailable,
    identity_already_bound: messages.identityAlreadyBound,
    pubkey_already_bound: messages.pubkeyAlreadyBound,
    not_owner: messages.notOwner,
    transferee_not_registered: messages.transfereeNotRegistered,
    invalid_request: messages.invalidRequest,
    confirmation_mismatch: messages.confirmationMismatch,
    must_archive: messages.mustArchive,
    protected_target: messages.protectedTarget,
    deletion_conflict: messages.deletionConflict,
    unsupported_acknowledgement_version:
      messages.unsupportedAcknowledgementVersion,
    acceptance_unknown: messages.acceptanceUnknown,
    unknown: messages.unknown,
  };
  const descriptor = Object.hasOwn(byCode, code) ? byCode[code] : undefined;
  return descriptor ? activeIntl().formatMessage(descriptor) : undefined;
};

export class ApiFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly correlationId?: string,
  ) {
    super(
      correlationId
        ? activeIntl().formatMessage(messages.withCorrelation, {
            message,
            id: correlationId,
          })
        : message,
    );
    this.name = "ApiFailure";
  }
}

export function quotaLimitMessage(limit?: number | null) {
  const intl = activeIntl();
  if (limit === 0) return intl.formatMessage(messages.noMore);
  return limit && Number.isSafeInteger(limit) && limit > 0
    ? intl.formatMessage(messages.limitCount, { limit })
    : intl.formatMessage(messages.limitReached);
}

/** A Builderlab account backend: the development broker or the packaged-app adapter. */
export type Backend = Readonly<{
  /** Identifies this backend in persisted deletion requests. */
  origin: string;
  auth(): Promise<Account | null>;
  send(
    action: string,
    body?: Body,
    signal?: AbortSignal,
  ): Promise<{ status: number; value: object }>;
  /** This device's Colmenis key, or null when it cannot be read. */
  localKey(): Promise<string | null>;
}>;

/** The host has no development broker, so Builderlab sign-in cannot work here. */
export class Unsupported extends Error {}

/** The development broker's /api/builderlab routes keep the credential in Node. */
export const broker: Backend = {
  get origin() {
    return window.location.origin;
  },
  async auth() {
    const response = await fetch("/api/builderlab/auth");
    const value = await response.json().catch(() => undefined);
    const auth = value?.auth;
    if (
      response.ok &&
      value &&
      "auth" in value &&
      (auth === null || typeof auth?.expiresAt === "string")
    ) {
      if (!auth) return null;
      // The broker forwards `me`'s rows; only what this client reads is kept.
      const { organizations, ...account } = auth as Omit<
        Account,
        "organizations"
      > & { organizations?: unknown };
      const parsed = accountOrganizations(organizations);
      return parsed ? { ...account, organizations: parsed } : account;
    }
    if (response.ok || response.status === 404)
      throw new Unsupported(activeIntl().formatMessage(messages.brokerOnly));
    throw new Error(
      value?.error ??
        activeIntl().formatMessage(messages.requestFailed, {
          status: response.status,
        }),
    );
  },
  async send(action, body, signal) {
    const response = await fetch(`/api/builderlab/${action}`, {
      method: action === "auth" ? "GET" : "POST",
      ...(action === "auth"
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body ?? {}),
          }),
      ...(signal ? { signal } : {}),
    });
    const text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES)
      throw new Error(activeIntl().formatMessage(messages.tooLarge));
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      throw new Error(activeIntl().formatMessage(messages.invalidResponse));
    }
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error(activeIntl().formatMessage(messages.invalidResponse));
    const error = (value as { error?: unknown }).error;
    if (!response.ok && (!error || typeof error !== "object"))
      throw new Error(
        typeof error === "string"
          ? error
          : activeIntl().formatMessage(messages.requestFailed, {
              status: response.status,
            }),
      );
    return { status: response.status, value };
  },
  async localKey() {
    try {
      const response = await fetch("/api/relay/identity");
      if (!response.ok) throw new Error(String(response.status));
      const { viewer } = (await response.json()) as { viewer?: string };
      return boundKey(viewer ? { pubkey_hex: viewer } : null);
    } catch {
      return null;
    }
  },
};

/** Account operations over one backend. */
export function createApi(backend: Backend) {
  return {
    origin: () => backend.origin,
    getAuth: () => backend.auth(),
    localKey: () => backend.localKey(),
    login: (signal: AbortSignal) =>
      backend
        .send("login", {}, signal)
        .then(({ value }) => (value as { auth: Account }).auth),
    signOut: () => backend.send("sign-out"),
    call: (action: string, body?: Body) =>
      backend.send(action, body).then(({ value }) => value as Reply),
    admitDeletion: (request: DeletionRequest, attempt: DeletionAttempt) =>
      admitDeletion(backend, request, attempt),
  };
}
export type Api = ReturnType<typeof createApi>;
export const brokerApi = createApi(broker);

/** Throws a friendly message for a structured Builderlab error. */
export function check(reply: Reply, fallback: string, quotaLimit?: number) {
  if (!reply.error) return reply;
  const code = reply.error.code ?? "";
  throw new ApiFailure(
    code,
    code === "limit_reached"
      ? quotaLimitMessage(quotaLimit)
      : (codeText(code) ??
          (hasErrorText(code)
            ? errorMessage(activeIntl(), {
                code,
                ...(reply.error.message === undefined
                  ? {}
                  : { message: reply.error.message }),
              })
            : (reply.error.message ?? fallback))),
    reply.correlation_id,
  );
}

/** The hex key the account is bound to, or null when the server sent no usable key. */
export function boundKey(identity: Identity | null | undefined) {
  const hex = identity?.pubkey_hex?.trim().toLowerCase();
  return hex && /^[0-9a-f]{64}$/.test(hex) ? hex : null;
}
export function relayUrl(community: Community) {
  const host = community.normalized_host?.trim();
  return host ? `wss://${host.replace(/^wss?:\/\//, "")}` : null;
}

/** Missing or malformed authoritative quota is intentionally not reconstructed. */
export function quota(reply: Reply): Quota | null {
  const { quota_used: used, quota_limit: limit, can_create: canCreate } = reply;
  return Number.isInteger(used) &&
    Number.isInteger(limit) &&
    (used as number) >= 0 &&
    (limit as number) >= 0 &&
    (used as number) <= 2_147_483_647 &&
    (limit as number) <= 2_147_483_647 &&
    typeof canCreate === "boolean"
    ? { used: used as number, limit: limit as number, canCreate }
    : null;
}

function exactKeys(value: object, expected: string[]) {
  const keys = Object.keys(value).sort();
  const sorted = [...expected].sort();
  return (
    keys.length === sorted.length &&
    keys.every((key, index) => key === sorted[index])
  );
}

function validDeletionRequest(value: unknown): value is DeletionRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const request = value as Record<string, unknown>;
  return (
    exactKeys(request, [
      "community_id",
      "host",
      "request_id",
      "acknowledgement_version",
    ]) &&
    typeof request.community_id === "string" &&
    request.community_id.length > 0 &&
    request.community_id.length <= 200 &&
    typeof request.host === "string" &&
    request.host.length > 0 &&
    request.host.length <= 253 &&
    request.host === request.host.trim() &&
    typeof request.request_id === "string" &&
    UUID.test(request.request_id) &&
    request.acknowledgement_version === ACKNOWLEDGEMENT_VERSION
  );
}

export function makePendingDeletion(
  ownerPubkey: string,
  community: Community,
  backendOrigin: string,
): PendingDeletion {
  if (
    !/^[0-9a-f]{64}$/.test(ownerPubkey) ||
    !community.id ||
    !community.normalized_host
  )
    throw new Error(activeIntl().formatMessage(messages.targetIncomplete));
  return {
    version: 1,
    owner_pubkey: ownerPubkey,
    backend_origin: backendOrigin,
    request: {
      community_id: community.id,
      host: community.normalized_host,
      request_id: crypto.randomUUID(),
      acknowledgement_version: ACKNOWLEDGEMENT_VERSION,
    },
  };
}

function validPendingDeletion(value: unknown): value is PendingDeletion {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const pending = value as Record<string, unknown>;
  try {
    return (
      exactKeys(pending, [
        "version",
        "owner_pubkey",
        "backend_origin",
        "request",
      ]) &&
      pending.version === 1 &&
      typeof pending.owner_pubkey === "string" &&
      /^[0-9a-f]{64}$/.test(pending.owner_pubkey) &&
      typeof pending.backend_origin === "string" &&
      pending.backend_origin === new URL(pending.backend_origin).origin &&
      validDeletionRequest(pending.request)
    );
  } catch {
    return false;
  }
}

export function readPendingDeletion(): PendingDeletion | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(DELETION_PENDING_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (validPendingDeletion(value)) return value;
  } catch {
    // Invalid local data is not authority and is discarded below.
  }
  try {
    localStorage.removeItem(DELETION_PENDING_KEY);
  } catch {
    // Invalid local data is never authority; an unavailable store is harmless here.
  }
  return null;
}

export function persistPendingDeletion(pending: PendingDeletion) {
  const serialized = JSON.stringify(pending);
  const current = readPendingDeletion();
  if (current && JSON.stringify(current) !== serialized)
    throw new Error(activeIntl().formatMessage(messages.anotherPending));
  localStorage.setItem(DELETION_PENDING_KEY, serialized);
  if (JSON.stringify(readPendingDeletion()) !== serialized)
    throw new Error(activeIntl().formatMessage(messages.notVerified));
}

export function clearPendingDeletion(expected: PendingDeletion) {
  const current = readPendingDeletion();
  if (current && JSON.stringify(current) === JSON.stringify(expected)) {
    try {
      localStorage.removeItem(DELETION_PENDING_KEY);
    } catch {
      // A retained request can be checked again on reopen.
    }
  }
}

function matchesDeletion(reply: Reply, request: DeletionRequest) {
  return (
    reply.request_id === request.request_id &&
    reply.community_id === request.community_id &&
    reply.host === request.host &&
    reply.acknowledgement_version === request.acknowledgement_version
  );
}

const DEFINITIVE_DELETION_REJECTIONS = new Map([
  ["missing_mapping", 400],
  ["invalid_request", 400],
  ["confirmation_mismatch", 400],
  ["unsupported_acknowledgement_version", 400],
  ["not_owner", 404],
  ["must_archive", 409],
  ["protected_target", 409],
  ["deletion_conflict", 409],
]);
/**
 * Rejections that do not prove the saved UUID lacks a relay reservation: KGoose
 * preflights and the acknowledgement version, which the relay checks before its
 * UUID lookup. The rest are relay verdicts reached only after a known UUID would
 * have returned its stage (or, for protected_target, can never admit the host),
 * so they settle recovery as well.
 */
const FRESH_ONLY_DELETION_REJECTIONS = new Set([
  "missing_mapping",
  "invalid_request",
  "confirmation_mismatch",
  "unsupported_acknowledgement_version",
]);
const DELETION_PROGRESS_STAGES = new Set([
  "submitted",
  "inventoried",
  "approved",
  "fenced",
  "drained",
  "bindings_removed",
  "postgres_purged",
  "cache_purged",
  "logically_verified",
  "retention_pending",
]);

class DefinitiveDeletionRejection extends ApiFailure {}

export function isDefinitiveDeletionRejection(reason: unknown) {
  return reason instanceof DefinitiveDeletionRejection;
}

/** A possible dispatch terminates only on a tuple-bound 202 stage or abort. */
function deletionResult(
  response: { status: number; value: Reply },
  request: DeletionRequest,
) {
  const { status, value } = response;
  if (
    status === 202 &&
    !value.error &&
    DELETION_PROGRESS_STAGES.has(value.status ?? "") &&
    matchesDeletion(value, request)
  )
    return value;
  if (
    status === 202 &&
    !value.error &&
    value.status === "aborted" &&
    matchesDeletion(value, request)
  )
    throw new ApiFailure(
      "deletion_aborted",
      activeIntl().formatMessage(messages.aborted, { host: request.host }),
      value.correlation_id,
    );
  throw new ApiFailure(
    "acceptance_unknown",
    codeText("acceptance_unknown") as string,
    value.correlation_id,
  );
}

/** One same-UUID POST per explicit attempt; relay verdicts that prove no reservation also settle recovery. */
async function admitDeletion(
  backend: Backend,
  request: DeletionRequest,
  attempt: DeletionAttempt,
) {
  let response: { status: number; value: Reply };
  try {
    response = (await backend.send("delete", request)) as typeof response;
  } catch {
    throw new ApiFailure(
      "acceptance_unknown",
      codeText("acceptance_unknown") as string,
    );
  }
  const code = response.value.error?.code ?? "";
  if (
    DEFINITIVE_DELETION_REJECTIONS.get(code) === response.status &&
    (attempt === "fresh" || !FRESH_ONLY_DELETION_REJECTIONS.has(code))
  )
    throw new DefinitiveDeletionRejection(
      code,
      codeText(code) ??
        response.value.error?.message ??
        activeIntl().formatMessage(messages.startFailed),
      response.value.correlation_id,
    );
  return deletionResult(response, request);
}
