// Replies built from docs/admin-api-contract.md (sections 4 and 5). Used only
// by tests and the browser fixture: the shipped panel never shows made-up data.

export const ORG_ID = "0b6c1f0e-5d2a-4c35-9f0e-6a2b7a1c3d11";
export const WS_RESEARCH = "01930000-0000-7000-8000-000000000001";
export const WS_OPS = "01930000-0000-7000-8000-000000000002";
export const COMMUNITY_GENERAL = "01930000-0000-7000-8000-0000000000f1";
export const COMMUNITY_DESIGN = "01930000-0000-7000-8000-0000000000f2";
export const CONN_AIGENTIS = "01930000-0000-7000-8000-0000000000a1";
export const CONN_BEDROCK = "01930000-0000-7000-8000-0000000000a2";
export const AGENT_OPS = "01930000-0000-7000-8000-0000000000c1";
export const AGENT_RESEARCH = "01930000-0000-7000-8000-0000000000c2";
export const AGENT_NIGHT = "01930000-0000-7000-8000-0000000000c3";
export const SUBJECT_ANA = "8c1e0000-subject-ana";
export const SUBJECT_BEN = "b2f0-subject-ben";
export const PUBKEY_LOCAL = "cd".repeat(32);
export const PUBKEY_LOCAL_2 = "ef".repeat(32);
export const CHANNEL_GENERAL = "01930000-0000-7000-8000-0000000000d1";
export const CHANNEL_DESIGN = "01930000-0000-7000-8000-0000000000d2";
/** A local agent's Nostr key, as the gateway tag carries it. */
export const LOCAL_AGENT_PUBKEY = "ab12".repeat(16);

const at = "2026-12-15T10:04:05Z";

export const wireQuota = (
  scope: "org" | "workspace",
  patch: Record<string, unknown> = {},
) =>
  scope === "org"
    ? {
        scope,
        max_agents: 10,
        max_agents_per_member: 5,
        max_workspaces: 5,
        volume_gib: 20,
        monthly_budget_usd: 50,
        rpm: 120,
        tpm: 200000,
        ...patch,
      }
    : {
        scope,
        max_agents: 5,
        max_workspaces: null,
        volume_gib: 10,
        monthly_budget_usd: 25,
        rpm: 60,
        tpm: 100000,
        ...patch,
      };

export const wireOrganization = (patch: Record<string, unknown> = {}) => ({
  org_id: ORG_ID,
  alias: "acme",
  status: "active",
  litellm: {
    team_id: `org:${ORG_ID}`,
    blocked: false,
    max_budget_usd: 50,
    budget_duration: "1mo",
    rpm: 120,
    tpm: 200000,
    models: ["claude-sonnet-4-5"],
  },
  quota: wireQuota("org"),
  created_at: at,
  updated_at: at,
  revision: 1,
  ...patch,
});

export const wireModel = (patch: Record<string, unknown> = {}) => ({
  model_id: "claude-sonnet-4-5",
  name: "sonnet",
  upstream_model: "us.anthropic.claude-sonnet-4-5-20250929-v1:0",
  display_name: "Claude Sonnet 4.5",
  reasoning_efforts: ["low", "medium", "high"],
  fast: false,
  ...patch,
});

export const wireConnection = (patch: Record<string, unknown> = {}) => ({
  connection_id: CONN_AIGENTIS,
  org_id: ORG_ID,
  name: "aiGentis Bedrock",
  kind: "aigentis_bedrock",
  status: "active",
  settings: {},
  has_secret: false,
  secret_updated_at: null,
  models: [
    wireModel(),
    wireModel({
      model_id: "claude-haiku-4-5",
      name: "haiku",
      display_name: "Claude Haiku 4.5",
      reasoning_efforts: ["low", "medium"],
    }),
  ],
  last_verification: null,
  workspace_count: 1,
  created_at: at,
  updated_at: at,
  revision: 1,
  ...patch,
});

