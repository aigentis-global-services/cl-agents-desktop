// Types and runtime validation for the organization admin API
// (docs/admin-api-contract.md). The server is another team's code and may be
// ahead of or behind this client, so every reply is checked as it is read.
// A value outside a known set of strings becomes "unknown", never an error;
// a missing or mistyped field the panel needs is an invalid reply.

/** A reply that does not have the shape the contract promises. */
export class InvalidReply extends Error {}

type Raw = Record<string, unknown>;

function record(value: unknown, what: string): Raw {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new InvalidReply(`${what} is not an object`);
  return value as Raw;
}
function text(raw: Raw, key: string): string {
  const value = raw[key];
  if (typeof value !== "string") throw new InvalidReply(`${key} is not text`);
  return value;
}
function optionalText(raw: Raw, key: string): string | undefined {
  const value = raw[key];
  return typeof value === "string" ? value : undefined;
}
/** `{key: value}` when there is a value, else nothing, so an absent field stays absent. */
function optionalField<K extends string>(
  key: K,
  value: string | undefined,
): { [P in K]?: string } {
  return value ? ({ [key]: value } as { [P in K]?: string }) : {};
}
function nullableText(raw: Raw, key: string): string | null {
  const value = raw[key];
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new InvalidReply(`${key} is not text`);
  return value;
}
function number(raw: Raw, key: string): number {
  const value = raw[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new InvalidReply(`${key} is not a number`);
  return value;
}
function nullableNumber(raw: Raw, key: string): number | null {
  const value = raw[key];
  if (value === null || value === undefined) return null;
  return number(raw, key);
}
function integer(raw: Raw, key: string): number {
  const value = number(raw, key);
  if (!Number.isInteger(value)) throw new InvalidReply(`${key} is not whole`);
  return value;
}
function list<T>(raw: Raw, key: string, read: (item: unknown) => T): T[] {
  const value = raw[key];
  if (!Array.isArray(value)) throw new InvalidReply(`${key} is not a list`);
  return value.map(read);
}
function strings(raw: Raw, key: string): string[] {
  return list(raw, key, (item) => {
    if (typeof item !== "string")
      throw new InvalidReply(`${key} has a non-text item`);
    return item;
  });
}
/** A string from a set that may grow: anything else reads as "unknown". */
function oneOf<T extends string>(
  values: readonly T[],
  value: unknown,
): T | "unknown" {
  return values.find((candidate) => candidate === value) ?? "unknown";
}

// ---- Quotas ------------------------------------------------------------

export type Quota = Readonly<{
  maxAgents: number;
  /** The live agents one person may own in the organization (COL-446). Set
   * for an organization only, and only by servers that have the limit. */
  maxAgentsPerMember?: number;
  /** Set for an organization only. */
  maxWorkspaces: number | null;
  volumeGib: number;
  monthlyBudgetUsd: number;
  rpm: number;
  tpm: number;
}>;
/** The workspace fields an admin may set; each is optional. */
export type QuotaInput = Partial<
  Omit<Quota, "maxWorkspaces" | "maxAgentsPerMember">
>;

export function parseQuota(value: unknown): Quota {
  const raw = record(value, "quota");
  return {
    maxAgents: number(raw, "max_agents"),
    ...(typeof raw.max_agents_per_member === "number"
      ? { maxAgentsPerMember: raw.max_agents_per_member }
      : {}),
    maxWorkspaces: nullableNumber(raw, "max_workspaces"),
    volumeGib: number(raw, "volume_gib"),
    monthlyBudgetUsd: number(raw, "monthly_budget_usd"),
    rpm: number(raw, "rpm"),
    tpm: number(raw, "tpm"),
  };
}

export type QuotaUsage = Readonly<{
  workspaces?: number;
  agents: number;
  /** Null while the server has no measurement. */
  volumeUsedGib: number | null;
  spendUsd: number | null;
}>;
export type QuotaReport = Readonly<{
  /** Null for a community administrator, who sees no organization figures. */
  org: Readonly<{
    quota: Quota;
    usage: QuotaUsage & { workspaces: number };
  }> | null;
  workspaces: readonly Readonly<{
    workspaceId: string;
    name: string;
    quota: Quota;
    usage: QuotaUsage;
  }>[];
  defaults: Readonly<{ org: Quota; workspace: Quota }>;
}>;

function parseUsage(value: unknown): QuotaUsage {
  const raw = record(value, "usage");
  return {
    ...(typeof raw.workspaces === "number"
      ? { workspaces: raw.workspaces }
      : {}),
    agents: number(raw, "agents"),
    volumeUsedGib: nullableNumber(raw, "volume_used_gib"),
    spendUsd: nullableNumber(raw, "spend_usd"),
  };
}

export function parseQuotaReport(value: unknown): QuotaReport {
  const raw = record(value, "quotas");
  const org = raw.org === null ? null : record(raw.org, "org");
  const defaults = record(raw.defaults, "defaults");
  const usage = org ? parseUsage(org.usage) : undefined;
  return {
    org:
      org && usage
        ? {
            quota: parseQuota(org.quota),
            usage: { ...usage, workspaces: usage.workspaces ?? 0 },
          }
        : null,
    workspaces: list(raw, "workspaces", (item) => {
      const row = record(item, "workspace quota");
      return {
        workspaceId: text(row, "workspace_id"),
        name: text(row, "name"),
        quota: parseQuota(row.quota),
        usage: parseUsage(row.usage),
      };
    }),
    defaults: {
      org: parseQuota(defaults.org),
      workspace: parseQuota(defaults.workspace),
    },
  };
}

// ---- Organization ------------------------------------------------------

const ORG_STATUSES = [
  "active",
  "suspended",
  "offboarding",
  "not_provisioned",
] as const;
export type OrganizationStatus = (typeof ORG_STATUSES)[number] | "unknown";

/** How much of an organization the account administers: all of it, or only
 * some of its communities. A server that does not say means all of it. */
export type AdminScope = "organization" | "communities";

export type OrganizationSummary = Readonly<{
  orgId: string;
  alias: string;
  status: OrganizationStatus;
  adminScope: AdminScope;
  /** The communities a community administrator administers; null for an
   * organization administrator. */
  communityIds: readonly string[] | null;
}>;
export type Organization = Readonly<{
  orgId: string;
  alias: string;
  status: OrganizationStatus;
  quota: Quota;
  createdAt: string;
  updatedAt: string;
  revision: number;
}>;

/** What Builderlab says of an organization's language and the caller's role
 * (`organizations/get`). `defaultLocale` is absent while the organization sync
 * is off. */
export type OrganizationLanguage = Readonly<{
  role: string;
  defaultLocale: "es" | "en" | undefined;
}>;
export const LANGUAGES = ["es", "en"] as const;

export function parseOrganizationLanguage(
  value: unknown,
): OrganizationLanguage {
  const raw = record(value, "organization");
  return {
    role: text(raw, "role"),
    defaultLocale:
      raw.default_locale === "es" || raw.default_locale === "en"
        ? raw.default_locale
        : undefined,
  };
}

export function parseOrganizationSummary(value: unknown): OrganizationSummary {
  const raw = record(value, "organization");
  return {
    orgId: text(raw, "org_id"),
    alias: text(raw, "alias"),
    status: oneOf(ORG_STATUSES, raw.status),
    adminScope:
      raw.admin_scope === "communities" ? "communities" : "organization",
    communityIds:
      raw.admin_scope === "communities" && Array.isArray(raw.community_ids)
        ? strings(raw, "community_ids")
        : null,
  };
}
export function parseOrganization(value: unknown): Organization {
  const raw = record(value, "organization");
  return {
    ...parseOrganizationSummary(raw),
    quota: parseQuota(raw.quota),
    createdAt: text(raw, "created_at"),
    updatedAt: text(raw, "updated_at"),
    revision: integer(raw, "revision"),
  };
}

// ---- Workspaces --------------------------------------------------------

/** The harnesses this client knows by name; the set is open. */
export const KNOWN_HARNESSES = [
  "colmenis-agent",
  "goose",
  "claude-code",
] as const;
const WORKSPACE_STATUSES = ["active", "deleting"] as const;
const VOLUME_STATES = ["provisioning", "ready", "failed", "purged"] as const;

export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number] | "unknown";
export type VolumeState = (typeof VOLUME_STATES)[number] | "unknown";
export type ModelChoice = Readonly<{
  modelId: string;
  reasoningEffort: string;
}>;
export type Workspace = Readonly<{
  workspaceId: string;
  orgId: string;
  name: string;
  status: WorkspaceStatus;
  /** Harness ids as sent; one this client does not know is kept as is. */
  allowedHarnesses: readonly string[];
  defaultHarness: string;
  connectionId: string;
  allowedModels: readonly string[];
  defaultModel: ModelChoice | null;
  quota: Quota;
  volume: Readonly<{
    state: VolumeState;
    usedGib: number | null;
    measuredAt: string | null;
  }>;
  agentCount: number;
  memberCount: number;
  purgeAfter: string | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}>;

