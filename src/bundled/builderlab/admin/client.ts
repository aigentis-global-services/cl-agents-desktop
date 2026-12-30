import { defineMessages, type MessageDescriptor } from "react-intl";
import type { HostResponse } from "../../../features/host/service";
import {
  UNAUTHORIZED,
  type BuilderlabSession,
  type Credential,
} from "../session";
import { integrationFailureText } from "./integration-text";
import {
  InvalidReply,
  parseAdminAgentDraft,
  parseAgent,
  parseLocalAgent,
  parseConnection,
  parseFlag,
  parseIntegration,
  parseIntegrationList,
  parseKnowledge,
  parseKnowledgeFile,
  parseKnowledgeList,
  parseKnowledgeSource,
  parseKnowledgeStatus,
  parseFileUpload,
  parseSync,
  parseList,
  parseMember,
  parseOne,
  parseOrganization,
  parseOrganizationLanguage,
  parseOrganizationSummary,
  parsePage,
  parsePerson,
  parseQuotaReport,
  parseGatewayAccess,
  parseSpendSummary,
  parseUsersPage,
  parseWorkspace,
  parseCommunitySettings,
  type AgentStatus,
  type AreaAccess,
  type ConnectionKind,
  type IntegrationArea,
  type MemberRole,
  type ModelChoice,
  type QuotaInput,
} from "./schema";

import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const errorText = plain(
  defineMessages({
    session_required: {
      id: "admin.error.session_required",
      defaultMessage: "Your sign-in has ended. Sign in again.",
    },
    session_expired: {
      id: "admin.error.session_expired",
      defaultMessage: "Your sign-in has ended. Sign in again.",
    },
    authorization_denied: {
      id: "admin.error.authorization_denied",
      defaultMessage:
        "Your account isn’t an administrator of this organization.",
    },
    operator_only: {
      id: "admin.error.operator_only",
      defaultMessage: "Only Colmenis operators can make this change.",
    },
    organization_not_found: {
      id: "admin.error.organization_not_found",
      defaultMessage: "This organization isn’t available to your account.",
    },
    not_found: {
      id: "admin.error.not_found",
      defaultMessage:
        "That item no longer exists. Reload to see the current list.",
    },
    invalid_request: {
      id: "admin.error.invalid_request",
      defaultMessage:
        "Colmenis didn’t accept these details. Check them and try again.",
    },
    request_too_large: {
      id: "admin.error.request_too_large",
      defaultMessage:
        "That request is too large. Shorten the details and try again.",
    },
    revision_conflict: {
      id: "admin.error.revision_conflict",
      defaultMessage:
        "Someone else changed this while you were editing. Load their changes, then make yours again.",
    },
    idempotency_key_reused: {
      id: "admin.error.idempotency_key_reused",
      defaultMessage:
        "These details changed after they were first sent. Check them and submit again.",
    },
    name_taken: {
      id: "admin.error.name_taken",
      defaultMessage:
        "Another item in this organization already uses that name.",
    },
    organization_offboarding: {
      id: "admin.error.organization_offboarding",
      defaultMessage:
        "This organization is being offboarded, so it can’t be changed.",
    },
    organization_suspended: {
      id: "admin.error.organization_suspended",
      defaultMessage: "This organization is suspended.",
    },
    relay_unavailable: {
      id: "admin.error.relay_unavailable",
      defaultMessage:
        "Colmenis couldn’t reach the relay. Try again in a moment.",
    },
    community_archived: {
      id: "admin.error.community_archived",
      defaultMessage:
        "This community is archived, so it can’t be changed. Unarchive it first.",
    },
    owner_not_member: {
      id: "admin.error.owner_not_member",
      defaultMessage:
        "The agent’s owner isn’t a member of that community, so the agent can’t be copied there.",
    },
    route_removed: {
      id: "admin.error.route_removed",
      defaultMessage:
        "This action was replaced. Update the app to use the new one.",
    },
    workspace_not_empty: {
      id: "admin.error.workspace_not_empty",
      defaultMessage:
        "This community still has agents. Move or delete them first.",
    },
    workspace_deleting: {
      id: "admin.error.workspace_deleting",
      defaultMessage:
        "This community is being deleted. Restore it to change it.",
    },
    connection_in_use: {
      id: "admin.error.connection_in_use",
      defaultMessage:
        "A community still uses this connection. Switch those communities to another connection first.",
    },
    model_in_use: {
      id: "admin.error.model_in_use",
      defaultMessage:
        "A community still allows a model you removed. Remove it from that community first.",
    },
    member_owns_agents: {
      id: "admin.error.member_owns_agents",
      defaultMessage:
        "This member owns agents in the community. Move or delete their agents first.",
    },
    owner_inactive: {
      id: "admin.error.owner_inactive",
      defaultMessage: "The owner of this agent is no longer active.",
    },
    invalid_state: {
      id: "admin.error.invalid_state",
      defaultMessage: "That isn’t possible in the current state.",
    },
    quota_exceeded: {
      id: "admin.error.quota_exceeded",
      defaultMessage:
        "This would go over a limit. Choose a lower amount, or ask a Colmenis operator to raise the organization’s limit.",
    },
    harness_not_allowed: {
      id: "admin.error.harness_not_allowed",
      defaultMessage: "This community doesn’t allow that harness.",
    },
    model_not_allowed: {
      id: "admin.error.model_not_allowed",
      defaultMessage:
        "That model isn’t offered by the connection or allowed in the community.",
    },
    effort_unsupported: {
      id: "admin.error.effort_unsupported",
      defaultMessage: "That model doesn’t support the chosen reasoning effort.",
    },
    knowledge_base_not_granted: {
      id: "admin.error.knowledge_base_not_granted",
      defaultMessage:
        "This base can’t be registered. It may already be registered, or aiGentis hasn’t granted it to your organization yet. Ask aiGentis to grant it.",
    },
    integration_not_shared: {
      id: "admin.error.integration_not_shared",
      defaultMessage:
        "One of those accounts isn’t shared with this agent’s community. Share it with the community first.",
    },
    alias_taken: {
      id: "admin.error.alias_taken",
      defaultMessage:
        "That alias is already used by another account of this kind. Choose another one.",
    },
    integration_in_use: {
      id: "admin.error.integration_in_use",
      defaultMessage:
        "One of the chosen communities already has an Odoo integration. A community can use only one.",
    },
    integrations_unavailable: {
      id: "admin.error.integrations_unavailable",
      defaultMessage:
        "Integrations aren’t set up on this server yet. Try again later.",
    },
    integration_verification_failed: {
      id: "admin.error.integration_verification_failed",
      defaultMessage: "The key couldn’t be checked against Odoo.",
    },
    upload_failed: {
      id: "admin.error.upload_failed",
      defaultMessage:
        "The file couldn’t be sent to storage. Check your connection and try again.",
    },
    connection_exists: {
      id: "admin.error.connection_exists",
      defaultMessage:
        "This organization already has an aiGentis Bedrock connection.",
    },
    temporarily_unavailable: {
      id: "admin.error.temporarily_unavailable",
      defaultMessage:
        "Colmenis is temporarily unavailable. Try again in a moment.",
    },
    directory_unavailable: {
      id: "admin.error.directory_unavailable",
      defaultMessage: "The member directory isn’t available.",
    },
    api_unavailable: {
      id: "admin.error.api_unavailable",
      defaultMessage:
        "The organization admin service isn’t available on this server yet.",
    },
    draft_resolved: {
      id: "admin.error.draft_resolved",
      defaultMessage: "This request was already answered. Reload to see it.",
    },
    draft_expired: {
      id: "admin.error.draft_expired",
      defaultMessage:
        "This request expired. The person can ask their agent to propose it again.",
    },
    requester_not_member: {
      id: "admin.error.requester_not_member",
      defaultMessage:
        "The person who asked is no longer a member of the community, so the agent can’t be created for them.",
    },
    limit_reached: {
      id: "admin.error.limit_reached",
      defaultMessage:
        "The person who asked already has as many agents as the organization allows.",
    },
    name_conflict: {
      id: "admin.error.name_conflict",
      defaultMessage:
        "Another agent already has this name. Ask for another name.",
    },
    pending_registration: {
      id: "admin.error.pending_registration",
      defaultMessage:
        "The person who asked has an agent whose setup isn’t finished. They need to finish it first.",
    },
    community_unavailable: {
      id: "admin.error.community_unavailable",
      defaultMessage: "This community isn’t available right now.",
    },
    model_not_offered: {
      id: "admin.error.model_not_offered",
      defaultMessage: "This community doesn’t offer the requested model.",
    },
    network: {
      id: "admin.error.network",
      defaultMessage:
        "Couldn’t reach Colmenis. Check your connection and try again.",
    },
    invalid_response: {
      id: "admin.error.invalid_response",
      defaultMessage:
        "Colmenis sent a reply this version of the app can’t read.",
    },
    rateLimitedAfter: {
      id: "admin.error.rateLimitedAfter",
      defaultMessage:
        "Too many requests. Wait {seconds, plural, one {# second} other {# seconds}} and try again.",
    },
    rateLimited: {
      id: "admin.error.rateLimited",
      defaultMessage: "Too many requests. Wait a moment and try again.",
    },
    neutral: {
      id: "admin.error.neutral",
      defaultMessage: "Colmenis couldn’t complete this request.",
    },
  }),
);