export const wireBedrockConnection = (patch: Record<string, unknown> = {}) =>
  wireConnection({
    connection_id: CONN_BEDROCK,
    name: "Acme AWS",
    kind: "customer_bedrock",
    status: "pending_verification",
    settings: {
      role_arn: "arn:aws:iam::123456789012:role/colmenis-bedrock",
      external_id: "cxi_4kq0abcdefghijklmnopqrstuvwxyz12",
      region: "us-east-2",
      trusted_principal_arn: "arn:aws:iam::350146358209:role/dev-iam-litellm",
    },
    models: [
      wireModel({
        model_id: `org-${ORG_ID}/sonnet`,
        display_name: "Claude Sonnet 4.5 (Acme)",
      }),
    ],
    workspace_count: 0,
    ...patch,
  });

export const wireWorkspace = (patch: Record<string, unknown> = {}) => ({
  workspace_id: WS_RESEARCH,
  org_id: ORG_ID,
  name: "Research",
  status: "active",
  allowed_harnesses: ["colmenis-agent", "claude-code"],
  default_harness: "colmenis-agent",
  connection_id: CONN_AIGENTIS,
  allowed_models: ["claude-sonnet-4-5", "claude-haiku-4-5"],
  default_model: { model_id: "claude-sonnet-4-5", reasoning_effort: "medium" },
  quota: wireQuota("workspace"),
  volume: {
    state: "ready",
    used_gib: 1.2,
    measured_at: "2026-12-15T09:00:00Z",
  },
  agent_count: 3,
  member_count: 2,
  purge_after: null,
  created_at: at,
  updated_at: at,
  revision: 4,
  ...patch,
});

export const wireCommunitySettings = (patch: Record<string, unknown> = {}) => ({
  community_id: COMMUNITY_GENERAL,
  org_id: ORG_ID,
  slug: "general",
  host: "acme-general.relay.colmenis.ai",
  status: "active",
  allowed_harnesses: ["colmenis-agent", "claude-code"],
  default_harness: "colmenis-agent",
  connection_ids: [CONN_AIGENTIS],
  allowed_models: ["claude-sonnet-4-5", "claude-haiku-4-5"],
  default_model: { model_id: "claude-sonnet-4-5", reasoning_effort: "medium" },
  integration_account_ids: [],
  knowledge_ids: [],
  local_gateway: { monthly_budget_usd: 25 },
  quota: wireQuota("workspace"),
  volume: {
    state: "ready",
    used_gib: 1.2,
    measured_at: "2026-12-15T09:00:00Z",
  },
  agent_count: 2,
  revision: 4,
  ...patch,
});

export const wireMember = (patch: Record<string, unknown> = {}) => ({
  subject: "8c1e0000-subject-ana",
  role: "member",
  is_default: true,
  email: "ana@acme.example",
  name: "Ana",
  added_at: at,
  ...patch,
});

export const wireQuotas = () => ({
  org: {
    quota: wireQuota("org"),
    usage: { workspaces: 2, agents: 4, volume_used_gib: 3.1, spend_usd: 12.5 },
  },
  workspaces: [
    {
      workspace_id: WS_RESEARCH,
      name: "Research",
      quota: wireQuota("workspace"),
      usage: { agents: 3, volume_used_gib: 1.2, spend_usd: 9.75 },
    },
  ],
  defaults: { org: wireQuota("org"), workspace: wireQuota("workspace") },
});

export const wireKnowledge = (patch: Record<string, unknown> = {}) => ({
  knowledge_id: "01930000-0000-7000-8000-0000000000b1",
  org_id: ORG_ID,
  community_id: COMMUNITY_GENERAL,
  provider: "bedrock",
  name: "hr-policies",
  description: "Vacation, travel and benefits policies",
  knowledge_base_id: "ABCDEFGHIJ",
  workspace_ids: [WS_RESEARCH],
  vector_store: { id: "ABCDEFGHIJ", state: "registered" },
  paused: false,
  created_at: at,
  created_by: "admin",
  updated_at: at,
  updated_by: "admin",
  deleted_at: null,
  revision: 1,
  ...patch,
});