export function parseWorkspace(value: unknown): Workspace {
  const raw = record(value, "workspace");
  const volume = record(raw.volume, "volume");
  const defaultModel =
    raw.default_model && typeof raw.default_model === "object"
      ? record(raw.default_model, "default_model")
      : undefined;
  return {
    workspaceId: text(raw, "workspace_id"),
    orgId: text(raw, "org_id"),
    name: text(raw, "name"),
    status: oneOf(WORKSPACE_STATUSES, raw.status),
    allowedHarnesses: strings(raw, "allowed_harnesses"),
    defaultHarness: text(raw, "default_harness"),
    connectionId: text(raw, "connection_id"),
    allowedModels: strings(raw, "allowed_models"),
    defaultModel: defaultModel
      ? {
          modelId: text(defaultModel, "model_id"),
          reasoningEffort: text(defaultModel, "reasoning_effort"),
        }
      : null,
    quota: parseQuota(raw.quota),
    volume: {
      state: oneOf(VOLUME_STATES, volume.state),
      usedGib: nullableNumber(volume, "used_gib"),
      measuredAt: nullableText(volume, "measured_at"),
    },
    agentCount: integer(raw, "agent_count"),
    memberCount: integer(raw, "member_count"),
    purgeAfter: nullableText(raw, "purge_after"),
    createdAt: text(raw, "created_at"),
    updatedAt: text(raw, "updated_at"),
    revision: integer(raw, "revision"),
  };
}

// ---- Community settings ------------------------------------------------

const COMMUNITY_STATUSES = ["active", "archived", "deleting"] as const;
export type CommunityStatus = (typeof COMMUNITY_STATUSES)[number] | "unknown";

/** What a community lets its agents use (contract section 4.2, organization
 * model). `slug`, `host` and `status` are Builderlab's, copied here. */
export type CommunitySettings = Readonly<{
  communityId: string;
  orgId: string;
  slug: string | null;
  host: string | null;
  status: CommunityStatus;
  allowedHarnesses: readonly string[];
  defaultHarness: string;
  /** One connection until communities may choose several. */
  connectionIds: readonly string[];
  allowedModels: readonly string[];
  defaultModel: ModelChoice | null;
  /** The monthly budget of each person's local agent key; null while unset. */
  localGatewayBudgetUsd: number | null;
  quota: Quota;
  volume: Readonly<{
    state: VolumeState;
    usedGib: number | null;
    measuredAt: string | null;
  }>;
  agentCount: number;
  /** The integration accounts the organization shared with this community
   * (read-only here). */
  integrationAccountIds: readonly string[];
  /** The knowledge bases the community owns. */
  knowledgeIds: readonly string[];
  /** The bases agents of the community may search; the owned ones where the
   * runtime does not say. */
  enabledKnowledgeIds: readonly string[];
  /** The settings row's id, which `knowledge/*` and `integrations/*` name in
   * their `workspace_ids`; null where the runtime does not say. */
  workspaceId: string | null;
  revision: number;
}>;

export function parseCommunitySettings(value: unknown): CommunitySettings {
  const raw = record(value, "settings");
  const volume = record(raw.volume, "volume");
  const defaultModel =
    raw.default_model && typeof raw.default_model === "object"
      ? record(raw.default_model, "default_model")
      : undefined;
  const gateway =
    raw.local_gateway && typeof raw.local_gateway === "object"
      ? record(raw.local_gateway, "local_gateway")
      : undefined;
  return {
    communityId: text(raw, "community_id"),
    orgId: text(raw, "org_id"),
    slug: nullableText(raw, "slug"),
    host: nullableText(raw, "host"),
    status: oneOf(COMMUNITY_STATUSES, raw.status),
    allowedHarnesses: strings(raw, "allowed_harnesses"),
    defaultHarness: text(raw, "default_harness"),
    connectionIds: strings(raw, "connection_ids"),
    allowedModels: strings(raw, "allowed_models"),
    defaultModel: defaultModel
      ? {
          modelId: text(defaultModel, "model_id"),
          reasoningEffort: text(defaultModel, "reasoning_effort"),
        }
      : null,
    localGatewayBudgetUsd: gateway
      ? nullableNumber(gateway, "monthly_budget_usd")
      : null,
    quota: parseQuota(raw.quota),
    volume: {
      state: oneOf(VOLUME_STATES, volume.state),
      usedGib: nullableNumber(volume, "used_gib"),
      measuredAt: nullableText(volume, "measured_at"),
    },
    agentCount: integer(raw, "agent_count"),
    integrationAccountIds: Array.isArray(raw.integration_account_ids)
      ? strings(raw, "integration_account_ids")
      : [],
    knowledgeIds: Array.isArray(raw.knowledge_ids)
      ? strings(raw, "knowledge_ids")
      : [],
    enabledKnowledgeIds: Array.isArray(raw.enabled_knowledge_ids)
      ? strings(raw, "enabled_knowledge_ids")
      : Array.isArray(raw.knowledge_ids)
        ? strings(raw, "knowledge_ids")
        : [],
    workspaceId: optionalText(raw, "workspace_id") ?? null,
    revision: integer(raw, "revision"),
  };
}

