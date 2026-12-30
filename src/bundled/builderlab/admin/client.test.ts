import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Host, HostResponse } from "../../../features/host/service";
import { createTestSession } from "../test-helpers";
import { AdminApiError, createAdminClient, isUnavailable } from "./client";
import {
  AGENT_OPS,
  CHANNEL_DESIGN,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  CONN_BEDROCK,
  INTEGRATION_ODOO,
  PUBKEY_LOCAL,
  LOCAL_AGENT_PUBKEY,
  SUBJECT_ANA,
  ORG_ID,
  WS_RESEARCH,
  wireAgent,
  wireBedrockConnection,
  wireConnection,
  wireIntegration,
  wireIntegrationCatalog,
  wireKnowledge,
  wireLocalAgent,
  wireMember,
  wireOrganization,
  wireQuotas,
  wireSpend,
  wireUser,
  wireUsers,
  wireWorkspace,
} from "./wire-fixtures";

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const route = (path: string) =>
  `https://builderlab.example/api/goose/v1/colmenis/admin/${path}`;
const reply = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): HostResponse => ({
  status,
  headers,
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const failure = (
  status: number,
  code: string,
  headers: Record<string, string> = {},
) =>
  reply(
    { error: { code, message: "server words" }, correlation_id: "corr-1" },
    status,
    headers,
  );

async function fixture(answer: HostResponse | (() => HostResponse)) {
  const host: Host = {
    runCommand: vi.fn(),
    request: vi.fn(async () =>
      typeof answer === "function" ? answer() : answer,
    ),
  };
  const session = createTestSession(
    async () => ({
      revision: "secret-revision",
      account: {
        subject: "admin",
        email: "admin@acme.example",
        canUseRemoteAgents: false,
        canUseBuilderlabDecisions: false,
        canUseHostedTranscription: false,
        canAdministerOrganization: true,
      },
    }),
    undefined,
    { request: (input) => host.request(input) },
  );
  await session.signIn();
  return {
    host,
    client: createAdminClient(session),
    signal: new AbortController().signal,
  };
}
const sent = (h: Awaited<ReturnType<typeof fixture>>) => {
  const call = vi.mocked(h.host.request).mock.calls.at(-1)?.[0];
  return {
    url: call?.url,
    method: call?.method,
    body: JSON.parse(call?.body ?? "null"),
  };
};

it("posts each call as JSON to its fixed admin path and reads the reply", async () => {
  const h = await fixture(
    reply({
      organizations: [
        { org_id: ORG_ID, alias: "acme", status: "not_provisioned" },
      ],
    }),
  );
  expect(await h.client.organizations(h.signal)).toEqual([
    {
      orgId: ORG_ID,
      alias: "acme",
      status: "not_provisioned",
      adminScope: "organization",
      communityIds: null,
    },
  ]);
  expect(h.host.request).toHaveBeenCalledWith({
    url: route("orgs/list"),
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: "{}",
  });
});

it("reads an organization with its quota and the quota usage", async () => {
  const h = await fixture(reply({ organization: wireOrganization() }));
  const organization = await h.client.organization(ORG_ID, h.signal);
  expect(organization).toMatchObject({
    orgId: ORG_ID,
    alias: "acme",
    status: "active",
    revision: 1,
    quota: { maxAgents: 10, maxWorkspaces: 5, monthlyBudgetUsd: 50 },
  });
  const quotas = await (async () => {
    const q = await fixture(reply(wireQuotas()));
    return q.client.quotas(ORG_ID, q.signal);
  })();
  expect(quotas.org?.usage).toEqual({
    workspaces: 2,
    agents: 4,
    volumeUsedGib: 3.1,
    spendUsd: 12.5,
  });
  expect(quotas.workspaces[0]).toMatchObject({
    name: "Research",
    usage: { agents: 3 },
  });
  expect(quotas.defaults.workspace.maxAgents).toBe(5);
});

it("reads storage and spend the server has not measured yet", async () => {
  const wire = wireQuotas();
  const h = await fixture(
    reply({
      ...wire,
      org: {
        ...wire.org,
        usage: { ...wire.org.usage, volume_used_gib: null, spend_usd: null },
      },
      workspaces: wire.workspaces.map((workspace) => ({
        ...workspace,
        usage: { agents: 0, volume_used_gib: null, spend_usd: null },
      })),
    }),
  );
  const quotas = await h.client.quotas(ORG_ID, h.signal);
  expect(quotas.org?.usage).toEqual({
    workspaces: 2,
    agents: 4,
    volumeUsedGib: null,
    spendUsd: null,
  });
  expect(quotas.workspaces[0]?.usage).toEqual({
    agents: 0,
    volumeUsedGib: null,
    spendUsd: null,
  });
});

it("keeps working when the server sends a value this client does not know", async () => {
  const h = await fixture(
    reply({
      workspaces: [
        wireWorkspace({
          status: "archived",
          allowed_harnesses: ["colmenis-agent", "future-harness"],
          volume: { state: "snapshotting", used_gib: null, measured_at: null },
        }),
      ],
      next_cursor: "c2",
    }),
  );
  const page = await h.client.listWorkspaces(ORG_ID, {}, h.signal);
  expect(page.nextCursor).toBe("c2");
  expect(page.items[0]).toMatchObject({
    status: "unknown",
    allowedHarnesses: ["colmenis-agent", "future-harness"],
    volume: { state: "unknown", usedGib: null },
  });
  const connection = await (async () => {
    const c = await fixture(
      reply({
        connection: wireConnection({
          kind: "customer_gemini",
          status: "awaiting_approval",
          last_verification: {
            result: "partial",
            error_code: "quota",
            at: null,
          },
        }),
      }),
    );
    return c.client.getConnection(ORG_ID, CONN_BEDROCK, c.signal);
  })();
  expect(connection).toMatchObject({
    kind: "unknown",
    status: "unknown",
    lastVerification: { result: "unknown", errorCode: "quota" },
  });
});

it.each([
  ["a body that is not JSON", "<html>"],
  ["a reply without the workspace list", {}],
  [
    "a workspace without an id",
    { workspaces: [{ ...wireWorkspace(), workspace_id: 7 }] },
  ],
  [
    "a negative revision",
    { workspaces: [{ ...wireWorkspace(), revision: "x" }] },
  ],
])("refuses %s as an invalid reply", async (_name, body) => {
  const h = await fixture(reply(body));
  await expect(
    h.client.listWorkspaces(ORG_ID, {}, h.signal),
  ).rejects.toMatchObject({
    code: "invalid_response",
  });
});

it.each([
  [401, "session_expired", /sign in again/i],
  [403, "authorization_denied", /administrator/i],
  [403, "operator_only", /Colmenis operators/i],
  [404, "organization_not_found", /organization/i],
  [409, "revision_conflict", /someone else/i],
  [409, "name_taken", /already uses that name/i],
  [409, "workspace_not_empty", /agents/i],
  [409, "connection_in_use", /communit/i],
  [409, "member_owns_agents", /agents/i],
  [409, "model_in_use", /communit/i],
  [422, "quota_exceeded", /limit/i],
  [422, "connection_exists", /already/i],
  [422, "model_not_allowed", /model/i],
  [429, "rate_limited", /wait/i],
  [503, "temporarily_unavailable", /try again/i],
  [413, "request_too_large", /too large/i],
])("explains %s %s in plain words", async (status, code, words) => {
  const h = await fixture(
    failure(status, code, status === 429 ? { "retry-after": "7" } : {}),
  );
  const error = await h.client
    .getWorkspace(ORG_ID, WS_RESEARCH, h.signal)
    .catch((e) => e);
  expect(error).toBeInstanceOf(AdminApiError);
  expect(error).toMatchObject({ code, status, correlationId: "corr-1" });
  expect(error.message).toMatch(words);
  expect(error.message).not.toContain("server words");
});

it("says an unknown error code in neutral words, never in the server's", async () => {
  const h = await fixture(failure(418, "teapot"));
  const error = await h.client.organization(ORG_ID, h.signal).catch((e) => e);
  expect(error.message).toBe("Colmenis couldn’t complete this request.");
  expect(error.code).toBe("teapot");
});

it("tells an API that is not there from a resource that is not", async () => {
  const missing = await fixture(reply("not found", 404));
  await expect(
    missing.client.organizations(missing.signal),
  ).rejects.toMatchObject({
    code: "api_unavailable",
  });
  // Even an envelope: no organization list can be a missing resource.
  const enveloped = await fixture(failure(404, "not_found"));
  await expect(
    enveloped.client.organizations(enveloped.signal),
  ).rejects.toMatchObject({
    code: "api_unavailable",
  });
  const gone = await fixture(failure(404, "not_found"));
  await expect(
    gone.client.getWorkspace(ORG_ID, WS_RESEARCH, gone.signal),
  ).rejects.toMatchObject({ code: "not_found" });
  const bare = await fixture(reply("", 404));
  await expect(
    bare.client.getWorkspace(ORG_ID, WS_RESEARCH, bare.signal),
  ).rejects.toMatchObject({ code: "api_unavailable" });
});

it("reports an unreachable server and a refusal of the session as such", async () => {
  const h = await fixture(() => {
    throw new Error("offline");
  });
  await expect(h.client.organizations(h.signal)).rejects.toMatchObject({
    code: "network",
  });
  const plain = await fixture(reply("", 401));
  await expect(plain.client.organizations(plain.signal)).rejects.toMatchObject({
    code: "unauthorized",
  });
});

it("sends only the changed fields of an update, with the revision it read", async () => {
  const h = await fixture(reply({ workspace: wireWorkspace({ revision: 5 }) }));
  await h.client.updateWorkspace(
    ORG_ID,
    WS_RESEARCH,
    { name: "Lab", quota: { maxAgents: 3 } },
    4,
    h.signal,
  );
  expect(sent(h)).toEqual({
    url: route("workspaces/update"),
    method: "POST",
    body: {
      org_id: ORG_ID,
      workspace_id: WS_RESEARCH,
      expected_revision: 4,
      name: "Lab",
      quota: { max_agents: 3 },
    },
  });
});

it("creates with the idempotency key it is given and a snake_case body", async () => {
  const h = await fixture(reply({ workspace: wireWorkspace() }, 201));
  await h.client.createWorkspace(
    ORG_ID,
    "11111111-1111-4111-8111-111111111111",
    {
      name: "Research",
      allowedHarnesses: ["colmenis-agent"],
      defaultHarness: "colmenis-agent",
      connectionId: "c1",
      allowedModels: ["m1"],
      defaultModel: { modelId: "m1", reasoningEffort: "low" },
    },
    h.signal,
  );
  expect(sent(h).body).toEqual({
    org_id: ORG_ID,
    idempotency_key: "11111111-1111-4111-8111-111111111111",
    name: "Research",
    allowed_harnesses: ["colmenis-agent"],
    default_harness: "colmenis-agent",
    connection_id: "c1",
    allowed_models: ["m1"],
    default_model: { model_id: "m1", reasoning_effort: "low" },
  });
});

it("sends a connection secret once and never returns, logs or reports it", async () => {
  const secret = "sk-ant-very-secret-value";
  const logs = [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "error").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
  ];
  const input = {
    name: "Anthropic",
    kind: "customer_anthropic" as const,
    settings: {},
    secret,
    models: [
      {
        name: "sonnet",
        upstreamModel: "claude-sonnet-4-5",
        displayName: "Sonnet",
        reasoningEfforts: ["low"],
        fast: false,
      },
    ],
  };
  const ok = await fixture(
    reply(
      {
        connection: wireConnection({
          kind: "customer_anthropic",
          has_secret: true,
          secret_updated_at: "2026-12-15T10:05:00Z",
        }),
      },
      201,
    ),
  );
  const created = await ok.client.createConnection(
    ORG_ID,
    "k1",
    input,
    ok.signal,
  );
  expect(sent(ok).body.secret).toBe(secret);
  expect(created).toMatchObject({
    hasSecret: true,
    secretUpdatedAt: "2026-12-15T10:05:00Z",
  });
  expect(JSON.stringify(created)).not.toContain(secret);

  const bad = await fixture(failure(422, "quota_exceeded"));
  const error = await bad.client
    .createConnection(ORG_ID, "k2", input, bad.signal)
    .catch((e) => e);
  expect(
    JSON.stringify([error.message, error.code, error.stack]),
  ).not.toContain(secret);
  for (const log of logs) {
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  }
});

it("builds the settings of each connection kind and omits what it does not own", async () => {
  const h = await fixture(reply({ connection: wireBedrockConnection() }, 201));
  await h.client.createConnection(
    ORG_ID,
    "k3",
    {
      name: "Acme AWS",
      kind: "customer_bedrock",
      settings: {
        roleArn: "arn:aws:iam::123456789012:role/x",
        region: "us-east-2",
      },
      models: [],
    },
    h.signal,
  );
  expect(sent(h).body).toMatchObject({
    kind: "customer_bedrock",
    settings: {
      role_arn: "arn:aws:iam::123456789012:role/x",
      region: "us-east-2",
    },
  });
  expect(sent(h).body).not.toHaveProperty("secret");
  expect(sent(h).body.settings).not.toHaveProperty("external_id");
});

it("reads the customer-facing trust values of a Bedrock connection", async () => {
  const h = await fixture(reply({ connection: wireBedrockConnection() }));
  const connection = await h.client.getConnection(
    ORG_ID,
    CONN_BEDROCK,
    h.signal,
  );
  expect(connection.settings).toMatchObject({
    externalId: "cxi_4kq0abcdefghijklmnopqrstuvwxyz12",
    trustedPrincipalArn: "arn:aws:iam::350146358209:role/dev-iam-litellm",
    roleArn: "arn:aws:iam::123456789012:role/colmenis-bedrock",
    region: "us-east-2",
  });
});

it("reads members, with optional directory details left out when unknown", async () => {
  const h = await fixture(
    reply({
      members: [
        wireMember(),
        {
          subject: "s2",
          role: "owner",
          is_default: false,
          added_at: "2026-12-15T10:04:05Z",
        },
      ],
    }),
  );
  const page = await h.client.listMembers(ORG_ID, WS_RESEARCH, {}, h.signal);
  expect(page.items[0]).toMatchObject({
    email: "ana@acme.example",
    role: "member",
  });
  expect(page.items[1]).toEqual({
    subject: "s2",
    role: "unknown",
    isDefault: false,
    addedAt: "2026-12-15T10:04:05Z",
  });
  expect(page.nextCursor).toBeUndefined();
});

it("distinguishes a missing directory from a failing one", async () => {
  const down = await fixture(failure(503, "directory_unavailable"));
  await expect(
    down.client.searchDirectory(ORG_ID, "an", {}, down.signal),
  ).rejects.toMatchObject({ code: "directory_unavailable" });
  const ok = await fixture(
    reply({ people: [{ subject: "s1", email: "a@x.example" }] }),
  );
  expect(await ok.client.searchDirectory(ORG_ID, "a", {}, ok.signal)).toEqual({
    items: [{ subject: "s1", email: "a@x.example" }],
  });
  expect(sent(ok).body).toEqual({ org_id: ORG_ID, query: "a" });
});

it("stops when the sign-in changes while a call is in flight", async () => {
  const h = await fixture(reply({ organizations: [] }));
  const controller = new AbortController();
  controller.abort();
  await expect(h.client.organizations(controller.signal)).rejects.toMatchObject(
    {
      name: "AbortError",
    },
  );
});

it("reads knowledge bases and what is available, and sends the writes as the contract says", async () => {
  let h: Awaited<ReturnType<typeof fixture>>;
  h = await fixture(() => {
    const path = sent(h).url?.split("/colmenis/admin/")[1];
    if (path === "knowledge/list")
      return reply({
        knowledge: [wireKnowledge()],
        available: [{ knowledge_base_id: "KLMNOPQRST" }],
      });
    if (path === "knowledge/delete") return reply({});
    return reply({ knowledge: wireKnowledge({ revision: 2 }) });
  });
  const listed = await h.client.listKnowledge(ORG_ID, h.signal, {
    communityId: COMMUNITY_GENERAL,
    includeDeleted: true,
  });
  expect(listed.knowledge[0]).toMatchObject({
    name: "hr-policies",
    communityId: COMMUNITY_GENERAL,
    provider: "bedrock",
    knowledgeBaseId: "ABCDEFGHIJ",
    vectorStore: { id: "ABCDEFGHIJ", state: "registered" },
    paused: false,
    deletedAt: null,
    revision: 1,
  });
  expect(listed.available).toEqual(["KLMNOPQRST"]);
  await h.client.createKnowledge(
    ORG_ID,
    "key-1",
    {
      communityId: COMMUNITY_GENERAL,
      name: "hr-policies",
      description: "d",
      knowledgeBaseId: "ABCDEFGHIJ",
    },
    h.signal,
  );
  await h.client.updateKnowledge(
    ORG_ID,
    "k1",
    { description: "e", communityId: COMMUNITY_DESIGN },
    1,
    h.signal,
  );
  await h.client.deleteKnowledge(ORG_ID, "k1", h.signal);
  expect(sent(h)).toMatchObject({
    url: route("knowledge/delete"),
    body: { org_id: ORG_ID, knowledge_id: "k1" },
  });
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => JSON.parse(call.body ?? "null"));
  expect(bodies).toEqual([
    { org_id: ORG_ID, community_id: COMMUNITY_GENERAL, include_deleted: true },
    {
      org_id: ORG_ID,
      idempotency_key: "key-1",
      community_id: COMMUNITY_GENERAL,
      name: "hr-policies",
      description: "d",
      knowledge_base_id: "ABCDEFGHIJ",
    },
    {
      org_id: ORG_ID,
      knowledge_id: "k1",
      expected_revision: 1,
      description: "e",
      community_id: COMMUNITY_DESIGN,
    },
    { org_id: ORG_ID, knowledge_id: "k1" },
  ]);
});