/** An own (`colmenis`) base: no Bedrock id, `kb_<id>` as its vector store. */
export const wireOwnKnowledge = (patch: Record<string, unknown> = {}) => {
  const id =
    (patch.knowledge_id as string | undefined) ??
    "01930000-0000-7000-8000-0000000000b9";
  return wireKnowledge({
    knowledge_id: id,
    provider: "colmenis",
    name: "handbook",
    description: "The employee handbook",
    knowledge_base_id: null,
    workspace_ids: [WS_RESEARCH],
    vector_store: { id: `kb_${id}`, state: "registered" },
    ...patch,
  });
};

export const wireKnowledgeFile = (patch: Record<string, unknown> = {}) => ({
  file_id: "01930000-0000-7000-8000-0000000000f1",
  knowledge_id: "01930000-0000-7000-8000-0000000000b9",
  source_id: "01930000-0000-7000-8000-0000000000a0",
  path: "/policies/travel.pdf",
  name: "travel.pdf",
  mime: "application/pdf",
  size: 2048,
  sha256: "ab".repeat(32),
  state: "indexed",
  reason: null,
  pages: 3,
  created_at: at,
  updated_at: at,
  ...patch,
});

export const wireKnowledgeRun = (patch: Record<string, unknown> = {}) => ({
  run_id: "01930000-0000-7000-8000-0000000000d1",
  trigger: "schedule",
  state: "succeeded",
  reason: null,
  pages_fetched: 12,
  files_changed: 3,
  files_removed: 0,
  commit: null,
  created_at: at,
  started_at: at,
  finished_at: at,
  ...patch,
});

/** A web source by default; `kind: "git"` with its own `config` for Git. */
export const wireKnowledgeSource = (patch: Record<string, unknown> = {}) => ({
  source_id: "01930000-0000-7000-8000-0000000000a1",
  knowledge_id: "01930000-0000-7000-8000-0000000000b9",
  kind: "web",
  schedule: "weekly",
  config: {
    seeds: ["https://docs.acme.example/"],
    path_prefix: "/",
    max_depth: 2,
    max_pages: 200,
  },
  max_community_bytes: 2147483648,
  next_sync_at: "2026-12-20T10:00:00Z",
  last_sync_at: "2026-12-13T10:00:00Z",
  last_run: wireKnowledgeRun(),
  created_at: at,
  ...patch,
});

export const wireAgent = (patch: Record<string, unknown> = {}) => ({
  agent_id: AGENT_OPS,
  agent_pubkey: "ab".repeat(32),
  agent_name: "Ops helper",
  owner_subject: SUBJECT_ANA,
  workspace_id: WS_RESEARCH,
  community_id: COMMUNITY_GENERAL,
  duplicated_from: null,
  harness: "colmenis-agent",
  model_id: "claude-sonnet-4-5",
  reasoning_effort: "medium",
  model_status: "valid",
  status: "active",
  suspended_reason: null,
  runtime_state: "running",
  access: { sharing: true, people: 2, channels: 1 },
  integration_account_ids: null,
  created_at: at,
  updated_at: at,
  revision: 3,
  ...patch,
});

export const wireLocalChannel = (patch: Record<string, unknown> = {}) => ({
  community_host: "acme.relay.colmenis.ai",
  channel_id: CHANNEL_GENERAL,
  channel_name: "general",
  role: "member",
  joined_at: "2026-12-10T09:05:00Z",
  messages: 40,
  last_message_at: "2026-12-15T11:30:00Z",
  ...patch,
});

export const wireLocalAgent = (patch: Record<string, unknown> = {}) => ({
  kind: "local",
  agent_pubkey: PUBKEY_LOCAL,
  agent_name: "Researcher",
  owner_subject: SUBJECT_ANA,
  owner_pubkey: "12".repeat(32),
  access: "active",
  first_seen_at: "2026-12-10T09:00:00Z",
  last_seen_at: "2026-12-15T10:04:05Z",
  grant_expires_at: "2026-12-16T10:04:05Z",
  revoked_at: null,
  last_activity_at: "2026-12-15T11:30:00Z",
  messages: 42,
  channels: [
    wireLocalChannel(),
    wireLocalChannel({
      channel_id: CHANNEL_DESIGN,
      channel_name: "design",
      role: "owner",
      messages: 2,
      last_message_at: "2026-12-14T08:00:00Z",
    }),
  ],
  channels_truncated: false,
  ...patch,
});