// ---- Connections -------------------------------------------------------

export const CONNECTION_KINDS = [
  "aigentis_bedrock",
  "customer_bedrock",
  "customer_anthropic",
  "customer_openai_compatible",
] as const;
const CONNECTION_STATUSES = [
  "pending_verification",
  "active",
  "failed",
] as const;
const VERIFICATION_RESULTS = ["succeeded", "failed"] as const;

export type ConnectionKind = (typeof CONNECTION_KINDS)[number] | "unknown";
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number] | "unknown";
export type ConnectionModel = Readonly<{
  modelId: string;
  name: string;
  upstreamModel: string;
  displayName: string;
  reasoningEfforts: readonly string[];
  fast: boolean;
}>;
export type ConnectionSettings = Readonly<{
  roleArn?: string;
  region?: string;
  /** Issued by the server; the customer puts it in the role's trust policy. */
  externalId?: string;
  trustedPrincipalArn?: string;
  baseUrl?: string;
}>;
export type Verification = Readonly<{
  result: "succeeded" | "failed" | "unknown";
  /** Verification error codes are an open set; shown through `verificationMessage`. */
  errorCode: string | null;
  at: string | null;
}>;
/** Secrets are write-only: only whether one is stored, and when it changed. */
export type Connection = Readonly<{
  connectionId: string;
  orgId: string;
  name: string;
  kind: ConnectionKind;
  status: ConnectionStatus;
  settings: ConnectionSettings;
  hasSecret: boolean;
  secretUpdatedAt: string | null;
  models: readonly ConnectionModel[];
  lastVerification: Verification | null;
  workspaceCount: number;
  createdAt: string;
  updatedAt: string;
  revision: number;
}>;

function parseModel(value: unknown): ConnectionModel {
  const raw = record(value, "model");
  const modelId = text(raw, "model_id");
  return {
    modelId,
    name: optionalText(raw, "name") ?? modelId,
    upstreamModel: optionalText(raw, "upstream_model") ?? "",
    displayName: optionalText(raw, "display_name") ?? modelId,
    reasoningEfforts: Array.isArray(raw.reasoning_efforts)
      ? raw.reasoning_efforts.filter(
          (effort): effort is string => typeof effort === "string",
        )
      : [],
    fast: raw.fast === true,
  };
}

export function parseConnection(value: unknown): Connection {
  const raw = record(value, "connection");
  const settings = record(raw.settings ?? {}, "settings");
  const verification =
    raw.last_verification && typeof raw.last_verification === "object"
      ? record(raw.last_verification, "last_verification")
      : undefined;
  return {
    connectionId: text(raw, "connection_id"),
    orgId: text(raw, "org_id"),
    name: text(raw, "name"),
    kind: oneOf(CONNECTION_KINDS, raw.kind),
    status: oneOf(CONNECTION_STATUSES, raw.status),
    settings: {
      ...(optionalText(settings, "role_arn") !== undefined
        ? { roleArn: optionalText(settings, "role_arn") as string }
        : {}),
      ...(optionalText(settings, "region") !== undefined
        ? { region: optionalText(settings, "region") as string }
        : {}),
      ...(optionalText(settings, "external_id") !== undefined
        ? { externalId: optionalText(settings, "external_id") as string }
        : {}),
      ...(optionalText(settings, "trusted_principal_arn") !== undefined
        ? {
            trustedPrincipalArn: optionalText(
              settings,
              "trusted_principal_arn",
            ) as string,
          }
        : {}),
      ...(optionalText(settings, "base_url") !== undefined
        ? { baseUrl: optionalText(settings, "base_url") as string }
        : {}),
    },
    hasSecret: raw.has_secret === true,
    secretUpdatedAt: nullableText(raw, "secret_updated_at"),
    models: list(raw, "models", parseModel),
    lastVerification: verification
      ? {
          result: oneOf(VERIFICATION_RESULTS, verification.result),
          errorCode: nullableText(verification, "error_code"),
          at: nullableText(verification, "at"),
        }
      : null,
    workspaceCount: integer(raw, "workspace_count"),
    createdAt: text(raw, "created_at"),
    updatedAt: text(raw, "updated_at"),
    revision: integer(raw, "revision"),
  };
}

// ---- Members and directory --------------------------------------------

const MEMBER_ROLES = ["member", "admin"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number] | "unknown";
export type Member = Readonly<{
  subject: string;
  role: MemberRole;
  isDefault: boolean;
  email?: string;
  name?: string;
  addedAt: string;
}>;
export type Person = Readonly<{
  subject: string;
  email?: string;
  name?: string;
}>;

export function parseMember(value: unknown): Member {
  const raw = record(value, "member");
  const email = optionalText(raw, "email");
  const name = optionalText(raw, "name");
  return {
    subject: text(raw, "subject"),
    role: oneOf(MEMBER_ROLES, raw.role),
    isDefault: raw.is_default === true,
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
    addedAt: text(raw, "added_at"),
  };
}
export function parsePerson(value: unknown): Person {
  const raw = record(value, "person");
  const email = optionalText(raw, "email");
  const name = optionalText(raw, "name");
  return {
    subject: text(raw, "subject"),
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
  };
}

// ---- Knowledge bases ---------------------------------------------------

export const KNOWLEDGE_PROVIDERS = ["bedrock", "colmenis"] as const;
export const VECTOR_STORE_STATES = ["registered", "pending", "failed"] as const;

export type Knowledge = Readonly<{
  knowledgeId: string;
  orgId: string;
  /** The one community whose agents may search the base. */
  communityId: string;
  provider: (typeof KNOWLEDGE_PROVIDERS)[number] | "unknown";
  name: string;
  description: string;
  /** The base in AWS, which never changes; null for a base that has none. */
  knowledgeBaseId: string | null;
  /** Whether the search index is registered with the model gateway. */
  vectorStore: Readonly<{
    id: string | null;
    state: (typeof VECTOR_STORE_STATES)[number] | "unknown";
  }>;
  /** Several communities could search it before bases had one community; no
   * agent can until an organization administrator picks its community. */
  paused: boolean;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  /** Set on a deleted base, which only `include_deleted` lists. */
  deletedAt: string | null;
  revision: number;
}>;
export type KnowledgeList = Readonly<{
  knowledge: Knowledge[];
  /** Bases aiGentis granted that nobody registered, by AWS id. */
  available: string[];
}>;