it("reads a runtime's 404 for the knowledge list as the routes not being served", async () => {
  const named = await fixture(failure(404, "not_found"));
  await expect(
    named.client.listKnowledge(ORG_ID, named.signal),
  ).rejects.toMatchObject({ code: "api_unavailable" });
  const gone = await fixture(failure(404, "organization_not_found"));
  await expect(
    gone.client.listKnowledge(ORG_ID, gone.signal),
  ).rejects.toMatchObject({ code: "organization_not_found" });
});

it("reads agents with their filters and paging, and sends the actions as the contract says", async () => {
  let h: Awaited<ReturnType<typeof fixture>>;
  h = await fixture(() => {
    const path = sent(h).url?.split("/colmenis/admin/")[1];
    if (path === "agents/list")
      return reply({ agents: [wireAgent()], next_cursor: "c2" });
    if (path === "agents/delete") return reply({ status: "not_found" });
    return reply({ agent: wireAgent({ status: "suspended" }) });
  });
  const page = await h.client.listAgents(
    ORG_ID,
    { workspaceId: WS_RESEARCH, status: "active", cursor: "c1" },
    h.signal,
  );
  expect(page.nextCursor).toBe("c2");
  expect(page.items[0]).toMatchObject({
    agentId: AGENT_OPS,
    name: "Ops helper",
    ownerSubject: "8c1e0000-subject-ana",
    workspaceId: WS_RESEARCH,
    harness: "colmenis-agent",
    modelId: "claude-sonnet-4-5",
    status: "active",
    runtimeState: "running",
    suspendedReason: null,
    access: { sharing: true, people: 2, channels: 1 },
  });
  await h.client.suspendAgent(ORG_ID, AGENT_OPS, h.signal);
  await h.client.resumeAgent(ORG_ID, AGENT_OPS, h.signal);
  await h.client.deleteAgent(ORG_ID, AGENT_OPS, h.signal);
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => [call.url, JSON.parse(call.body ?? "null")]);
  expect(bodies).toEqual([
    [
      route("agents/list"),
      {
        org_id: ORG_ID,
        workspace_id: WS_RESEARCH,
        status: "active",
        cursor: "c1",
      },
    ],
    [route("agents/suspend"), { org_id: ORG_ID, agent_id: AGENT_OPS }],
    [route("agents/resume"), { org_id: ORG_ID, agent_id: AGENT_OPS }],
    [route("agents/delete"), { org_id: ORG_ID, agent_id: AGENT_OPS }],
  ]);
});