export const wireSpend = (patch: Record<string, unknown> = {}) => ({
  currency: "USD",
  period_start: "2026-12-01T00:00:00Z",
  as_of: "2026-12-15T10:04:00Z",
  total_usd: 12.5,
  total_tokens: { input: 144438, output: 4080 },
  budget_usd: 50,
  workspaces: [
    {
      workspace_id: WS_RESEARCH,
      name: "Research",
      spend_usd: 9.75,
      tokens: { input: 110000, output: 3000 },
      budget_usd: 25,
    },
    {
      workspace_id: WS_OPS,
      name: "Operations",
      spend_usd: 2.5,
      tokens: { input: 34000, output: 1000 },
      budget_usd: 25,
    },
  ],
  agents: [
    {
      agent_id: AGENT_OPS,
      agent_name: "Ops helper",
      workspace_id: WS_RESEARCH,
      owner_subject: SUBJECT_ANA,
      deleted: false,
      spend_usd: 6.1,
      tokens: { input: 70000, output: 2000 },
    },
    {
      agent_id: AGENT_RESEARCH,
      agent_name: "Research bot",
      workspace_id: WS_RESEARCH,
      owner_subject: SUBJECT_BEN,
      deleted: false,
      spend_usd: 3.65,
      tokens: { input: 40000, output: 1000 },
    },
    {
      agent_id: "01930000-0000-7000-8000-0000000000c9",
      agent_name: "Old importer",
      workspace_id: WS_OPS,
      owner_subject: SUBJECT_ANA,
      deleted: true,
      spend_usd: 2.5,
      tokens: { input: 34000, output: 1000 },
    },
  ],
  agents_truncated: false,
  unattributed_usd: 0.25,
  people: [
    {
      subject: SUBJECT_ANA,
      spend_usd: 1.2,
      tokens: { input: 30000, output: 900 },
      budget_usd: 20,
      gateway_access: "enabled",
      key_expires_at: "2027-01-18T10:00:00Z",
      local_agents: [
        {
          agent_pubkey: LOCAL_AGENT_PUBKEY,
          spend_usd: 1.1,
          tokens: { input: 28000, output: 800 },
        },
      ],
      untagged_usd: 0.1,
    },
    {
      subject: SUBJECT_BEN,
      spend_usd: 0,
      tokens: { input: 0, output: 0 },
      budget_usd: 20,
      gateway_access: "revoked",
      key_expires_at: null,
      local_agents: [],
      untagged_usd: 0,
    },
  ],
  people_truncated: false,
  ...patch,
});

export const wireUser = (patch: Record<string, unknown> = {}) => ({
  subject: SUBJECT_ANA,
  email: "ana@acme.example",
  name: "Ana",
  roles: ["colmenis-agents", "colmenis-remote-agents", "colmenis-user"],
  org_admin: false,
  last_sign_in_at: "2026-12-14T16:20:00Z",
  agents: 1,
  spend_usd: 8.6,
  ...patch,
});

export const wireUsers = (patch: Record<string, unknown> = {}) => ({
  users: [
    wireUser(),
    wireUser({
      subject: SUBJECT_BEN,
      email: "ben@acme.example",
      name: "Ben",
      roles: [
        "colmenis-community-admin",
        "colmenis-user",
        "colmenis-org-admin",
      ],
      org_admin: true,
      last_sign_in_at: "2026-12-02T09:00:00Z",
      agents: 1,
      spend_usd: 3.65,
    }),
    wireUser({
      subject: "c3-subject-cora",
      email: "cora@acme.example",
      name: "Cora",
      roles: ["colmenis-user"],
      last_sign_in_at: "2026-11-20T12:00:00Z",
      access_revoked_at: "2026-12-10T08:00:00Z",
      agents: 0,
      spend_usd: 0,
    }),
  ],
  spend: {
    period_start: "2026-12-01T00:00:00Z",
    as_of: "2026-12-15T10:04:00Z",
  },
  ...patch,
});