export function parseKnowledge(value: unknown): Knowledge {
  const raw = record(value, "knowledge");
  const store =
    raw.vector_store && typeof raw.vector_store === "object"
      ? record(raw.vector_store, "vector_store")
      : {};
  return {
    knowledgeId: text(raw, "knowledge_id"),
    orgId: text(raw, "org_id"),
    communityId: text(raw, "community_id"),
    // A reply without a provider comes from a runtime that only had Bedrock.
    provider:
      raw.provider === undefined
        ? "bedrock"
        : oneOf(KNOWLEDGE_PROVIDERS, raw.provider),
    name: text(raw, "name"),
    description: text(raw, "description"),
    knowledgeBaseId: nullableText(raw, "knowledge_base_id"),
    vectorStore: {
      id: nullableText(store, "id"),
      state: oneOf(VECTOR_STORE_STATES, store.state),
    },
    paused: raw.paused === true,
    createdAt: text(raw, "created_at"),
    createdBy: nullableText(raw, "created_by"),
    updatedAt: text(raw, "updated_at"),
    updatedBy: nullableText(raw, "updated_by"),
    deletedAt: nullableText(raw, "deleted_at"),
    revision: integer(raw, "revision"),
  };
}

export function parseKnowledgeList(value: unknown): KnowledgeList {
  const raw = record(value, "reply");
  return {
    knowledge: list(raw, "knowledge", parseKnowledge),
    available: list(raw, "available", (item) =>
      text(record(item, "available base"), "knowledge_base_id"),
    ),
  };
}

// ---- Own knowledge bases: files and sources ---------------------------

export const FILE_STATES = [
  "uploading",
  "pending",
  "indexing",
  "indexed",
  "failed",
  "too_large",
  "unsupported",
  "deleted",
] as const;
export const SOURCE_KINDS = ["upload", "web", "git"] as const;
export const SYNC_SCHEDULES = ["manual", "daily", "weekly"] as const;
export const RUN_STATES = [
  "queued",
  "running",
  "succeeded",
  "failed",
  "quota_exceeded",
  "too_large",
  "cancelled",
  "paused_budget",
] as const;

export type KnowledgeFile = Readonly<{
  fileId: string;
  sourceId: string | null;
  path: string;
  name: string;
  mime: string;
  size: number;
  state: (typeof FILE_STATES)[number] | "unknown";
  /** Why a file is `failed`, `too_large` or `unsupported`. */
  reason: string | null;
  pages: number | null;
  /** The page URL or `repo@commit:path` a fetched file came from. */
  source: string | null;
  updatedAt: string;
}>;
export type FileUpload = Readonly<{
  url: string;
  headers: Readonly<Record<string, string>>;
  expiresAt: string;
}>;
export type SourceRun = Readonly<{
  runId: string;
  trigger: "schedule" | "manual" | "unknown";
  state: (typeof RUN_STATES)[number] | "unknown";
  reason: string | null;
  pagesFetched: number;
  filesChanged: number;
  filesRemoved: number;
  commit: string | null;
  finishedAt: string | null;
}>;
export type KnowledgeSource = Readonly<{
  sourceId: string;
  kind: (typeof SOURCE_KINDS)[number] | "unknown";
  schedule: (typeof SYNC_SCHEDULES)[number] | "unknown" | null;
  /** The seeds of a web source, or the repository of a Git one. */
  target: string;
  seeds: readonly string[];
  pathPrefix: string | null;
  maxDepth: number | null;
  maxPages: number | null;
  repository: string | null;
  branch: string | null;
  include: readonly string[];
  exclude: readonly string[];
  nextSyncAt: string | null;
  lastSyncAt: string | null;
  lastRun: SourceRun | null;
}>;
export type KnowledgeStats = Readonly<{
  files: number;
  bytes: number;
  indexedPages: number;
  lastIndexedAt: string | null;
}>;
export type KnowledgeStatus = Readonly<{
  knowledge: Knowledge;
  /** `archived`: the community is archived, nothing is searched or indexed. */
  status: "active" | "archived" | "unknown";
  sources: readonly KnowledgeSource[];
  stats: KnowledgeStats;
}>;

export function parseKnowledgeFile(value: unknown): KnowledgeFile {
  const raw = record(value, "file");
  return {
    fileId: text(raw, "file_id"),
    sourceId: nullableText(raw, "source_id"),
    path: text(raw, "path"),
    name: optionalText(raw, "name") ?? text(raw, "path"),
    mime: optionalText(raw, "mime") ?? "",
    size: number(raw, "size"),
    state: oneOf(FILE_STATES, raw.state),
    reason: nullableText(raw, "reason"),
    pages: nullableNumber(raw, "pages"),
    source: nullableText(raw, "source"),
    updatedAt: optionalText(raw, "updated_at") ?? "",
  };
}

export function parseFileUpload(value: unknown): FileUpload {
  const raw = record(record(value, "reply").upload, "upload");
  const headers = record(raw.headers ?? {}, "headers");
  return {
    url: text(raw, "url"),
    headers: Object.fromEntries(
      Object.entries(headers).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    ),
    expiresAt: text(raw, "expires_at"),
  };
}

function parseRun(value: unknown): SourceRun | null {
  if (value === null || value === undefined) return null;
  const raw = record(value, "run");
  return {
    runId: text(raw, "run_id"),
    trigger:
      raw.trigger === "schedule" || raw.trigger === "manual"
        ? raw.trigger
        : "unknown",
    state: oneOf(RUN_STATES, raw.state),
    reason: nullableText(raw, "reason"),
    pagesFetched: nullableNumber(raw, "pages_fetched") ?? 0,
    filesChanged: nullableNumber(raw, "files_changed") ?? 0,
    filesRemoved: nullableNumber(raw, "files_removed") ?? 0,
    commit: nullableText(raw, "commit"),
    finishedAt: nullableText(raw, "finished_at"),
  };
}
/** The answer to a manual sync: `queued` is false when the run already queued or running was returned. */
export function parseSync(value: unknown): { queued: boolean; run: SourceRun } {
  const raw = record(value, "reply");
  const run = parseRun(raw.run);
  if (!run) throw new InvalidReply("run is missing");
  return { queued: raw.queued === true, run };
}

export function parseKnowledgeSource(value: unknown): KnowledgeSource {
  const raw = record(value, "source");
  const config = raw.config ? record(raw.config, "config") : {};
  const words = (key: string) =>
    Array.isArray(config[key])
      ? (config[key] as unknown[]).filter(
          (item): item is string => typeof item === "string",
        )
      : [];
  const seeds = words("seeds");
  const repository = nullableText(config, "repository");
  return {
    sourceId: text(raw, "source_id"),
    kind: oneOf(SOURCE_KINDS, raw.kind),
    schedule:
      raw.schedule === null || raw.schedule === undefined
        ? null
        : oneOf(SYNC_SCHEDULES, raw.schedule),
    target: repository ?? seeds.join(", "),
    seeds,
    pathPrefix: nullableText(config, "path_prefix"),
    maxDepth: nullableNumber(config, "max_depth"),
    maxPages: nullableNumber(config, "max_pages"),
    repository,
    branch: nullableText(config, "branch"),
    include: words("include"),
    exclude: words("exclude"),
    nextSyncAt: nullableText(raw, "next_sync_at"),
    lastSyncAt: nullableText(raw, "last_sync_at"),
    lastRun: parseRun(raw.last_run),
  };
}