it("reads an unknown agent status, state or model status as unknown, and a malformed agent as invalid", async () => {
  const odd = await fixture(
    reply({
      agents: [
        wireAgent({
          status: "hibernating",
          runtime_state: "teleporting",
          model_status: "mystery",
          suspended_reason: "new_reason",
        }),
      ],
    }),
  );
  const page = await odd.client.listAgents(ORG_ID, {}, odd.signal);
  expect(page.items[0]).toMatchObject({
    status: "unknown",
    runtimeState: "unknown",
    modelStatus: "unknown",
    suspendedReason: "unknown",
  });
  const quiet = await fixture(
    reply({ agents: [wireAgent({ model_status: null })] }),
  );
  expect(
    (await quiet.client.listAgents(ORG_ID, {}, quiet.signal)).items[0]
      ?.modelStatus,
  ).toBeNull();
  const bad = await fixture(
    reply({ agents: [wireAgent({ access: { sharing: true, people: "2" } })] }),
  );
  await expect(
    bad.client.listAgents(ORG_ID, {}, bad.signal),
  ).rejects.toMatchObject({ code: "invalid_response" });
});

it("reads the spend summary and refuses one without its totals", async () => {
  const h = await fixture(reply(wireSpend()));
  const spend = await h.client.spendSummary(ORG_ID, h.signal);
  expect(sent(h)).toMatchObject({
    url: route("spend/summary"),
    body: { org_id: ORG_ID },
  });
  expect(spend).toMatchObject({
    totalUsd: 12.5,
    totalTokens: { input: 144438, output: 4080 },
    budgetUsd: 50,
    agentsTruncated: false,
    unattributedUsd: 0.25,
    asOf: "2026-12-15T10:04:00Z",
  });
  expect(spend.workspaces[0]).toMatchObject({
    name: "Research",
    spendUsd: 9.75,
    budgetUsd: 25,
  });
  expect(spend.agents.map((a) => [a.name, a.deleted])).toEqual([
    ["Ops helper", false],
    ["Research bot", false],
    ["Old importer", true],
  ]);
  const bad = await fixture(reply(wireSpend({ total_tokens: null })));
  await expect(
    bad.client.spendSummary(ORG_ID, bad.signal),
  ).rejects.toMatchObject({ code: "invalid_response" });
});