/** The admin routes the runtime serves under the Builderlab API root. */
const ROOT = "/v1/colmenis/admin/";

const MESSAGES: Record<string, MessageDescriptor | string> = {
  ...errorText,
  unauthorized: UNAUTHORIZED,
};
const neutral = () => activeIntl().formatMessage(errorText.neutral);

/** A refusal or failure, with the words to show. `code` is the contract's
 * error code, or one of this client's: `api_unavailable`, `network`,
 * `unauthorized`, `invalid_response`. The server's own message is never
 * shown: it is written for logs, not for this panel. */
export class AdminApiError extends Error {
  readonly code: string;
  readonly status: number | undefined;
  /** For support: the request's id in the runtime's log. */
  readonly correlationId: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  /** The contract's `error.reason`: which limit a `quota_exceeded` hit, or
   * `address_not_public` on a refused address. */
  readonly errorReason: string | undefined;
  /** For `integration_verification_failed`: the check's code, such as
   * `administrator_user`. Never the server's own text. */
  readonly reason: string | undefined;
  constructor(
    code: string,
    status?: number,
    details: {
      correlationId?: string | undefined;
      retryAfterSeconds?: number | undefined;
      errorReason?: string | undefined;
      /** For `integration_verification_failed`: the system's own error code. */
      reason?: string | undefined;
    } = {},
  ) {
    const intl = activeIntl();
    const retry =
      code === "rate_limited"
        ? details.retryAfterSeconds
          ? intl.formatMessage(errorText.rateLimitedAfter, {
              seconds: details.retryAfterSeconds,
            })
          : intl.formatMessage(errorText.rateLimited)
        : undefined;
    const known = MESSAGES[code];
    super(
      retry ??
        (code === "integration_verification_failed"
          ? integrationFailureText(details.reason)
          : typeof known === "string"
            ? known
            : known
              ? intl.formatMessage(known)
              : undefined) ??
        neutral(),
    );
    this.name = "AdminApiError";
    this.code = code;
    this.status = status;
    this.correlationId = details.correlationId;
    this.retryAfterSeconds = details.retryAfterSeconds;
    this.errorReason = details.errorReason;
    this.reason =
      code === "integration_verification_failed" ? details.reason : undefined;
  }
}