export const INTEGRATION_ODOO = "01930000-0000-7000-8000-0000000000e1";

/** What the runtime computes at read time (contract §4.10): `expired`, then
 * `failed`, then `expiring` (within 14 days), else `active`. */
export const wireHealth = (account: {
  status?: unknown;
  secret_expires_at?: unknown;
}) => {
  const expires =
    typeof account.secret_expires_at === "string"
      ? Date.parse(account.secret_expires_at)
      : Number.NaN;
  if (expires <= Date.now()) return "expired";
  if (account.status === "failed") return "failed";
  if (expires <= Date.now() + 14 * 86_400_000) return "expiring";
  return "active";
};

const wireAccount = (patch: Record<string, unknown>) => ({
  integration_id: INTEGRATION_ODOO,
  org_id: ORG_ID,
  kind: "odoo",
  alias: "acme",
  mcp_server_name: "odoo",
  name: "Acme Odoo",
  enabled: true,
  status: "active",
  settings: {
    url: "https://acme.odoo.com",
    database: "acme-main-1234567",
    environment: "production",
  },
  has_secret: true,
  secret_updated_at: at,
  secret_expires_at: null,
  areas: { contacts: "read", sales: "read", inventory: "none" },
  workspace_ids: [WS_RESEARCH],
  community_ids: [],
  last_verified_at: at,
  next_check_at: null,
  last_verification: {
    result: "succeeded",
    error_code: null,
    at,
    odoo_version: "19.0",
    user_name: "Colmenis API",
    companies: ["Acme S.A. de C.V."],
    areas: { contacts: "ok", sales: "can_write", inventory: "not_permitted" },
    warnings: [],
  },
  admin_user_risk_acceptance: null,
  created_at: at,
  updated_at: at,
  revision: 1,
  ...patch,
});

export const wireIntegration = (patch: Record<string, unknown> = {}) => {
  const account = wireAccount(patch);
  return { ...account, health: wireHealth(account), ...patch };
};

export const wireIntegrationCatalog = () => [
  {
    area: "contacts",
    tools: ["search_contacts"],
    fields: ["name", "company", "email", "phone"],
  },
  {
    area: "sales",
    tools: ["search_sales_orders"],
    fields: ["order number", "state", "total"],
  },
  {
    area: "inventory",
    tools: ["search_products", "get_stock"],
    fields: ["product name", "reference", "quantity on hand"],
  },
];

/** An agent request waiting for an administrator (`agent-drafts/*`, D97). */
export function wireAgentDraft(patch: Record<string, unknown> = {}) {
  return {
    draft_id: "0193f0a0-0000-4000-8000-0000000000d1",
    action: "create",
    status: "pending_admin_approval",
    org_id: ORG_ID,
    community_id: COMMUNITY_GENERAL,
    community_url: "wss://acme-general.relay.colmenis.ai",
    requested_by_agent_id: "0193f0a0-0000-4000-8000-0000000000a1",
    requested_by_agent_name: "Jarvis",
    request_id: "0193f0a0-0000-4000-8000-0000000000f1",
    requested_by_pubkey: "ab".repeat(32),
    source_event_id: "cd".repeat(32),
    resolver: "requester",
    target_agent_id: null,
    payload: { agent_name: "Sales scout", agent_instructions: "Find leads." },
    edited_payload: null,
    form: {
      agent_name: "Sales scout",
      agent_instructions: "Find leads.",
      purpose: "Find sales leads",
      model_id: "claude-sonnet",
      reasoning_effort: "medium",
    },
    resolved_agent_id: null,
    created_at: "2026-12-25T09:00:00Z",
    expires_at: "2027-01-01T09:00:00Z",
    resolved_at: null,
    requested_by_subject: SUBJECT_BEN,
    audit: {
      escalated_at: "2026-12-25T09:05:00Z",
      requester_edited_payload: null,
      admin_edited_payload: null,
      approved_by_subject: null,
      rejected_by_subject: null,
      approved_model_id: null,
      approved_reasoning_effort: null,
      model_recommended: null,
    },
    ...patch,
  };
}