it("reads the people who spent through their gateway key, and none from a runtime without them", async () => {
  const h = await fixture(reply(wireSpend()));
  const spend = await h.client.spendSummary(ORG_ID, h.signal);
  expect(spend.peopleTruncated).toBe(false);
  expect(spend.people).toEqual([
    {
      subject: SUBJECT_ANA,
      spendUsd: 1.2,
      tokens: { input: 30000, output: 900 },
      budgetUsd: 20,
      gatewayAccess: "enabled",
      keyExpiresAt: "2027-01-18T10:00:00Z",
      localAgents: [
        {
          agentPubkey: LOCAL_AGENT_PUBKEY,
          spendUsd: 1.1,
          tokens: { input: 28000, output: 800 },
        },
      ],
      untaggedUsd: 0.1,
    },
    expect.objectContaining({
      gatewayAccess: "revoked",
      keyExpiresAt: null,
      localAgents: [],
    }),
  ]);
  const older = await fixture(
    reply(wireSpend({ people: undefined, people_truncated: undefined })),
  );
  const before = await older.client.spendSummary(ORG_ID, older.signal);
  expect(before.people).toBeUndefined();
  const bad = await fixture(
    reply(wireSpend({ people: [{ subject: SUBJECT_ANA }] })),
  );
  await expect(
    bad.client.spendSummary(ORG_ID, bad.signal),
  ).rejects.toMatchObject({ code: "invalid_response" });
});