/** The words for any failure the panel catches. */
export function adminErrorMessage(error: unknown): string {
  return error instanceof AdminApiError ? error.message : neutral();
}
/** The API is absent or down, rather than refusing this request. */
export function isUnavailable(error: unknown): boolean {
  return (
    error instanceof AdminApiError &&
    [
      "api_unavailable",
      "integrations_unavailable",
      "temporarily_unavailable",
      "network",
    ].includes(error.code)
  );
}

const errorReasonOf = (error: unknown) => {
  const reason = (error as { reason?: unknown } | null | undefined)?.reason;
  return typeof reason === "string" ? reason : undefined;
};
const header = (response: HostResponse, name: string) =>
  Object.entries(response.headers).find(
    ([key]) => key.toLowerCase() === name,
  )?.[1];

export type WorkspaceFields = {
  name: string;
  allowedHarnesses: readonly string[];
  defaultHarness: string;
  connectionId: string;
  allowedModels: readonly string[];
  defaultModel: ModelChoice;
  quota: QuotaInput;
};
export type WorkspaceCreate = Omit<WorkspaceFields, "quota"> & {
  quota?: QuotaInput;
};
export type WorkspaceUpdate = Partial<WorkspaceFields>;

export type CommunitySettingsFields = {
  allowedHarnesses: readonly string[];
  defaultHarness: string;
  connectionId: string;
  allowedModels: readonly string[];
  defaultModel: ModelChoice;
  quota: QuotaInput;
  /** Monthly budget of each person's local agent key, in USD. */
  localGatewayBudgetUsd: number;
};
export type CommunitySettingsUpdate = Partial<CommunitySettingsFields>;

export type ModelInput = Readonly<{
  name: string;
  upstreamModel: string;
  displayName: string;
  reasoningEfforts: readonly string[];
  fast: boolean;
}>;
export type ConnectionSettingsInput = Readonly<{
  roleArn?: string;
  region?: string;
  baseUrl?: string;
}>;
export type ConnectionCreate = Readonly<{
  name: string;
  kind: Exclude<ConnectionKind, "unknown">;
  settings: ConnectionSettingsInput;
  /** Written once and never read back. */
  secret?: string;
  models?: readonly ModelInput[];
}>;
type KnowledgeFields = Readonly<{
  /** The one community whose agents may search the base. */
  communityId: string;
  name: string;
  description: string;
}>;
export type KnowledgeCreate =
  | (KnowledgeFields & Readonly<{ knowledgeBaseId: string }>)
  /** An own base, filled inside Colmenis: no Bedrock id. */
  | (KnowledgeFields & Readonly<{ provider: "colmenis" }>);
export type FileUploadRequest = Readonly<{
  /** Starts with `/`; the file's place in the base's tree. */
  path: string;
  mime: string;
  size: number;
  /** 64 lowercase hex characters. */
  sha256: string;
}>;
export type SourceSchedule = "manual" | "daily" | "weekly";
export type SourceInput =
  | Readonly<{
      kind: "web";
      seeds: readonly string[];
      pathPrefix?: string;
      maxDepth?: number;
      maxPages?: number;
      schedule?: SourceSchedule;
    }>
  | Readonly<{
      kind: "git";
      repository: string;
      branch?: string;
      include?: readonly string[];
      exclude?: readonly string[];
      schedule?: SourceSchedule;
    }>;
const wireSource = (input: SourceInput) =>
  input.kind === "web"
    ? drop({
        kind: "web",
        seeds: input.seeds,
        path_prefix: input.pathPrefix,
        max_depth: input.maxDepth,
        max_pages: input.maxPages,
        schedule: input.schedule,
      })
    : drop({
        kind: "git",
        repository: input.repository,
        branch: input.branch,
        include: input.include,
        exclude: input.exclude,
        schedule: input.schedule,
      });
export type IntegrationSettingsInput = Readonly<{
  url: string;
  database?: string;
  environment: "production" | "staging";
}>;
export type IntegrationCreate = Readonly<{
  name: string;
  /** Permanent: `^[a-z][a-z0-9]{1,19}$`, unique per organization and kind. */
  alias?: string;
  url: string;
  database?: string;
  environment: "production" | "staging";
  /** Write-only: sent once, never kept. */
  apiKey: string;
  /** RFC 3339. */
  secretExpiresAt?: string;
  areas: Readonly<Record<IntegrationArea, AreaAccess>>;
  /** The communities that may use it; sent as `community_ids`. */
  communityIds?: readonly string[];
  /** The deprecated way: settings rows, for a panel that names no communities. */
  workspaceIds?: readonly string[];
  /** The admin accepts that the key's Odoo user has the Settings right. */
  acceptAdminUserRisk?: boolean;
}>;
export type IntegrationUpdate = Readonly<{
  name?: string;
  enabled?: boolean;
  /** Replaces the settings as a whole. */
  settings?: IntegrationSettingsInput;
  /** A new key; required with a new URL or database. */
  apiKey?: string;
  /** `null` clears the expiry. */
  secretExpiresAt?: string | null;
  areas?: Readonly<Record<IntegrationArea, AreaAccess>>;
  /** Replaces the communities that may use it; sent as `community_ids`. */
  communityIds?: readonly string[];
  workspaceIds?: readonly string[];
  /** With a new key: the admin accepts that its Odoo user has the Settings right. */
  acceptAdminUserRisk?: boolean;
}>;
const settingsWire = (settings: IntegrationSettingsInput) => ({
  url: settings.url,
  ...(settings.database ? { database: settings.database } : {}),
  environment: settings.environment,
});
export type KnowledgeUpdate = Readonly<{
  name?: string;
  description?: string;
  /** Only the base's own community, or the one a paused base is given. */
  communityId?: string;
}>;
export type KnowledgeFilter = Readonly<{
  communityId?: string | undefined;
  includeDeleted?: boolean;
}>;
export type ConnectionUpdate = Readonly<{
  name?: string;
  settings?: ConnectionSettingsInput;
  /** Replaces the stored secret; absent keeps it. */
  secret?: string;
  models?: readonly ModelInput[];
}>;