export function parseKnowledgeStatus(value: unknown): KnowledgeStatus {
  const raw = record(value, "reply");
  const stats = record(raw.stats, "stats");
  return {
    knowledge: parseKnowledge(raw.knowledge),
    status:
      raw.status === "active" || raw.status === "archived"
        ? raw.status
        : "unknown",
    sources: list(raw, "sources", parseKnowledgeSource),
    stats: {
      files: nullableNumber(stats, "files") ?? 0,
      bytes: nullableNumber(stats, "bytes") ?? 0,
      indexedPages: nullableNumber(stats, "indexed_pages") ?? 0,
      lastIndexedAt: nullableText(stats, "last_indexed_at"),
    },
  };
}

// ---- Agents ------------------------------------------------------------

const AGENT_STATUSES = ["unattested", "active", "suspended", "moving"] as const;
const SUSPENDED_REASONS = [
  "admin",
  "owner_inactive",
  "organization_suspended",
] as const;
const RUNTIME_STATES = [
  "pending",
  "running",
  "stopped",
  "failed",
  "unknown",
] as const;
const MODEL_STATUSES = [
  "valid",
  "setup_required",
  "model_unavailable",
  "effort_unsupported",
] as const;

const PLATFORM_NOTICES = [
  "model_fallback",
  "no_model",
  "budget_reached",
] as const;

export type PlatformNotice = (typeof PLATFORM_NOTICES)[number];
export type AgentStatus = (typeof AGENT_STATUSES)[number] | "unknown";
export type SuspendedReason = (typeof SUSPENDED_REASONS)[number] | "unknown";
export type RuntimeState = (typeof RUNTIME_STATES)[number];
export type ModelStatus = (typeof MODEL_STATUSES)[number] | "unknown";

/** An agent as an administrator sees it. The access lists are only counted. */
export type Agent = Readonly<{
  agentId: string;
  name: string;
  ownerSubject: string;
  workspaceId: string;
  /** The community the agent belongs to for life; null before the
   * organization model backfilled it. */
  communityId: string | null;
  /** The agent it was copied from, when it is a duplicate. */
  duplicatedFrom: string | null;
  harness: string;
  modelId: string | null;
  reasoningEffort: string | null;
  /** Null while the model gateway does not answer: no warning is shown. */
  modelStatus: ModelStatus | null;
  status: AgentStatus;
  /** Set only while suspended. */
  suspendedReason: SuspendedReason | null;
  runtimeState: RuntimeState;
  /** "platform" for an agent the platform manages for a community: it has no
   * account owner and can't be deleted or copied. Older runtimes omit it. */
  managedBy: "person" | "platform";
  /** Why a platform agent is limited; null when it is not, or unknown. */
  platformNotice: PlatformNotice | null;
  access: Readonly<{ sharing: boolean; people: number; channels: number }>;
  /** The integration accounts the agent is pinned to: null uses every
   * account shared with its community; a list is an explicit subset of
   * them, and an empty one means none. Older runtimes omit it (null). */
  integrationAccountIds: readonly string[] | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}>;

export function parseAgent(value: unknown): Agent {
  const raw = record(value, "agent");
  const access = record(raw.access, "access");
  if (typeof access.sharing !== "boolean")
    throw new InvalidReply("sharing is not a flag");
  const reason = nullableText(raw, "suspended_reason");
  return {
    agentId: text(raw, "agent_id"),
    name: text(raw, "agent_name"),
    ownerSubject: text(raw, "owner_subject"),
    workspaceId: text(raw, "workspace_id"),
    communityId: nullableText(raw, "community_id"),
    duplicatedFrom: nullableText(raw, "duplicated_from"),
    harness: text(raw, "harness"),
    modelId: nullableText(raw, "model_id"),
    reasoningEffort: nullableText(raw, "reasoning_effort"),
    modelStatus:
      raw.model_status === null || raw.model_status === undefined
        ? null
        : oneOf(MODEL_STATUSES, raw.model_status),
    status: oneOf(AGENT_STATUSES, raw.status),
    suspendedReason: reason === null ? null : oneOf(SUSPENDED_REASONS, reason),
    runtimeState: oneOf(RUNTIME_STATES, raw.runtime_state),
    managedBy: raw.managed_by === "platform" ? "platform" : "person",
    platformNotice:
      PLATFORM_NOTICES.find((notice) => notice === raw.platform_notice) ?? null,
    access: {
      sharing: access.sharing,
      people: integer(access, "people"),
      channels: integer(access, "channels"),
    },
    integrationAccountIds: Array.isArray(raw.integration_account_ids)
      ? strings(raw, "integration_account_ids")
      : null,
    createdAt: text(raw, "created_at"),
    updatedAt: text(raw, "updated_at"),
    revision: integer(raw, "revision"),
  };
}

// ---- Local agents ------------------------------------------------------

const LOCAL_ACCESS = ["active", "inactive", "revoked"] as const;
const CHANNEL_ROLES = ["owner", "admin", "member", "guest", "bot"] as const;

export type LocalAccess = (typeof LOCAL_ACCESS)[number] | "unknown";
export type ChannelRole = (typeof CHANNEL_ROLES)[number] | "unknown";

export type LocalChannel = Readonly<{
  communityHost: string;
  channelId: string;
  channelName: string;
  role: ChannelRole;
  joinedAt: string | null;
  messages: number;
  lastMessageAt: string | null;
}>;

/** An agent that runs on a person's computer, as the relay and BuilderLab know it. */
export type LocalAgent = Readonly<{
  agentPubkey: string;
  /** Null when its relay profile has no name. */
  agentName: string | null;
  ownerSubject: string;
  access: LocalAccess;
  firstSeenAt: string;
  lastSeenAt: string;
  grantExpiresAt: string | null;
  revokedAt: string | null;
  lastActivityAt: string | null;
  /** Null, like `channels`, while the relay could not be read. */
  messages: number | null;
  channels: readonly LocalChannel[] | null;
  channelsTruncated: boolean;
}>;

function nullableInteger(raw: Raw, key: string): number | null {
  return raw[key] === null || raw[key] === undefined ? null : integer(raw, key);
}

function parseLocalChannel(value: unknown): LocalChannel {
  const raw = record(value, "channel");
  return {
    communityHost: text(raw, "community_host"),
    channelId: text(raw, "channel_id"),
    channelName: text(raw, "channel_name"),
    role: oneOf(CHANNEL_ROLES, raw.role),
    joinedAt: nullableText(raw, "joined_at"),
    messages: integer(raw, "messages"),
    lastMessageAt: nullableText(raw, "last_message_at"),
  };
}