it.each([
  [false, "revoked", "2026-12-19T10:00:00Z"],
  [true, "enabled", null],
] as const)(
  "sets a person's gateway access to %s",
  async (enabled, access, at) => {
    const h = await fixture(
      reply({ subject: SUBJECT_ANA, gateway_access: access, revoked_at: at }),
    );
    await expect(
      h.client.setGatewayAccess(ORG_ID, SUBJECT_ANA, enabled, h.signal),
    ).resolves.toEqual({
      subject: SUBJECT_ANA,
      gatewayAccess: access,
      revokedAt: at,
    });
    expect(sent(h)).toMatchObject({
      url: route("users/gateway-access"),
      method: "POST",
      body: { org_id: ORG_ID, subject: SUBJECT_ANA, enabled },
    });
  },
);

it("reads a 404 for the agent list or the spend summary as the routes not being served", async () => {
  for (const call of ["agents", "spend"] as const) {
    const named = await fixture(failure(404, "not_found"));
    await expect(
      call === "agents"
        ? named.client.listAgents(ORG_ID, {}, named.signal)
        : named.client.spendSummary(ORG_ID, named.signal),
    ).rejects.toMatchObject({ code: "api_unavailable" });
    const plain = await fixture(reply("404 page not found", 404));
    await expect(
      call === "agents"
        ? plain.client.listAgents(ORG_ID, {}, plain.signal)
        : plain.client.spendSummary(ORG_ID, plain.signal),
    ).rejects.toMatchObject({ code: "api_unavailable" });
  }
  const gone = await fixture(failure(404, "not_found"));
  await expect(
    gone.client.suspendAgent(ORG_ID, AGENT_OPS, gone.signal),
  ).rejects.toMatchObject({ code: "not_found" });
});

it("reads the organization's people with their roles, agents and spend, and sends the search and paging", async () => {
  const h = await fixture(reply({ ...wireUsers(), next_cursor: "c2" }));
  const page = await h.client.listUsers(
    ORG_ID,
    { query: "an", cursor: "c1", limit: 20 },
    h.signal,
  );
  expect(sent(h)).toMatchObject({
    url: route("users/list"),
    method: "POST",
    body: { org_id: ORG_ID, query: "an", cursor: "c1", limit: 20 },
  });
  expect(page.nextCursor).toBe("c2");
  expect(page.spend).toEqual({
    periodStart: "2026-12-01T00:00:00Z",
    asOf: "2026-12-15T10:04:00Z",
  });
  expect(page.items[0]).toEqual({
    subject: "8c1e0000-subject-ana",
    email: "ana@acme.example",
    name: "Ana",
    roles: ["colmenis-agents", "colmenis-remote-agents", "colmenis-user"],
    orgAdmin: false,
    lastSignInAt: "2026-12-14T16:20:00Z",
    accessRevokedAt: null,
    agents: 1,
    spendUsd: 8.6,
  });
  expect(page.items[2]?.accessRevokedAt).toBe("2026-12-10T08:00:00Z");
  // No search: no query sent.
  await h.client.listUsers(ORG_ID, {}, h.signal);
  expect(sent(h).body).toEqual({ org_id: ORG_ID });
});

it("reads people without spend while spend cannot be read, and refuses a person without roles", async () => {
  const h = await fixture(
    reply({ users: [wireUser({ spend_usd: null })], spend: null }),
  );
  const page = await h.client.listUsers(ORG_ID, {}, h.signal);
  expect(page.spend).toBeNull();
  expect(page.items[0]?.spendUsd).toBeNull();
  for (const bad of [
    { roles: "colmenis-user" },
    { org_admin: "no" },
    { agents: 1.5 },
    { last_sign_in_at: null },
  ]) {
    const h2 = await fixture(reply({ users: [wireUser(bad)], spend: null }));
    await expect(
      h2.client.listUsers(ORG_ID, {}, h2.signal),
    ).rejects.toMatchObject({ code: "invalid_response" });
  }
});

it("reads a 404 for the user list as the route not being served, and passes a missing directory on", async () => {
  for (const answer of [
    failure(404, "not_found"),
    reply("404 page not found", 404),
  ]) {
    const h = await fixture(answer);
    await expect(
      h.client.listUsers(ORG_ID, {}, h.signal),
    ).rejects.toMatchObject({ code: "api_unavailable" });
  }
  const h = await fixture(failure(503, "directory_unavailable"));
  await expect(h.client.listUsers(ORG_ID, {}, h.signal)).rejects.toMatchObject({
    code: "directory_unavailable",
  });
});