const drop = (value: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined));

const nonEmpty = (value: Record<string, unknown>) =>
  Object.keys(value).length ? value : undefined;

const wireQuota = (quota: QuotaInput) =>
  drop({
    max_agents: quota.maxAgents,
    volume_gib: quota.volumeGib,
    monthly_budget_usd: quota.monthlyBudgetUsd,
    rpm: quota.rpm,
    tpm: quota.tpm,
  });
const wireWorkspace = (fields: Partial<WorkspaceFields>) =>
  drop({
    name: fields.name,
    allowed_harnesses: fields.allowedHarnesses,
    default_harness: fields.defaultHarness,
    connection_id: fields.connectionId,
    allowed_models: fields.allowedModels,
    default_model: fields.defaultModel && {
      model_id: fields.defaultModel.modelId,
      reasoning_effort: fields.defaultModel.reasoningEffort,
    },
    quota: fields.quota && nonEmpty(wireQuota(fields.quota)),
  });
const wireCommunitySettings = (fields: CommunitySettingsUpdate) =>
  drop({
    allowed_harnesses: fields.allowedHarnesses,
    default_harness: fields.defaultHarness,
    // One connection per community until several are supported.
    connection_ids: fields.connectionId ? [fields.connectionId] : undefined,
    allowed_models: fields.allowedModels,
    default_model: fields.defaultModel && {
      model_id: fields.defaultModel.modelId,
      reasoning_effort: fields.defaultModel.reasoningEffort,
    },
    quota: fields.quota && nonEmpty(wireQuota(fields.quota)),
    local_gateway:
      fields.localGatewayBudgetUsd === undefined
        ? undefined
        : { monthly_budget_usd: fields.localGatewayBudgetUsd },
  });
const wireSettings = (settings: ConnectionSettingsInput) =>
  drop({
    role_arn: settings.roleArn,
    region: settings.region,
    base_url: settings.baseUrl,
  });
const wireModels = (models: readonly ModelInput[]) =>
  models.map((model) => ({
    name: model.name,
    upstream_model: model.upstreamModel,
    display_name: model.displayName,
    reasoning_efforts: model.reasoningEfforts,
    fast: model.fast,
  }));

export type LocalAccessChange =
  | { agentPubkey: string; action: "revoke" | "restore" }
  | {
      agentPubkey: string;
      action: "remove_from_channel";
      communityHost: string;
      channelId: string;
    };

type Paging = Readonly<{ cursor?: string | undefined; limit?: number }>;

/**
 * The organization admin routes under the signed-in Builderlab session. Each
 * call is one POST to a fixed path (the forwarder grants exact paths only);
 * ids travel in the body. Nothing is retried here: a read is repeated by the
 * view, and a create is repeated with the same idempotency key by its form.
 */