export function parseLocalAgent(value: unknown): LocalAgent {
  const raw = record(value, "local agent");
  return {
    agentPubkey: text(raw, "agent_pubkey"),
    agentName: nullableText(raw, "agent_name"),
    ownerSubject: text(raw, "owner_subject"),
    access: oneOf(LOCAL_ACCESS, raw.access),
    firstSeenAt: text(raw, "first_seen_at"),
    lastSeenAt: text(raw, "last_seen_at"),
    grantExpiresAt: nullableText(raw, "grant_expires_at"),
    revokedAt: nullableText(raw, "revoked_at"),
    lastActivityAt: nullableText(raw, "last_activity_at"),
    messages: nullableInteger(raw, "messages"),
    channels:
      raw.channels === null || raw.channels === undefined
        ? null
        : list(raw, "channels", parseLocalChannel),
    channelsTruncated: raw.channels_truncated === true,
  };
}

// ---- Spend -------------------------------------------------------------

export type Tokens = Readonly<{ input: number; output: number }>;
export type WorkspaceSpend = Readonly<{
  workspaceId: string;
  name: string;
  /** The community this group is, where the runtime says (additive). */
  communityId?: string;
  /** The community's name; `name` is the older label. */
  communityName?: string;
  spendUsd: number;
  tokens: Tokens;
  budgetUsd: number | null;
}>;
export type AgentSpend = Readonly<{
  agentId: string;
  name: string;
  workspaceId: string;
  /** The agent's community, where the runtime says (additive). */
  communityId?: string;
  ownerSubject: string;
  /** Deleted agents are listed from their tombstones. */
  deleted: boolean;
  spendUsd: number;
  tokens: Tokens;
}>;
export type SpendSummary = Readonly<{
  periodStart: string;
  asOf: string;
  totalUsd: number;
  totalTokens: Tokens;
  budgetUsd: number | null;
  workspaces: readonly WorkspaceSpend[];
  agents: readonly AgentSpend[];
  /** More agents spent than the summary lists. */
  agentsTruncated: boolean;
  /** Null for a community administrator, who sees no organization figures. */
  unattributedUsd: number | null;
  /** Who spent through a gateway key this month, with their local agents.
   * Absent on a runtime that does not report them. */
  people?: readonly PersonSpend[];
  /** More people than the summary lists. */
  peopleTruncated?: boolean;
  /** What each own knowledge base spent this month on embeddings. Absent on
   * a runtime that does not report it. */
  knowledge?: readonly KnowledgeSpend[];
}>;
export type KnowledgeSpend = Readonly<{
  knowledgeId: string;
  communityId: string;
  name: string;
  deleted: boolean;
  spendUsd: number;
  inputTokens: number;
  outputTokens: number;
}>;
/** What a local agent, run on a person's computer, spent through their key. */
export type LocalAgentSpend = Readonly<{
  /** The agent's Nostr key (hex), as its calls tagged themselves: reported by
   * the desktop, so attribution rather than proof. */
  agentPubkey: string;
  spendUsd: number;
  tokens: Tokens;
}>;
export const GATEWAY_ACCESS = ["enabled", "revoked"] as const;
export type GatewayAccess = (typeof GATEWAY_ACCESS)[number] | "unknown";
export type PersonSpend = Readonly<{
  subject: string;
  spendUsd: number;
  tokens: Tokens;
  /** The monthly budget of the person's key. */
  budgetUsd: number | null;
  gatewayAccess: GatewayAccess;
  /** The live key's expiry; null without one. */
  keyExpiresAt: string | null;
  localAgents: readonly LocalAgentSpend[];
  /** Spend of the person's key that names no local agent. */
  untaggedUsd: number;
}>;
export type GatewayAccessChange = Readonly<{
  subject: string;
  gatewayAccess: GatewayAccess;
  revokedAt: string | null;
}>;

function parseTokens(raw: Raw): Tokens {
  const tokens = record(raw.tokens, "tokens");
  return { input: number(tokens, "input"), output: number(tokens, "output") };
}

function parsePersonSpend(item: unknown): PersonSpend {
  const row = record(item, "person spend");
  return {
    subject: text(row, "subject"),
    spendUsd: number(row, "spend_usd"),
    tokens: parseTokens(row),
    budgetUsd: nullableNumber(row, "budget_usd"),
    gatewayAccess: oneOf(GATEWAY_ACCESS, row.gateway_access),
    keyExpiresAt: nullableText(row, "key_expires_at"),
    localAgents: list(row, "local_agents", (agent) => {
      const local = record(agent, "local agent spend");
      return {
        agentPubkey: text(local, "agent_pubkey"),
        spendUsd: number(local, "spend_usd"),
        tokens: parseTokens(local),
      };
    }),
    untaggedUsd: nullableNumber(row, "untagged_usd") ?? 0,
  };
}

export function parseGatewayAccess(value: unknown): GatewayAccessChange {
  const raw = record(value, "gateway access");
  return {
    subject: text(raw, "subject"),
    gatewayAccess: oneOf(GATEWAY_ACCESS, raw.gateway_access),
    revokedAt: nullableText(raw, "revoked_at"),
  };
}

export function parseSpendSummary(value: unknown): SpendSummary {
  const raw = record(value, "spend");
  if (typeof raw.agents_truncated !== "boolean")
    throw new InvalidReply("agents_truncated is not a flag");
  const total = record(raw.total_tokens, "total_tokens");
  return {
    periodStart: text(raw, "period_start"),
    asOf: text(raw, "as_of"),
    totalUsd: number(raw, "total_usd"),
    totalTokens: {
      input: number(total, "input"),
      output: number(total, "output"),
    },
    budgetUsd: nullableNumber(raw, "budget_usd"),
    workspaces: list(raw, "workspaces", (item) => {
      const row = record(item, "workspace spend");
      return {
        workspaceId: text(row, "workspace_id"),
        name: text(row, "name"),
        ...optionalField("communityId", optionalText(row, "community_id")),
        ...optionalField("communityName", optionalText(row, "community_name")),
        spendUsd: number(row, "spend_usd"),
        tokens: parseTokens(row),
        budgetUsd: nullableNumber(row, "budget_usd"),
      };
    }),
    agents: list(raw, "agents", (item) => {
      const row = record(item, "agent spend");
      if (typeof row.deleted !== "boolean")
        throw new InvalidReply("deleted is not a flag");
      return {
        agentId: text(row, "agent_id"),
        name: text(row, "agent_name"),
        workspaceId: text(row, "workspace_id"),
        ...optionalField("communityId", optionalText(row, "community_id")),
        ownerSubject: text(row, "owner_subject"),
        deleted: row.deleted,
        spendUsd: number(row, "spend_usd"),
        tokens: parseTokens(row),
      };
    }),
    agentsTruncated: raw.agents_truncated,
    unattributedUsd: nullableNumber(raw, "unattributed_usd"),
    ...(Array.isArray(raw.knowledge)
      ? {
          knowledge: list(raw, "knowledge", (item) => {
            const row = record(item, "knowledge spend");
            return {
              knowledgeId: text(row, "knowledge_id"),
              communityId: text(row, "community_id"),
              name: text(row, "name"),
              deleted: row.deleted === true,
              spendUsd: number(row, "spend_usd"),
              inputTokens: nullableNumber(row, "input_tokens") ?? 0,
              outputTokens: nullableNumber(row, "output_tokens") ?? 0,
            };
          }),
        }
      : {}),
    ...(Array.isArray(raw.people)
      ? {
          people: list(raw, "people", parsePersonSpend),
          peopleTruncated: raw.people_truncated === true,
        }
      : {}),
  };
}