it("lists local agents with kind local, reads them in full and sends only the filters the contract allows", async () => {
  const h = await fixture(
    reply({ agents: [wireLocalAgent()], next_cursor: "c2" }),
  );
  const page = await h.client.listLocalAgents(
    ORG_ID,
    { ownerSubject: SUBJECT_ANA, limit: 20, cursor: "c1" },
    h.signal,
  );
  expect(sent(h)).toMatchObject({
    url: route("agents/list"),
    body: {
      org_id: ORG_ID,
      kind: "local",
      owner_subject: SUBJECT_ANA,
      limit: 20,
      cursor: "c1",
    },
  });
  expect(page.nextCursor).toBe("c2");
  expect(page.items[0]).toMatchObject({
    agentPubkey: PUBKEY_LOCAL,
    agentName: "Researcher",
    ownerSubject: SUBJECT_ANA,
    access: "active",
    revokedAt: null,
    lastActivityAt: "2026-12-15T11:30:00Z",
    messages: 42,
    channelsTruncated: false,
  });
  expect(page.items[0]?.channels?.[1]).toMatchObject({
    communityHost: "acme.relay.colmenis.ai",
    channelId: CHANNEL_DESIGN,
    channelName: "design",
    role: "owner",
    messages: 2,
  });
  await h.client.listLocalAgents(ORG_ID, {}, h.signal);
  expect(sent(h).body).toEqual({ org_id: ORG_ID, kind: "local" });
});

it("reads a local agent the relay could not describe, and an unknown access or role, tolerantly", async () => {
  const h = await fixture(
    reply({
      agents: [
        wireLocalAgent({
          agent_name: null,
          access: "frozen",
          messages: null,
          channels: null,
          channels_truncated: null,
          last_activity_at: null,
        }),
        wireLocalAgent({
          channels: [{ ...wireLocalAgent().channels[0], role: "emperor" }],
        }),
      ],
    }),
  );
  const [blind, odd] = (await h.client.listLocalAgents(ORG_ID, {}, h.signal))
    .items;
  expect(blind).toMatchObject({
    agentName: null,
    access: "unknown",
    messages: null,
    channels: null,
    channelsTruncated: false,
    lastActivityAt: null,
  });
  expect(odd?.channels?.[0]?.role).toBe("unknown");
  const bad = await fixture(
    reply({ agents: [wireLocalAgent({ agent_pubkey: 7 })] }),
  );
  await expect(
    bad.client.listLocalAgents(ORG_ID, {}, bad.signal),
  ).rejects.toMatchObject({ code: "invalid_response" });
});

it("revokes, restores and removes a local agent from a channel, each answering the agent as it now is", async () => {
  const h = await fixture(
    reply({ agent: wireLocalAgent({ access: "revoked" }) }),
  );
  const revoked = await h.client.localAgentAccess(
    ORG_ID,
    { agentPubkey: PUBKEY_LOCAL, action: "revoke" },
    h.signal,
  );
  expect(revoked.access).toBe("revoked");
  expect(sent(h)).toMatchObject({
    url: route("agents/local-access"),
    body: { org_id: ORG_ID, agent_pubkey: PUBKEY_LOCAL, action: "revoke" },
  });
  expect(sent(h).body).not.toHaveProperty("channel_id");
  await h.client.localAgentAccess(
    ORG_ID,
    { agentPubkey: PUBKEY_LOCAL, action: "restore" },
    h.signal,
  );
  expect(sent(h).body.action).toBe("restore");
  await h.client.localAgentAccess(
    ORG_ID,
    {
      agentPubkey: PUBKEY_LOCAL,
      action: "remove_from_channel",
      communityHost: "acme.relay.colmenis.ai",
      channelId: CHANNEL_DESIGN,
    },
    h.signal,
  );
  expect(sent(h).body).toEqual({
    org_id: ORG_ID,
    agent_pubkey: PUBKEY_LOCAL,
    action: "remove_from_channel",
    community_host: "acme.relay.colmenis.ai",
    channel_id: CHANNEL_DESIGN,
  });
});

it("says in words that the relay could not be reached", async () => {
  const h = await fixture(failure(503, "relay_unavailable"));
  await expect(
    h.client.localAgentAccess(
      ORG_ID,
      { agentPubkey: PUBKEY_LOCAL, action: "revoke" },
      h.signal,
    ),
  ).rejects.toMatchObject({
    code: "relay_unavailable",
    message: expect.stringMatching(/relay/i),
  });
});

const API_KEY = "odoo-api-key-1234567890";