export function createAdminClient(session: BuilderlabSession) {
  function check(credential: Credential, signal: AbortSignal) {
    signal.throwIfAborted();
    if (
      session.snapshot().status !== "signed-in" ||
      session.credential() !== credential
    )
      throw new DOMException("Builderlab session changed.", "AbortError");
  }
  async function call(
    path: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<unknown> {
    signal.throwIfAborted();
    const credential = session.credential();
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        // A path with a leading slash is one of Builderlab's own routes.
        path: path.startsWith("/") ? path : `${ROOT}${path}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch {
      // Not the error itself: it can echo what was sent.
      check(credential, signal);
      throw new AdminApiError("network");
    }
    check(credential, signal);
    let value: unknown;
    try {
      value = JSON.parse(response.body);
    } catch {
      /* A plain-text refusal: the status carries the meaning. */
    }
    if (response.status >= 200 && response.status < 300) {
      if (!value || typeof value !== "object" || Array.isArray(value))
        throw new AdminApiError("invalid_response", response.status);
      return value;
    }
    const envelope = value as
      | { error?: { code?: unknown }; correlation_id?: unknown }
      | null
      | undefined;
    const named =
      typeof envelope?.error?.code === "string"
        ? envelope.error.code
        : undefined;
    const retry = Number(header(response, "retry-after"));
    const reason = (envelope?.error as { message?: unknown } | undefined)
      ?.message;
    const details = {
      reason:
        named === "integration_verification_failed" &&
        typeof reason === "string"
          ? reason
          : undefined,
      correlationId:
        typeof envelope?.correlation_id === "string"
          ? envelope.correlation_id
          : undefined,
      retryAfterSeconds:
        Number.isFinite(retry) && retry > 0 ? retry : undefined,
      errorReason: errorReasonOf(envelope?.error),
    };
    let code = named;
    if (response.status === 401) code ??= "unauthorized";
    else if (response.status === 404) {
      // Until the runtime serves these paths, Builderlab answers 404 for
      // them. Only a resource lookup can mean "not found": `orgs/list` has
      // no resource, and an answer without the runtime's code is not its.
      const resource =
        named === "not_found" || named === "organization_not_found";
      // The list has no resource either: a runtime without the knowledge
      // routes can still answer its own envelope for them.
      if (
        path === "orgs/list" ||
        !resource ||
        ([
          "knowledge/list",
          "integrations/list",
          "agents/list",
          "agent-drafts/list",
          "spend/summary",
          "users/list",
        ].includes(path) &&
          named === "not_found")
      )
        code = "api_unavailable";
    } else if (response.status === 413) code ??= "request_too_large";
    else if (response.status === 429) code ??= "rate_limited";
    else if (
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504
    )
      code ??= "temporarily_unavailable";
    throw new AdminApiError(
      code ?? `http_${response.status}`,
      response.status,
      details,
    );
  }
  /** Reads a reply; a shape the contract does not promise is an invalid reply. */
  async function read<T>(
    path: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
    parse: (value: unknown) => T,
  ): Promise<T> {
    const value = await call(path, body, signal);
    try {
      return parse(value);
    } catch (error) {
      if (error instanceof InvalidReply)
        throw new AdminApiError("invalid_response");
      throw error;
    }
  }
  const paging = (page: Paging) =>
    drop({ cursor: page.cursor, limit: page.limit });
  const workspaceIn = (orgId: string, workspaceId: string) => ({
    org_id: orgId,
    workspace_id: workspaceId,
  });
  const connectionIn = (orgId: string, connectionId: string) => ({
    org_id: orgId,
    connection_id: connectionId,
  });
  const knowledgeIn = (orgId: string, knowledgeId: string) => ({
    org_id: orgId,
    knowledge_id: knowledgeId,
  });
  const agentIn = (orgId: string, agentId: string) => ({
    org_id: orgId,
    agent_id: agentId,
  });
  const oneAgent = (value: unknown) => parseOne(value, "agent", parseAgent);
  const oneDraft = (value: unknown) =>
    parseOne(value, "draft", parseAdminAgentDraft);
  const integrationIn = (orgId: string, integrationId: string) => ({
    org_id: orgId,
    integration_id: integrationId,
  });
  const oneIntegration = (value: unknown) =>
    parseOne(value, "integration", parseIntegration);
  const oneKnowledge = (value: unknown) =>
    parseOne(value, "knowledge", parseKnowledge);
  const oneWorkspace = (value: unknown) =>
    parseOne(value, "workspace", parseWorkspace);
  const oneConnection = (value: unknown) =>
    parseOne(value, "connection", parseConnection);

  return {
    /** The organizations the account administers; never provisions one. */
    organizations: (signal: AbortSignal) =>
      read("orgs/list", {}, signal, (value) =>
        parseList(value, "organizations", parseOrganizationSummary),
      ),
    /** Provisions the organization on first access. */
    organization: (orgId: string, signal: AbortSignal) =>
      read("orgs/get", { org_id: orgId }, signal, (value) =>
        parseOne(value, "organization", parseOrganization),
      ),
    /** Builderlab's own `organizations/get`: the caller's role and the
     * organization's default language (absent while the sync is off). */
    organizationLanguage: (orgId: string, signal: AbortSignal) =>
      read(
        "/v1/colmenis/organizations/get",
        { org_id: orgId },
        signal,
        (value) => parseOne(value, "organization", parseOrganizationLanguage),
      ),
    /** An owner changes the language of invitations, budget alerts and the
     * texts agents post in channels. */
    setOrganizationLanguage: (
      orgId: string,
      locale: "es" | "en",
      signal: AbortSignal,
    ) =>
      read(
        "/v1/colmenis/organizations/update",
        { org_id: orgId, default_locale: locale },
        signal,
        (value) => parseOne(value, "organization", parseOrganizationLanguage),
      ),
    quotas: (orgId: string, signal: AbortSignal) =>
      read("quotas/get", { org_id: orgId }, signal, parseQuotaReport),

    listWorkspaces: (
      orgId: string,
      page: Paging & { status?: "active" | "deleting" },
      signal: AbortSignal,
    ) =>
      read(
        "workspaces/list",
        { org_id: orgId, ...drop({ status: page.status }), ...paging(page) },
        signal,
        (value) => parsePage(value, "workspaces", parseWorkspace),
      ),
    getWorkspace: (orgId: string, workspaceId: string, signal: AbortSignal) =>
      read(
        "workspaces/get",
        workspaceIn(orgId, workspaceId),
        signal,
        oneWorkspace,
      ),
    createWorkspace: (
      orgId: string,
      idempotencyKey: string,
      input: WorkspaceCreate,
      signal: AbortSignal,
    ) =>
      read(
        "workspaces/create",
        {
          org_id: orgId,
          idempotency_key: idempotencyKey,
          ...wireWorkspace(input),
        },
        signal,
        oneWorkspace,
      ),
    /** Only the fields in `patch` change; a stale `expectedRevision` is a
     * 409 `revision_conflict` and changes nothing. */
    updateWorkspace: (
      orgId: string,
      workspaceId: string,
      patch: WorkspaceUpdate,
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "workspaces/update",
        {
          ...workspaceIn(orgId, workspaceId),
          expected_revision: expectedRevision,
          ...wireWorkspace(patch),
        },
        signal,
        oneWorkspace,
      ),
    /** The settings of one community: what its agents may use. */
    getCommunitySettings: (
      orgId: string,
      communityId: string,
      signal: AbortSignal,
    ) =>
      read(
        "communities/settings/get",
        { org_id: orgId, community_id: communityId },
        signal,
        (value) => parseOne(value, "settings", parseCommunitySettings),
      ),
    /** Only the fields in `patch` change; a stale `expectedRevision` is a
     * 409 `revision_conflict` and changes nothing. */
    updateCommunitySettings: (
      orgId: string,
      communityId: string,
      patch: CommunitySettingsUpdate,
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "communities/settings/update",
        {
          org_id: orgId,
          community_id: communityId,
          expected_revision: expectedRevision,
          ...wireCommunitySettings(patch),
        },
        signal,
        (value) => parseOne(value, "settings", parseCommunitySettings),
      ),
    deleteWorkspace: (
      orgId: string,
      workspaceId: string,
      signal: AbortSignal,
    ) =>
      read(
        "workspaces/delete",
        workspaceIn(orgId, workspaceId),
        signal,
        oneWorkspace,
      ),
    restoreWorkspace: (
      orgId: string,
      workspaceId: string,
      signal: AbortSignal,
    ) =>
      read(
        "workspaces/restore",
        workspaceIn(orgId, workspaceId),
        signal,
        oneWorkspace,
      ),

    listMembers: (
      orgId: string,
      workspaceId: string,
      page: Paging,
      signal: AbortSignal,
    ) =>
      read(
        "members/list",
        { ...workspaceIn(orgId, workspaceId), ...paging(page) },
        signal,
        (value) => parsePage(value, "members", parseMember),
      ),
    addMember: (
      orgId: string,
      workspaceId: string,
      subject: string,
      role: Exclude<MemberRole, "unknown">,
      signal: AbortSignal,
    ) =>
      read(
        "members/add",
        { ...workspaceIn(orgId, workspaceId), subject, role },
        signal,
        (value) => parseOne(value, "member", parseMember),
      ),
    updateMember: (
      orgId: string,
      workspaceId: string,
      subject: string,
      role: Exclude<MemberRole, "unknown">,
      signal: AbortSignal,
    ) =>
      read(
        "members/update",
        { ...workspaceIn(orgId, workspaceId), subject, role },
        signal,
        (value) => parseOne(value, "member", parseMember),
      ),
    /** False when the subject was not a member. */
    removeMember: (
      orgId: string,
      workspaceId: string,
      subject: string,
      signal: AbortSignal,
    ) =>
      read(
        "members/remove",
        { ...workspaceIn(orgId, workspaceId), subject },
        signal,
        (value) => parseFlag(value, "removed"),
      ),
    /** `null` clears the account's default workspace. */
    setDefaultWorkspace: (
      orgId: string,
      subject: string,
      workspaceId: string | null,
      signal: AbortSignal,
    ) =>
      read(
        "members/set-default",
        { org_id: orgId, subject, workspace_id: workspaceId },
        signal,
        () => undefined,
      ),
    /** Rejects with `directory_unavailable` while the server has no directory. */
    searchDirectory: (
      orgId: string,
      query: string,
      page: Paging,
      signal: AbortSignal,
    ) =>
      read(
        "directory/search",
        { org_id: orgId, ...(query ? { query } : {}), ...paging(page) },
        signal,
        (value) => parsePage(value, "people", parsePerson),
      ),

    listConnections: (orgId: string, page: Paging, signal: AbortSignal) =>
      read(
        "connections/list",
        { org_id: orgId, ...paging(page) },
        signal,
        (value) => parsePage(value, "connections", parseConnection),
      ),
    getConnection: (orgId: string, connectionId: string, signal: AbortSignal) =>
      read(
        "connections/get",
        connectionIn(orgId, connectionId),
        signal,
        oneConnection,
      ),
    /** `secret` goes into this one request and nowhere else. */
    createConnection: (
      orgId: string,
      idempotencyKey: string,
      input: ConnectionCreate,
      signal: AbortSignal,
    ) =>
      read(
        "connections/create",
        {
          org_id: orgId,
          idempotency_key: idempotencyKey,
          name: input.name,
          kind: input.kind,
          settings: wireSettings(input.settings),
          ...(input.secret ? { secret: input.secret } : {}),
          ...(input.models ? { models: wireModels(input.models) } : {}),
        },
        signal,
        oneConnection,
      ),
    updateConnection: (
      orgId: string,
      connectionId: string,
      patch: ConnectionUpdate,
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "connections/update",
        {
          ...connectionIn(orgId, connectionId),
          expected_revision: expectedRevision,
          ...drop({
            name: patch.name,
            settings: patch.settings && wireSettings(patch.settings),
            secret: patch.secret || undefined,
            models: patch.models && wireModels(patch.models),
          }),
        },
        signal,
        oneConnection,
      ),
    /** A failed check is still a reply: read `lastVerification`. */
    verifyConnection: (
      orgId: string,
      connectionId: string,
      signal: AbortSignal,
    ) =>
      read(
        "connections/verify",
        connectionIn(orgId, connectionId),
        signal,
        oneConnection,
      ),
    deleteConnection: (
      orgId: string,
      connectionId: string,
      signal: AbortSignal,
    ) =>
      read(
        "connections/delete",
        connectionIn(orgId, connectionId),
        signal,
        (value) => parseFlag(value, "deleted"),
      ),

    listAgents: (
      orgId: string,
      page: Paging & {
        workspaceId?: string | undefined;
        /** Only this community's agents, chosen by the server. */
        communityId?: string | undefined;
        status?: Exclude<AgentStatus, "unknown"> | undefined;
      },
      signal: AbortSignal,
    ) =>
      read(
        "agents/list",
        {
          org_id: orgId,
          ...drop({
            workspace_id: page.workspaceId,
            community_id: page.communityId,
            status: page.status,
          }),
          ...paging(page),
        },
        signal,
        (value) => parsePage(value, "agents", parseAgent),
      ),
    /**
     * Pins an agent to some of the accounts shared with its community
     * (`integrationAccountIds`: a list, `[]` for none) or back to all of them
     * (`null`). Refused with 422 `integration_not_shared` for an account that
     * is not shared with the agent's community.
     */
    updateAgent: (
      orgId: string,
      agentId: string,
      patch: { integrationAccountIds: readonly string[] | null },
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "agents/update",
        {
          ...agentIn(orgId, agentId),
          expected_revision: expectedRevision,
          integration_account_ids: patch.integrationAccountIds,
        },
        signal,
        oneAgent,
      ),
    /** Stops the agent and keeps its identity; idempotent. */
    /** Agents that run on people's computers; only the owner filter applies. */
    listLocalAgents: (
      orgId: string,
      page: Paging & { ownerSubject?: string | undefined },
      signal: AbortSignal,
    ) =>
      read(
        "agents/list",
        {
          org_id: orgId,
          kind: "local",
          ...drop({ owner_subject: page.ownerSubject }),
          ...paging(page),
        },
        signal,
        (value) => parsePage(value, "agents", parseLocalAgent),
      ),
    /** Answers the agent as it is after the change. A refusal of the relay
     * (`relay_unavailable`) leaves a revoke in place: repeat it to finish. */
    localAgentAccess: (
      orgId: string,
      change: LocalAccessChange,
      signal: AbortSignal,
    ) =>
      read(
        "agents/local-access",
        {
          org_id: orgId,
          agent_pubkey: change.agentPubkey,
          action: change.action,
          ...(change.action === "remove_from_channel"
            ? {
                community_host: change.communityHost,
                channel_id: change.channelId,
              }
            : {}),
        },
        signal,
        (value) => parseOne(value, "agent", parseLocalAgent),
      ),
    suspendAgent: (orgId: string, agentId: string, signal: AbortSignal) =>
      read("agents/suspend", agentIn(orgId, agentId), signal, oneAgent),
    resumeAgent: (orgId: string, agentId: string, signal: AbortSignal) =>
      read("agents/resume", agentIn(orgId, agentId), signal, oneAgent),
    /**
     * Copies an agent into another community of the organization: a new agent
     * with a new key, owned by the same person, who verifies it from their
     * computer. The source agent is unchanged; an agent never changes
     * community. The same `idempotencyKey` with the same body returns the
     * same copy.
     */
    duplicateAgent: (
      orgId: string,
      agentId: string,
      input: {
        targetCommunityId: string;
        idempotencyKey: string;
        agentName?: string | undefined;
      },
      signal: AbortSignal,
    ) =>
      read(
        "agents/duplicate",
        {
          org_id: orgId,
          agent_id: agentId,
          target_community_id: input.targetCommunityId,
          idempotency_key: input.idempotencyKey,
          ...drop({ agent_name: input.agentName }),
        },
        signal,
        oneAgent,
      ),
    /** Permanent. Idempotent: an agent already gone is a success too. */
    deleteAgent: (orgId: string, agentId: string, signal: AbortSignal) =>
      read("agents/delete", agentIn(orgId, agentId), signal, () => undefined),
    spendSummary: (orgId: string, signal: AbortSignal) =>
      read("spend/summary", { org_id: orgId }, signal, parseSpendSummary),
    /** Read-only. Rejects with `directory_unavailable` while the server has no directory. */
    listUsers: (
      orgId: string,
      page: Paging & { query?: string | undefined },
      signal: AbortSignal,
    ) =>
      read(
        "users/list",
        {
          org_id: orgId,
          ...(page.query ? { query: page.query } : {}),
          ...paging(page),
        },
        signal,
        parseUsersPage,
      ),
    /** Revokes (`enabled: false`) or restores a person's key to the AI
     * gateway for their local agents; idempotent. Revoking deletes the key. */
    setGatewayAccess: (
      orgId: string,
      subject: string,
      enabled: boolean,
      signal: AbortSignal,
    ) =>
      read(
        "users/gateway-access",
        { org_id: orgId, subject, enabled },
        signal,
        parseGatewayAccess,
      ),

    listIntegrations: (orgId: string, signal: AbortSignal) =>
      read(
        "integrations/list",
        { org_id: orgId },
        signal,
        parseIntegrationList,
      ),
    /** Verifies the key first; the same idempotency key replays the first reply. */
    createIntegration: (
      orgId: string,
      idempotencyKey: string,
      input: IntegrationCreate,
      signal: AbortSignal,
    ) =>
      read(
        "integrations/create",
        {
          org_id: orgId,
          idempotency_key: idempotencyKey,
          kind: "odoo",
          name: input.name,
          settings: settingsWire({
            url: input.url,
            ...(input.database ? { database: input.database } : {}),
            environment: input.environment,
          }),
          secret: { api_key: input.apiKey },
          ...drop({ secret_expires_at: input.secretExpiresAt }),
          areas: input.areas,
          ...drop({
            alias: input.alias,
            community_ids: input.communityIds,
            workspace_ids:
              input.communityIds === undefined
                ? (input.workspaceIds ?? [])
                : undefined,
          }),
          ...(input.acceptAdminUserRisk
            ? { accept_admin_user_risk: true }
            : {}),
        },
        signal,
        oneIntegration,
      ),
    updateIntegration: (
      orgId: string,
      integrationId: string,
      patch: IntegrationUpdate,
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "integrations/update",
        {
          ...integrationIn(orgId, integrationId),
          expected_revision: expectedRevision,
          ...drop({
            name: patch.name,
            enabled: patch.enabled,
            settings: patch.settings && settingsWire(patch.settings),
            secret:
              patch.apiKey === undefined
                ? undefined
                : { api_key: patch.apiKey },
            areas: patch.areas,
            community_ids: patch.communityIds,
            workspace_ids: patch.workspaceIds,
          }),
          ...(patch.acceptAdminUserRisk
            ? { accept_admin_user_risk: true }
            : {}),
          // `null` is a value here: it clears the expiry.
          ...(patch.secretExpiresAt === undefined
            ? {}
            : { secret_expires_at: patch.secretExpiresAt }),
        },
        signal,
        oneIntegration,
      ),
    /** Checks the stored key against Odoo; a failed check is still a reply. */
    verifyIntegration: (
      orgId: string,
      integrationId: string,
      signal: AbortSignal,
    ) =>
      read(
        "integrations/verify",
        integrationIn(orgId, integrationId),
        signal,
        oneIntegration,
      ),
    /** Destroys the stored key. Deleting the key in Odoo is the emergency stop. */
    deleteIntegration: (
      orgId: string,
      integrationId: string,
      signal: AbortSignal,
    ) =>
      read(
        "integrations/delete",
        integrationIn(orgId, integrationId),
        signal,
        () => undefined,
      ),

    listKnowledge: (
      orgId: string,
      signal: AbortSignal,
      filter: KnowledgeFilter = {},
    ) =>
      read(
        "knowledge/list",
        {
          org_id: orgId,
          ...drop({
            community_id: filter.communityId,
            include_deleted: filter.includeDeleted,
          }),
        },
        signal,
        parseKnowledgeList,
      ),
    /** Registers a base aiGentis granted; the same key replays the first reply. */
    createKnowledge: (
      orgId: string,
      idempotencyKey: string,
      input: KnowledgeCreate,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/create",
        {
          org_id: orgId,
          idempotency_key: idempotencyKey,
          community_id: input.communityId,
          name: input.name,
          description: input.description,
          ...("provider" in input
            ? { provider: input.provider }
            : { knowledge_base_id: input.knowledgeBaseId }),
        },
        signal,
        oneKnowledge,
      ),
    updateKnowledge: (
      orgId: string,
      knowledgeId: string,
      patch: KnowledgeUpdate,
      expectedRevision: number,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/update",
        {
          ...knowledgeIn(orgId, knowledgeId),
          expected_revision: expectedRevision,
          ...drop({
            name: patch.name,
            description: patch.description,
            community_id: patch.communityId,
          }),
        },
        signal,
        oneKnowledge,
      ),
    /** Agent requests waiting for an administrator (D97), oldest first; with
     * `history`, every request of the reader's communities, newest first. */
    listAgentDrafts: (
      orgId: string,
      filter: { communityId?: string | undefined; history?: boolean },
      signal: AbortSignal,
    ) =>
      read(
        "agent-drafts/list",
        {
          org_id: orgId,
          ...drop({ community_id: filter.communityId }),
          ...(filter.history ? { history: true } : {}),
        },
        signal,
        (value) => parseList(value, "drafts", parseAdminAgentDraft),
      ),
    /** Creates the agent for the person who asked; it is theirs, unattested
     * until their device sets it up. */
    approveAgentDraft: (orgId: string, draftId: string, signal: AbortSignal) =>
      read(
        "agent-drafts/approve",
        { org_id: orgId, draft_id: draftId },
        signal,
        oneDraft,
      ),
    rejectAgentDraft: (orgId: string, draftId: string, signal: AbortSignal) =>
      read(
        "agent-drafts/reject",
        { org_id: orgId, draft_id: draftId },
        signal,
        oneDraft,
      ),
    /** An own base: its state, sources and what it holds. */
    knowledgeStatus: (
      orgId: string,
      knowledgeId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/status",
        knowledgeIn(orgId, knowledgeId),
        signal,
        parseKnowledgeStatus,
      ),
    listKnowledgeFiles: (
      orgId: string,
      knowledgeId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/files/list",
        knowledgeIn(orgId, knowledgeId),
        signal,
        (value) => parseList(value, "files", parseKnowledgeFile),
      ),
    /** The file in state `uploading` and the presigned request that takes its bytes. */
    requestKnowledgeUpload: (
      orgId: string,
      knowledgeId: string,
      input: FileUploadRequest,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/files/upload-url",
        { ...knowledgeIn(orgId, knowledgeId), ...input },
        signal,
        (value) => ({
          file: parseOne(value, "file", parseKnowledgeFile),
          upload: parseFileUpload(value),
        }),
      ),
    commitKnowledgeFile: (
      orgId: string,
      knowledgeId: string,
      fileId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/files/commit",
        { ...knowledgeIn(orgId, knowledgeId), file_id: fileId },
        signal,
        (value) => parseOne(value, "file", parseKnowledgeFile),
      ),
    deleteKnowledgeFile: (
      orgId: string,
      knowledgeId: string,
      fileId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/files/delete",
        { ...knowledgeIn(orgId, knowledgeId), file_id: fileId },
        signal,
        () => undefined,
      ),
    addKnowledgeSource: (
      orgId: string,
      knowledgeId: string,
      input: SourceInput,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/sources/add",
        { ...knowledgeIn(orgId, knowledgeId), ...wireSource(input) },
        signal,
        (value) => parseOne(value, "source", parseKnowledgeSource),
      ),
    removeKnowledgeSource: (
      orgId: string,
      knowledgeId: string,
      sourceId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/sources/remove",
        { ...knowledgeIn(orgId, knowledgeId), source_id: sourceId },
        signal,
        () => undefined,
      ),
    /** Queues a manual run; refused with `sync_too_soon` and a wait inside 10 minutes of the last. */
    syncKnowledgeSource: (
      orgId: string,
      knowledgeId: string,
      sourceId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/sources/sync",
        { ...knowledgeIn(orgId, knowledgeId), source_id: sourceId },
        signal,
        parseSync,
      ),
    /** Removes it from Colmenis; a Bedrock base and its documents stay in AWS. */
    deleteKnowledge: (
      orgId: string,
      knowledgeId: string,
      signal: AbortSignal,
    ) =>
      read(
        "knowledge/delete",
        knowledgeIn(orgId, knowledgeId),
        signal,
        () => undefined,
      ),
  };
}
export type AdminClient = ReturnType<typeof createAdminClient>;