// ---- Users -------------------------------------------------------------

/** A person of the organization as BuilderLab recorded them at their last
 * sign-in, with the agents they own and this month's spend. */
export type OrgUser = Readonly<{
  subject: string;
  email?: string;
  name?: string;
  /** Keycloak realm roles that matter to Colmenis, as of the last sign-in. */
  roles: readonly string[];
  /** In the organization's administrators group at the last sign-in. */
  orgAdmin: boolean;
  lastSignInAt: string;
  /** Set when an operator revoked access after the last sign-in. */
  accessRevokedAt: string | null;
  /** Agents they own that are not deleted. */
  agents: number;
  /** Null while spend cannot be read. */
  spendUsd: number | null;
}>;
export type UsersPage = Page<OrgUser> &
  Readonly<{
    /** The month spend covers; null while spend cannot be read. */
    spend: Readonly<{ periodStart: string; asOf: string }> | null;
  }>;

export function parseOrgUser(value: unknown): OrgUser {
  const raw = record(value, "user");
  if (typeof raw.org_admin !== "boolean")
    throw new InvalidReply("org_admin is not a flag");
  const email = optionalText(raw, "email");
  const name = optionalText(raw, "name");
  return {
    subject: text(raw, "subject"),
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
    roles: strings(raw, "roles"),
    orgAdmin: raw.org_admin,
    lastSignInAt: text(raw, "last_sign_in_at"),
    accessRevokedAt: nullableText(raw, "access_revoked_at"),
    agents: integer(raw, "agents"),
    spendUsd: nullableNumber(raw, "spend_usd"),
  };
}

export function parseUsersPage(value: unknown): UsersPage {
  const raw = record(value, "reply");
  const spend =
    raw.spend === null || raw.spend === undefined
      ? null
      : record(raw.spend, "spend");
  return {
    ...parsePage(value, "users", parseOrgUser),
    spend: spend && {
      periodStart: text(spend, "period_start"),
      asOf: text(spend, "as_of"),
    },
  };
}

// ---- Integrations ------------------------------------------------------

export const INTEGRATION_AREAS = ["contacts", "sales", "inventory"] as const;
export type IntegrationArea = (typeof INTEGRATION_AREAS)[number];
export type AreaAccess = "none" | "read";
export type AreaCheck =
  | "ok"
  | "can_write"
  | "not_permitted"
  | "unavailable"
  | "unknown";
const AREA_CHECKS = [
  "ok",
  "can_write",
  "not_permitted",
  "unavailable",
] as const;
const INTEGRATION_STATUSES = ["active", "failed"] as const;
const ENVIRONMENTS = ["production", "staging"] as const;

export type IntegrationVerification = Readonly<{
  result: "succeeded" | "failed" | "unknown";
  /** An open set; shown through `integrationFailureText`. */
  errorCode: string | null;
  at: string | null;
  odooVersion: string | null;
  userName: string | null;
  companies: readonly string[];
  /** Only the areas that were granted. */
  areas: Readonly<Partial<Record<IntegrationArea, AreaCheck>>>;
  /** Codes that don't fail the check, such as `administrator_user`. */
  warnings: readonly string[];
}>;
/** Who accepted that the stored key's Odoo user has the Settings right. */
export type AdminUserRiskAcceptance = Readonly<{
  acceptedBy: string;
  acceptedAt: string;
}>;
/** How an account stands now (contract §4.10): `expired` and `failed` accounts
 * give agents nothing; `expiring` is within 14 days of the key's expiry. */
export type IntegrationHealth = "active" | "failed" | "expiring" | "expired";
const INTEGRATION_HEALTH = ["active", "failed", "expiring", "expired"] as const;
const EXPIRING_DAYS = 14;

/** What the runtime computes at read time, for a runtime that sends no
 * `health`: expired first, then failed, then expiring, else active. */
export function deriveIntegrationHealth(
  status: string,
  secretExpiresAt: string | null,
  now = Date.now(),
): IntegrationHealth {
  const expires = secretExpiresAt ? Date.parse(secretExpiresAt) : Number.NaN;
  if (Number.isFinite(expires) && expires <= now) return "expired";
  if (status === "failed") return "failed";
  if (Number.isFinite(expires) && expires <= now + EXPIRING_DAYS * 86_400_000)
    return "expiring";
  return "active";
}

/** The key is write-only: only whether one is stored, when, and its expiry. */
export type Integration = Readonly<{
  integrationId: string;
  orgId: string;
  /** The kind of system, such as `odoo`; accounts are grouped by it. */
  kind: string;
  /** Permanent, unique per organization and kind; null on a runtime without aliases. */
  alias: string | null;
  /** The name agents see the account under (`odoo`, `od1`, ...). */
  mcpServerName: string | null;
  name: string;
  enabled: boolean;
  status: "active" | "failed" | "unknown";
  url: string;
  database: string | null;
  environment: "production" | "staging" | "unknown";
  hasSecret: boolean;
  secretUpdatedAt: string | null;
  secretExpiresAt: string | null;
  areas: Readonly<Record<IntegrationArea, AreaAccess>>;
  /** The settings rows of the communities it is shared with (deprecated). */
  workspaceIds: readonly string[];
  /** The communities that may use it; empty from a runtime that sends none. */
  communityIds: readonly string[];
  health: IntegrationHealth;
  /** The last check's time; null when it was never checked. */
  lastVerifiedAt: string | null;
  /** When the scheduled check next looks at it. */
  nextCheckAt: string | null;
  lastVerification: IntegrationVerification | null;
  adminUserRiskAcceptance: AdminUserRiskAcceptance | null;
  createdAt: string;
  updatedAt: string;
  revision: number;
}>;
export type IntegrationCatalogEntry = Readonly<{
  area: string;
  tools: readonly string[];
  fields: readonly string[];
}>;
export type IntegrationList = Readonly<{
  integrations: Integration[];
  catalog: IntegrationCatalogEntry[];
}>;