it("reads integrations and the catalog, and sends the writes as the contract says", async () => {
  let h: Awaited<ReturnType<typeof fixture>>;
  h = await fixture(() => {
    const path = sent(h).url?.split("/colmenis/admin/")[1];
    if (path === "integrations/list")
      return reply({
        integrations: [wireIntegration()],
        catalog: wireIntegrationCatalog(),
      });
    if (path === "integrations/delete") return reply({});
    return reply({ integration: wireIntegration({ revision: 2 }) });
  });
  const listed = await h.client.listIntegrations(ORG_ID, h.signal);
  expect(listed.integrations[0]).toMatchObject({
    integrationId: INTEGRATION_ODOO,
    name: "Acme Odoo",
    url: "https://acme.odoo.com",
    database: "acme-main-1234567",
    environment: "production",
    status: "active",
    enabled: true,
    hasSecret: true,
    areas: { contacts: "read", sales: "read", inventory: "none" },
    workspaceIds: [WS_RESEARCH],
    revision: 1,
    lastVerification: {
      result: "succeeded",
      odooVersion: "19.0",
      userName: "Colmenis API",
      companies: ["Acme S.A. de C.V."],
      areas: { contacts: "ok", sales: "can_write", inventory: "not_permitted" },
    },
  });
  expect(listed.catalog[0]).toEqual({
    area: "contacts",
    tools: ["search_contacts"],
    fields: ["name", "company", "email", "phone"],
  });
  await h.client.createIntegration(
    ORG_ID,
    "key-1",
    {
      name: "Acme Odoo",
      url: "https://acme.odoo.com",
      environment: "production",
      apiKey: API_KEY,
      areas: { contacts: "read", sales: "none", inventory: "none" },
      workspaceIds: [WS_RESEARCH],
    },
    h.signal,
  );
  await h.client.updateIntegration(
    ORG_ID,
    INTEGRATION_ODOO,
    {
      enabled: false,
      settings: {
        url: "https://acme.dev.odoo.com",
        database: "acme-dev",
        environment: "staging",
      },
      apiKey: API_KEY,
      secretExpiresAt: null,
    },
    1,
    h.signal,
  );
  await h.client.verifyIntegration(ORG_ID, INTEGRATION_ODOO, h.signal);
  await h.client.deleteIntegration(ORG_ID, INTEGRATION_ODOO, h.signal);
  expect(sent(h).url).toBe(route("integrations/delete"));
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => JSON.parse(call.body ?? "null"));
  expect(bodies).toEqual([
    { org_id: ORG_ID },
    {
      org_id: ORG_ID,
      idempotency_key: "key-1",
      kind: "odoo",
      name: "Acme Odoo",
      settings: { url: "https://acme.odoo.com", environment: "production" },
      secret: { api_key: API_KEY },
      areas: { contacts: "read", sales: "none", inventory: "none" },
      workspace_ids: [WS_RESEARCH],
    },
    {
      org_id: ORG_ID,
      integration_id: INTEGRATION_ODOO,
      expected_revision: 1,
      enabled: false,
      settings: {
        url: "https://acme.dev.odoo.com",
        database: "acme-dev",
        environment: "staging",
      },
      secret: { api_key: API_KEY },
      secret_expires_at: null,
    },
    { org_id: ORG_ID, integration_id: INTEGRATION_ODOO },
    { org_id: ORG_ID, integration_id: INTEGRATION_ODOO },
  ]);
});

it("shares accounts by community id and pins an agent to accounts with agents/update", async () => {
  const h = await fixture(
    reply({
      integration: wireIntegration({ community_ids: ["c1"] }),
      agent: wireAgent({ integration_account_ids: [INTEGRATION_ODOO] }),
    }),
  );
  await h.client.createIntegration(
    ORG_ID,
    "key-1",
    {
      name: "Acme Odoo",
      alias: "ventas",
      url: "https://acme.odoo.com",
      environment: "production",
      apiKey: API_KEY,
      areas: { contacts: "read", sales: "none", inventory: "none" },
      communityIds: ["c1"],
    },
    h.signal,
  );
  await h.client.updateIntegration(
    ORG_ID,
    INTEGRATION_ODOO,
    { communityIds: [] },
    1,
    h.signal,
  );
  const pinned = await h.client.updateAgent(
    ORG_ID,
    AGENT_OPS,
    { integrationAccountIds: [INTEGRATION_ODOO] },
    3,
    h.signal,
  );
  await h.client.updateAgent(
    ORG_ID,
    AGENT_OPS,
    { integrationAccountIds: null },
    4,
    h.signal,
  );
  expect(pinned.integrationAccountIds).toEqual([INTEGRATION_ODOO]);
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => JSON.parse(call.body ?? "null"));
  expect(bodies[0]).toMatchObject({ alias: "ventas", community_ids: ["c1"] });
  expect(bodies[0]).not.toHaveProperty("workspace_ids");
  expect(bodies[1]).toMatchObject({ community_ids: [] });
  expect(bodies[1]).not.toHaveProperty("workspace_ids");
  expect(bodies[2]).toEqual({
    org_id: ORG_ID,
    agent_id: AGENT_OPS,
    expected_revision: 3,
    integration_account_ids: [INTEGRATION_ODOO],
  });
  expect(bodies[3].integration_account_ids).toBeNull();
  expect(vi.mocked(h.host.request).mock.calls[2]?.[0].url).toMatch(
    /\/colmenis\/admin\/agents\/update$/,
  );
});

it.each([
  ["invalid_credentials", /refused the API key/i],
  ["unsupported_version", /19 and 20/i],
  ["administrator_user", /Settings/i],
  ["not_found", /no Odoo/i],
  ["not_odoo", /doesn’t answer like Odoo/i],
  ["odoo_blocked", /firewall/i],
  ["odoo_unavailable", /slow or down/i],
  ["invalid_response", /unexpected reply/i],
])(
  "explains a refused key (%s) in plain words, never the server's text or the key",
  async (code, words) => {
    const h = await fixture(
      reply(
        {
          error: { code: "integration_verification_failed", message: code },
          correlation_id: "corr-1",
        },
        422,
      ),
    );
    const error = await h.client
      .createIntegration(
        ORG_ID,
        "key-1",
        {
          name: "Acme Odoo",
          url: "https://acme.odoo.com",
          environment: "production",
          apiKey: API_KEY,
          areas: { contacts: "none", sales: "none", inventory: "none" },
          workspaceIds: [],
        },
        h.signal,
      )
      .catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(AdminApiError);
    expect(error).toMatchObject({
      code: "integration_verification_failed",
      status: 422,
    });
    expect((error as Error).message).toMatch(words);
    expect((error as Error).message).not.toContain(API_KEY);
    expect((error as Error).message).not.toContain("server words");
    expect(error).toMatchObject({ reason: code });
  },
);

it("reads a key with admin rights as a warning, and sends the admin's acceptance only when given", async () => {
  const accepted = {
    accepted_by: "kc-admin",
    accepted_at: "2026-12-19T10:04:06Z",
  };
  const h = await fixture(() =>
    reply({
      integration: wireIntegration({
        last_verification: {
          ...wireIntegration().last_verification,
          warnings: ["administrator_user"],
        },
        admin_user_risk_acceptance: accepted,
      }),
    }),
  );
  const input = {
    name: "Acme Odoo",
    url: "https://acme.odoo.com",
    environment: "production" as const,
    apiKey: API_KEY,
    areas: { contacts: "read", sales: "none", inventory: "none" } as const,
    workspaceIds: [],
  };
  const created = await h.client.createIntegration(
    ORG_ID,
    "key-1",
    { ...input, acceptAdminUserRisk: true },
    h.signal,
  );
  expect(created.lastVerification?.warnings).toEqual(["administrator_user"]);
  expect(created.adminUserRiskAcceptance).toEqual({
    acceptedBy: "kc-admin",
    acceptedAt: "2026-12-19T10:04:06Z",
  });
  await h.client.createIntegration(ORG_ID, "key-2", input, h.signal);
  await h.client.updateIntegration(
    ORG_ID,
    INTEGRATION_ODOO,
    { apiKey: API_KEY, acceptAdminUserRisk: true },
    1,
    h.signal,
  );
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => JSON.parse(call.body ?? "null"));
  expect(bodies[0].accept_admin_user_risk).toBe(true);
  expect(bodies[1]).not.toHaveProperty("accept_admin_user_risk");
  expect(bodies[2].accept_admin_user_risk).toBe(true);
  // Rows without the fields read as no warnings and no acceptance.
  const { warnings: _dropped, ...older } = wireIntegration().last_verification;
  const plain = await fixture(() =>
    reply({
      integration: wireIntegration({
        last_verification: older,
        admin_user_risk_acceptance: undefined,
      }),
    }),
  );
  const old = await plain.client.verifyIntegration(
    ORG_ID,
    INTEGRATION_ODOO,
    plain.signal,
  );
  expect(old.lastVerification?.warnings).toEqual([]);
  expect(old.adminUserRiskAcceptance).toBeNull();
});

it("reads the integrations routes not being configured or served as unavailable", async () => {
  const off = await fixture(failure(503, "integrations_unavailable"));
  const error = await off.client
    .listIntegrations(ORG_ID, off.signal)
    .catch((failed: unknown) => failed);
  expect(error).toMatchObject({
    code: "integrations_unavailable",
    status: 503,
  });
  expect(isUnavailable(error)).toBe(true);
  const missing = await fixture(failure(404, "not_found"));
  await expect(
    missing.client.listIntegrations(ORG_ID, missing.signal),
  ).rejects.toMatchObject({ code: "api_unavailable" });
});

it("reads the communities a community administrator administers, and what the server leaves out for them", async () => {
  const scoped = await fixture(
    reply({
      organizations: [
        {
          org_id: ORG_ID,
          alias: "acme",
          status: "active",
          admin_scope: "communities",
          community_ids: ["community-a"],
        },
      ],
    }),
  );
  expect(await scoped.client.organizations(scoped.signal)).toMatchObject([
    { adminScope: "communities", communityIds: ["community-a"] },
  ]);
  const quotas = await fixture(
    reply({
      admin_scope: "communities",
      community_ids: ["community-a"],
      org: null,
      workspaces: [],
      defaults: wireQuotas().defaults,
    }),
  );
  expect((await quotas.client.quotas(ORG_ID, quotas.signal)).org).toBeNull();
  const spend = await fixture(
    reply(
      wireSpend({
        admin_scope: "communities",
        budget_usd: null,
        unattributed_usd: null,
        people: [],
      }),
    ),
  );
  expect(await spend.client.spendSummary(ORG_ID, spend.signal)).toMatchObject({
    budgetUsd: null,
    unattributedUsd: null,
    people: [],
  });
});

it("asks the server for one community's agents", async () => {
  const h = await fixture(reply({ agents: [] }));
  await h.client.listAgents(ORG_ID, { communityId: "community-a" }, h.signal);
  expect(sent(h).body).toEqual({
    org_id: ORG_ID,
    community_id: "community-a",
  });
});

const builderlabRoute = (path: string) =>
  `https://builderlab.example/api/goose/v1/colmenis/organizations/${path}`;

it("reads the organization's default language and the caller's role from Builderlab", async () => {
  const h = await fixture(
    reply({
      organization: { id: ORG_ID, role: "owner", default_locale: "es" },
      correlation_id: "corr-1",
    }),
  );
  expect(await h.client.organizationLanguage(ORG_ID, h.signal)).toEqual({
    role: "owner",
    defaultLocale: "es",
  });
  expect(sent(h)).toEqual({
    url: builderlabRoute("get"),
    method: "POST",
    body: { org_id: ORG_ID },
  });
});

it("reads no default language when the server omits it", async () => {
  const h = await fixture(
    reply({ organization: { id: ORG_ID, role: "owner" } }),
  );
  expect(await h.client.organizationLanguage(ORG_ID, h.signal)).toEqual({
    role: "owner",
    defaultLocale: undefined,
  });
});

it("changes the organization's default language with the owner's update", async () => {
  const h = await fixture(
    reply({
      organization: { id: ORG_ID, role: "owner", default_locale: "en" },
    }),
  );
  expect(
    await h.client.setOrganizationLanguage(ORG_ID, "en", h.signal),
  ).toEqual({ role: "owner", defaultLocale: "en" });
  expect(sent(h)).toEqual({
    url: builderlabRoute("update"),
    method: "POST",
    body: { org_id: ORG_ID, default_locale: "en" },
  });
});

it("refuses a default language update with the server's code", async () => {
  const h = await fixture(failure(403, "authorization_denied"));
  const error = await h.client
    .setOrganizationLanguage(ORG_ID, "en", h.signal)
    .catch((e) => e);
  expect(error).toBeInstanceOf(AdminApiError);
  expect(error.code).toBe("authorization_denied");
});