function parseVerification(value: unknown): IntegrationVerification {
  const raw = record(value, "last_verification");
  const checks = raw.areas;
  const areas: Partial<Record<IntegrationArea, AreaCheck>> = {};
  if (checks && typeof checks === "object" && !Array.isArray(checks))
    for (const area of INTEGRATION_AREAS) {
      const check = (checks as Raw)[area];
      if (check !== undefined) areas[area] = oneOf(AREA_CHECKS, check);
    }
  const companies = raw.companies;
  return {
    result: oneOf(VERIFICATION_RESULTS, raw.result),
    errorCode: nullableText(raw, "error_code"),
    at: nullableText(raw, "at"),
    odooVersion: nullableText(raw, "odoo_version"),
    userName: nullableText(raw, "user_name"),
    companies: Array.isArray(companies)
      ? companies.filter((c): c is string => typeof c === "string")
      : [],
    areas,
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.filter((w): w is string => typeof w === "string")
      : [],
  };
}

function parseAcceptance(value: unknown): AdminUserRiskAcceptance | null {
  if (value === null || value === undefined) return null;
  const raw = record(value, "admin_user_risk_acceptance");
  return {
    acceptedBy: text(raw, "accepted_by"),
    acceptedAt: text(raw, "accepted_at"),
  };
}

export function parseIntegration(value: unknown): Integration {
  const raw = record(value, "integration");
  const settings = record(raw.settings, "settings");
  const areas = record(raw.areas ?? {}, "areas");
  const access = (area: IntegrationArea): AreaAccess =>
    areas[area] === "read" ? "read" : "none";
  const status = oneOf(INTEGRATION_STATUSES, raw.status);
  const secretExpiresAt = nullableText(raw, "secret_expires_at");
  const verification =
    raw.last_verification === null || raw.last_verification === undefined
      ? null
      : parseVerification(raw.last_verification);
  const health = INTEGRATION_HEALTH.find((value) => value === raw.health);
  return {
    integrationId: text(raw, "integration_id"),
    orgId: text(raw, "org_id"),
    kind: optionalText(raw, "kind") ?? "odoo",
    alias: nullableText(raw, "alias"),
    mcpServerName: nullableText(raw, "mcp_server_name"),
    name: text(raw, "name"),
    enabled: raw.enabled === true,
    status,
    url: text(settings, "url"),
    database: nullableText(settings, "database"),
    environment: oneOf(ENVIRONMENTS, settings.environment),
    hasSecret: raw.has_secret === true,
    secretUpdatedAt: nullableText(raw, "secret_updated_at"),
    secretExpiresAt,
    areas: {
      contacts: access("contacts"),
      sales: access("sales"),
      inventory: access("inventory"),
    },
    workspaceIds: Array.isArray(raw.workspace_ids)
      ? strings(raw, "workspace_ids")
      : [],
    communityIds: Array.isArray(raw.community_ids)
      ? strings(raw, "community_ids")
      : [],
    health: health ?? deriveIntegrationHealth(status, secretExpiresAt),
    lastVerifiedAt:
      nullableText(raw, "last_verified_at") ?? verification?.at ?? null,
    nextCheckAt: nullableText(raw, "next_check_at"),
    lastVerification: verification,
    adminUserRiskAcceptance: parseAcceptance(raw.admin_user_risk_acceptance),
    createdAt: text(raw, "created_at"),
    updatedAt: text(raw, "updated_at"),
    revision: integer(raw, "revision"),
  };
}

export function parseIntegrationList(value: unknown): IntegrationList {
  const raw = record(value, "reply");
  return {
    integrations: list(raw, "integrations", parseIntegration),
    catalog: list(raw, "catalog", (item) => {
      const entry = record(item, "catalog entry");
      return {
        area: text(entry, "area"),
        tools: strings(entry, "tools"),
        fields: strings(entry, "fields"),
      };
    }),
  };
}

// ---- Agent requests (guided agent creation D97) ------------------------

const DRAFT_STATUSES = [
  "pending",
  "pending_admin_approval",
  "approved",
  "rejected",
  "expired",
] as const;

export type AdminDraftStatus = (typeof DRAFT_STATUSES)[number] | "unknown";

/** An agent a person asked an agent for but may not create in their
 * community, waiting for its administrators (`agent-drafts/*`). */
export type AdminAgentDraft = Readonly<{
  draftId: string;
  status: AdminDraftStatus;
  communityId: string | null;
  /** The person who asked, by Keycloak `sub`; the agent will be theirs. */
  requestedBySubject: string | null;
  /** The agent that proposed it. */
  requestedByAgentName: string;
  name: string | null;
  purpose: string | null;
  instructions: string | null;
  modelId: string | null;
  reasoningEffort: string | null;
  createdAt: string;
  expiresAt: string;
  resolvedAt: string | null;
  escalatedAt: string | null;
  approvedBySubject: string | null;
  rejectedBySubject: string | null;
}>;

export function parseAdminAgentDraft(value: unknown): AdminAgentDraft {
  const raw = record(value, "draft");
  const form = record(raw.form ?? {}, "form");
  const audit = record(raw.audit ?? {}, "audit");
  return {
    draftId: text(raw, "draft_id"),
    status: oneOf(DRAFT_STATUSES, raw.status),
    communityId: nullableText(raw, "community_id"),
    requestedBySubject: nullableText(raw, "requested_by_subject"),
    requestedByAgentName: optionalText(raw, "requested_by_agent_name") ?? "",
    name: nullableText(form, "agent_name"),
    purpose: nullableText(form, "purpose"),
    instructions: nullableText(form, "agent_instructions"),
    modelId: nullableText(form, "model_id"),
    reasoningEffort: nullableText(form, "reasoning_effort"),
    createdAt: text(raw, "created_at"),
    expiresAt: text(raw, "expires_at"),
    resolvedAt: nullableText(raw, "resolved_at"),
    escalatedAt: nullableText(audit, "escalated_at"),
    approvedBySubject: nullableText(audit, "approved_by_subject"),
    rejectedBySubject: nullableText(audit, "rejected_by_subject"),
  };
}

// ---- Envelopes ---------------------------------------------------------

export type Page<T> = Readonly<{ items: T[]; nextCursor?: string }>;

export function parsePage<T>(
  value: unknown,
  key: string,
  read: (item: unknown) => T,
): Page<T> {
  const raw = record(value, "reply");
  const nextCursor = optionalText(raw, "next_cursor");
  return {
    items: list(raw, key, read),
    ...(nextCursor ? { nextCursor } : {}),
  };
}

/** The resource under `key` in a `{ key: resource }` reply. */
export function parseOne<T>(
  value: unknown,
  key: string,
  read: (item: unknown) => T,
): T {
  return read(record(value, "reply")[key]);
}
export function parseList<T>(
  value: unknown,
  key: string,
  read: (item: unknown) => T,
): T[] {
  return list(record(value, "reply"), key, read);
}
export function parseFlag(value: unknown, key: string): boolean {
  return record(value, "reply")[key] === true;
}
