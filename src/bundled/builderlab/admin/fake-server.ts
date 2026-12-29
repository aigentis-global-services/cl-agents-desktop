// An in-memory stand-in for the runtime's organization admin routes, built
// from docs/admin-api-contract.md. Only tests and the browser fixture import
// it: the shipped panel never shows made-up data.
import type { HostRequest, HostResponse } from "../../../features/host/service";
import { odooOrigin } from "./integration-text";
import {
  AGENT_NIGHT,
  AGENT_OPS,
  AGENT_RESEARCH,
  CONN_AIGENTIS,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  CONN_BEDROCK,
  ORG_ID,
  PUBKEY_LOCAL_2,
  WS_OPS,
  WS_RESEARCH,
  SUBJECT_BEN,
  wireAgent,
  wireLocalAgent,
  wireBedrockConnection,
  wireCommunitySettings,
  wireConnection,
  wireIntegration,
  wireIntegrationCatalog,
  wireKnowledge,
  wireMember,
  wireOrganization,
  wireQuota,
  wireSpend,
  wireUser,
  wireUsers,
  wireWorkspace,
} from "./wire-fixtures";

// biome-ignore lint/suspicious/noExplicitAny: a stand-in for loosely typed JSON bodies in a test double.
type Json = Record<string, any>;

export type FakeAdmin = ReturnType<typeof createFakeAdmin>;

const json = (body: unknown, status = 200): HostResponse => ({
  status,
  headers: {},
  body: JSON.stringify(body),
});
export const apiError = (
  status: number,
  code: string,
  headers: Record<string, string> = {},
): HostResponse => ({
  status,
  headers,
  body: JSON.stringify({
    error: { code, message: "words for the log" },
    correlation_id: "corr-fixture",
  }),
});

export function createFakeAdmin(
  options: {
    /** `false` answers every route as Builderlab does before the runtime serves it. */
    served?: boolean;
    directory?: boolean;
    workspaces?: boolean;
    /** `false` answers the knowledge routes as a server without them does. */
    knowledgeServed?: boolean;
    /** `false` answers the agent routes as a server without them does. */
    agentsServed?: boolean;
    /** `false` answers `spend/summary` as a server without it does. */
    spendServed?: boolean;
    /** Agents of the organization, as patches of the wire fixture; the default is three. */
    agents?: Json[];
    /** Local agents of the organization, as patches of the wire fixture; the default is two. */
    localAgents?: Json[];
    /** The spend summary, as a patch of the wire fixture. */
    spend?: Json;
    /** `false` answers `users/list` as a server without it does. */
    usersServed?: boolean;
    /** People of the organization, as patches of the wire fixture; the default is three. */
    users?: Json[];
    /** The period of `users/list`; `null` as when spend cannot be read. */
    usersSpend?: Json | null;
    /** `false` answers the integrations routes as a server without them does (404). */
    integrationsServed?: boolean;
    /** `false` answers them 503 `integrations_unavailable`: no key custody configured. */
    integrationsConfigured?: boolean;
    /** Registered integrations, as patches of the wire fixture. */
    integrations?: Json[];
    /** Granted bases nobody registered. */
    available?: string[];
    /** Registered bases, as patches of the wire fixture. */
    knowledge?: Json[];
    orgs?: { org_id: string; alias: string; status?: string }[];
    /** Answers as the runtime does to an account that administers only these
     * communities (by community id): `orgs/list` says so, the community's own
     * routes work, and organization-wide ones are refused with 403. */
    communityAdmin?: string[];
    /** Agent requests (`agent-drafts/*`, D97), as wire drafts; none by default. */
    agentDrafts?: Json[];
  } = {},
) {
  const state = {
    served: options.served ?? true,
    directory: options.directory ?? true,
    orgs: options.orgs ?? [{ org_id: ORG_ID, alias: "acme" }],
    communityAdmin: options.communityAdmin
      ? new Set(options.communityAdmin)
      : undefined,
    organization: wireOrganization() as Json,
    connections: [wireConnection()] as Json[],
    workspaces: (options.workspaces === false
      ? []
      : [
          wireWorkspace(),
          wireWorkspace({
            workspace_id: WS_OPS,
            name: "Operations",
            allowed_harnesses: ["goose"],
            default_harness: "goose",
            agent_count: 0,
            member_count: 1,
            revision: 1,
          }),
        ]) as Json[],
    /** Settings of each community, keyed by community id. */
    communities: new Map<string, Json>([
      [COMMUNITY_GENERAL, wireCommunitySettings()],
      [
        COMMUNITY_DESIGN,
        wireCommunitySettings({
          community_id: COMMUNITY_DESIGN,
          slug: "design",
          host: "acme-design.relay.colmenis.ai",
          agent_count: 0,
          revision: 1,
        }),
      ],
    ]),
    knowledgeServed: options.knowledgeServed ?? true,
    integrationsServed: options.integrationsServed ?? true,
    integrationsConfigured: options.integrationsConfigured ?? true,
    integrations: (options.integrations ?? []).map((patch, index) =>
      wireIntegration({
        integration_id: `01930000-0000-7000-8000-0000000000e${index + 1}`,
        name: `Odoo ${index + 1}`,
        workspace_ids: [],
        ...patch,
      }),
    ) as Json[],
    catalog: wireIntegrationCatalog() as Json[],
    /** The `error_code` Odoo's check fails with next; `null` when the key is accepted. */
    odooFailure: null as string | null,
    /** The key's Odoo user has the Settings right: refused unless accepted. */
    odooAdminUser: false,
    agentsServed: options.agentsServed ?? true,
    spendServed: options.spendServed ?? true,
    agents: (
      options.agents ?? [
        {},
        {
          agent_id: AGENT_RESEARCH,
          agent_name: "Research bot",
          owner_subject: SUBJECT_BEN,
          status: "suspended",
          suspended_reason: "admin",
          runtime_state: "stopped",
          access: { sharing: true, people: 0, channels: 0 },
          revision: 2,
        },
        {
          agent_id: AGENT_NIGHT,
          agent_name: "Night shift",
          workspace_id: WS_OPS,
          harness: "goose",
          model_id: null,
          reasoning_effort: null,
          model_status: "setup_required",
          status: "unattested",
          runtime_state: "pending",
          access: { sharing: true, people: 0, channels: 0 },
          revision: 1,
        },
      ]
    ).map((patch) => wireAgent(patch)) as Json[],
    localAgents: (
      options.localAgents ?? [
        {},
        {
          agent_pubkey: PUBKEY_LOCAL_2,
          agent_name: null,
          owner_subject: SUBJECT_BEN,
          access: "inactive",
          grant_expires_at: null,
          last_seen_at: "2026-12-12T08:00:00Z",
          last_activity_at: "2026-12-12T08:00:00Z",
          messages: 0,
          channels: [],
        },
      ]
    ).map((patch) => wireLocalAgent(patch)) as Json[],
    /** Makes the relay unreachable: `agents/local-access` answers 503 `relay_unavailable`. */
    relayDown: false,
    spend: options.spend ?? ({} as Json),
    usersServed: options.usersServed ?? true,
    users: (options.users
      ? options.users.map((patch) => wireUser(patch))
      : wireUsers().users) as Json[],
    usersSpend:
      options.usersSpend === undefined
        ? (wireUsers().spend as Json)
        : options.usersSpend,
    /** Each person's gateway access once an administrator changed it. */
    gatewayAccess: new Map<string, "enabled" | "revoked">(),
    /** Subjects that can no longer own a running agent: resuming theirs is refused. */
    inactiveOwners: new Set<string>(),
    /** Makes resuming answer 422 `quota_exceeded`. */
    agentQuotaFull: false,
    available: options.available ?? ["ABCDEFGHIJ"],
    knowledge: (options.knowledge ?? []).map((patch, index) =>
      wireKnowledge({
        knowledge_id: `01930000-0000-7000-8000-0000000000b${index + 1}`,
        knowledge_base_id: `BASE${String(index).padStart(6, "0")}`,
        ...patch,
      }),
    ) as Json[],
    members: {
      [WS_RESEARCH]: [
        wireMember(),
        wireMember({
          subject: "b2f0-subject-ben",
          email: "ben@acme.example",
          name: "Ben",
          role: "admin",
          is_default: false,
        }),
      ],
      [WS_OPS]: [wireMember()],
    } as Record<string, Json[]>,
    people: [
      { subject: "c3-subject-cora", email: "cora@acme.example", name: "Cora" },
      { subject: "d4-subject-dan", email: "dan@acme.example", name: "Dan" },
      {
        subject: "8c1e0000-subject-ana",
        email: "ana@acme.example",
        name: "Ana",
      },
    ],
    /** What `connections/verify` reports next. */
    verification: { result: "succeeded", error_code: null } as Json,
    /** One-shot failures, by route. */
    failures: new Map<string, HostResponse>(),
    /** Routes whose next reply is lost on the way back, after the server acted. */
    lostReplies: new Set<string>(),
    /** Every request, in order, secrets included: tests assert on the wire. */
    calls: [] as { route: string; body: Json }[],
    agentDrafts: (options.agentDrafts ?? []) as Json[],
    idempotent: new Map<string, { body: string; response: HostResponse }>(),
    nextId: 100,
  };
  const at = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const find = (list: Json[], key: string, id: unknown) =>
    list.find((item) => item[key] === id);
  const bump = (item: Json) => {
    item.revision += 1;
    item.updated_at = at();
  };
  const conflict = (item: Json, body: Json) =>
    body.expected_revision !== undefined &&
    body.expected_revision !== item.revision;
  const taken = (list: Json[], name: string, except?: Json) =>
    list.some(
      (item) =>
        item !== except &&
        item.name.toLowerCase() === String(name).toLowerCase(),
    );
  const page = (items: Json[], body: Json, key: string): HostResponse => {
    const limit = body.limit ?? 50;
    const start = body.cursor ? Number(body.cursor) : 0;
    const slice = items.slice(start, start + limit);
    return json({
      [key]: slice,
      ...(start + limit < items.length
        ? { next_cursor: String(start + limit) }
        : {}),
    });
  };
  const secretState = (connection: Json, secret: unknown) => {
    if (typeof secret === "string" && secret) {
      connection.has_secret = true;
      connection.secret_updated_at = at();
    }
  };
  const models = (input: Json[], orgId: string) =>
    input.map((model) => ({
      model_id: `org-${orgId}/${model.name}`,
      ...model,
    }));

  function handle(route: string, body: Json): HostResponse {
    if (
      !state.served ||
      (route.startsWith("knowledge/") && !state.knowledgeServed) ||
      (route.startsWith("integrations/") && !state.integrationsServed) ||
      (route.startsWith("agents/") && !state.agentsServed) ||
      (route === "spend/summary" && !state.spendServed) ||
      (route === "users/list" && !state.usersServed)
    )
      return { status: 404, headers: {}, body: "404 page not found" };
    const failure = state.failures.get(route);
    if (failure) {
      state.failures.delete(route);
      return failure;
    }
    if (route.startsWith("integrations/") && !state.integrationsConfigured)
      return apiError(503, "integrations_unavailable");
    if (route === "orgs/list")
      return json({
        organizations: state.orgs.map((org) => ({
          status: "active",
          admin_scope: state.communityAdmin ? "communities" : "organization",
          community_ids: state.communityAdmin
            ? [...state.communityAdmin]
            : null,
          ...org,
        })),
      });
    if (!state.orgs.some((org) => org.org_id === body.org_id))
      return apiError(404, "organization_not_found");
    const refused = communityAdminRefusal(route, body);
    if (refused) return refused;
    // Any route with an organization id sets it up on first access.
    for (const org of state.orgs)
      if (org.org_id === body.org_id) org.status = "active";
    if (route === "orgs/get") return json({ organization: state.organization });
    if (route === "quotas/get" && state.communityAdmin)
      return json({
        admin_scope: "communities",
        community_ids: [...state.communityAdmin],
        org: null,
        workspaces: [],
        defaults: { org: wireQuota("org"), workspace: wireQuota("workspace") },
      });
    if (route === "quotas/get")
      return json({
        org: {
          quota: wireQuota("org"),
          usage: {
            workspaces: state.workspaces.length,
            agents: 4,
            volume_used_gib: 3.1,
            spend_usd: 12.5,
          },
        },
        workspaces: state.workspaces.map((w) => ({
          workspace_id: w.workspace_id,
          name: w.name,
          quota: w.quota,
          usage: {
            agents: w.agent_count,
            volume_used_gib: 1.2,
            spend_usd: 9.75,
          },
        })),
        defaults: { org: wireQuota("org"), workspace: wireQuota("workspace") },
      });

    // Creates are replayed for a repeated key, and refused for a changed body.
    if (
      route === "workspaces/create" ||
      route === "connections/create" ||
      route === "knowledge/create" ||
      route === "integrations/create"
    ) {
      const key = `${route}:${body.idempotency_key}`;
      const known = state.idempotent.get(key);
      const text = JSON.stringify(body);
      if (known)
        return known.body === text
          ? known.response
          : apiError(409, "idempotency_key_reused");
      const response = create(route, body);
      if (response.status < 300)
        state.idempotent.set(key, { body: text, response });
      return response;
    }

    if (route === "workspaces/list")
      return page(
        state.workspaces.filter(
          (w) => !body.status || w.status === body.status,
        ),
        body,
        "workspaces",
      );
    if (route.startsWith("workspaces/")) return workspaceRoute(route, body);
    if (route.startsWith("members/")) return memberRoute(route, body);
    if (route.startsWith("agent-drafts/")) return agentDraftRoute(route, body);
    if (route === "directory/search") {
      if (!state.directory) return apiError(503, "directory_unavailable");
      const query = String(body.query ?? "").toLowerCase();
      return page(
        state.people.filter(
          (p) =>
            p.email.startsWith(query) || p.name.toLowerCase().startsWith(query),
        ),
        body,
        "people",
      );
    }
    if (route === "connections/list")
      return page(state.connections, body, "connections");
    if (route.startsWith("connections/")) return connectionRoute(route, body);
    if (route.startsWith("knowledge/")) return knowledgeRoute(route, body);
    if (route.startsWith("integrations/")) return integrationRoute(route, body);
    if (route.startsWith("agents/")) return agentRoute(route, body);
    if (route.startsWith("communities/")) return communityRoute(route, body);
    if (route === "spend/summary" && state.communityAdmin) {
      const spend = wireSpend(state.spend as Record<string, unknown>);
      const own = (row: Json) => state.communityAdmin?.has(row.community_id);
      const workspaces = spend.workspaces.filter(own);
      const agents = spend.agents.filter(own);
      return json({
        ...spend,
        admin_scope: "communities",
        community_ids: [...state.communityAdmin],
        workspaces,
        agents,
        total_usd: workspaces.reduce(
          (total: number, row: Json) => total + row.spend_usd,
          0,
        ),
        total_tokens: {
          input: workspaces.reduce(
            (total: number, row: Json) => total + row.tokens.input,
            0,
          ),
          output: workspaces.reduce(
            (total: number, row: Json) => total + row.tokens.output,
            0,
          ),
        },
        budget_usd: null,
        unattributed_usd: null,
        people: [],
      });
    }
    if (route === "spend/summary") {
      const spend = wireSpend(state.spend as Record<string, unknown>);
      return json({
        ...spend,
        ...(spend.people && {
          people: spend.people.map((person: Json) => ({
            ...person,
            gateway_access:
              state.gatewayAccess.get(person.subject) ?? person.gateway_access,
          })),
        }),
      });
    }
    if (route === "users/gateway-access") {
      const spend = wireSpend(state.spend as Record<string, unknown>);
      const known =
        state.people.some((person) => person.subject === body.subject) ||
        (spend.people ?? []).some(
          (person: Json) => person.subject === body.subject,
        );
      if (!known) return apiError(404, "not_found");
      const access = body.enabled ? "enabled" : "revoked";
      state.gatewayAccess.set(body.subject, access);
      return json({
        subject: body.subject,
        gateway_access: access,
        revoked_at: body.enabled ? null : "2026-12-19T10:00:00Z",
      });
    }
    if (route === "users/list") {
      if (!state.directory) return apiError(503, "directory_unavailable");
      const query = String(body.query ?? "").toLowerCase();
      const found = state.users.filter((user) =>
        [user.name, user.email].some((text) =>
          String(text ?? "")
            .toLowerCase()
            .startsWith(query),
        ),
      );
      const listed = JSON.parse(page(found, body, "users").body);
      return json({
        ...listed,
        // Without spend, no one's spend is known either.
        ...(state.usersSpend === null
          ? {
              users: listed.users.map((user: Json) => ({
                ...user,
                spend_usd: null,
              })),
            }
          : {}),
        spend: state.usersSpend,
      });
    }
    return apiError(400, "invalid_request");
  }

  function create(route: string, body: Json): HostResponse {
    if (route === "integrations/create") {
      if (state.integrations.length >= 10)
        return apiError(422, "quota_exceeded");
      const refused = integrationProblem(body, undefined);
      if (refused) return refused;
      const created = wireIntegration({
        integration_id: `01930000-0000-7000-8000-${String(state.nextId++).padStart(12, "0")}`,
        name: body.name,
        enabled: true,
        status: "active",
        settings: settingsOf(body.settings),
        secret_updated_at: at(),
        secret_expires_at: body.secret_expires_at ?? null,
        areas: areasOf(body.areas),
        workspace_ids: body.workspace_ids ?? [],
        last_verification: verification(),
        ...acceptance(body),
        revision: 1,
      });
      state.integrations.push(created);
      return json({ integration: created }, 201);
    }
    if (route === "knowledge/create") {
      if (
        !body.community_id ||
        body.workspace_ids !== undefined ||
        body.community_ids !== undefined ||
        // Own bases are not offered yet.
        (body.provider !== undefined && body.provider !== "bedrock")
      )
        return apiError(400, "invalid_request");
      if (!state.communities.has(body.community_id))
        return apiError(404, "not_found");
      if (takenKnowledge(body.community_id, body.name))
        return apiError(409, "name_taken");
      if (!state.available.includes(body.knowledge_base_id))
        return apiError(422, "knowledge_base_not_granted");
      const created = wireKnowledge({
        knowledge_id: `01930000-0000-7000-8000-${String(state.nextId++).padStart(12, "0")}`,
        community_id: body.community_id,
        name: body.name,
        description: body.description,
        knowledge_base_id: body.knowledge_base_id,
        vector_store: { id: body.knowledge_base_id, state: "registered" },
        revision: 1,
      });
      state.available = state.available.filter(
        (id) => id !== body.knowledge_base_id,
      );
      state.knowledge.push(created);
      return json({ knowledge: created }, 201);
    }
    if (route === "workspaces/create") {
      if (taken(state.workspaces, body.name))
        return apiError(409, "name_taken");
      if (state.workspaces.length >= 5) return apiError(422, "quota_exceeded");
      const created = wireWorkspace({
        workspace_id: `01930000-0000-7000-8000-${String(state.nextId++).padStart(12, "0")}`,
        name: body.name,
        allowed_harnesses: body.allowed_harnesses ?? ["colmenis-agent"],
        default_harness: body.default_harness ?? "colmenis-agent",
        connection_id: body.connection_id ?? CONN_AIGENTIS,
        allowed_models: body.allowed_models,
        default_model: body.default_model,
        quota: { ...wireQuota("workspace"), ...body.quota },
        volume: { state: "provisioning", used_gib: null, measured_at: null },
        agent_count: 0,
        member_count: 0,
        revision: 1,
      });
      state.workspaces.push(created);
      state.members[created.workspace_id] = [];
      return json({ workspace: created }, 201);
    }
    if (taken(state.connections, body.name)) return apiError(409, "name_taken");
    if (
      body.kind === "aigentis_bedrock" &&
      state.connections.some((c) => c.kind === "aigentis_bedrock")
    )
      return apiError(422, "connection_exists");
    const id = `01930000-0000-7000-8000-${String(state.nextId++).padStart(12, "0")}`;
    const settings =
      body.kind === "customer_bedrock"
        ? {
            ...body.settings,
            external_id: "cxi_4kq0abcdefghijklmnopqrstuvwxyz12",
            trusted_principal_arn:
              "arn:aws:iam::350146358209:role/dev-iam-litellm",
          }
        : (body.settings ?? {});
    const created = wireConnection({
      connection_id: id,
      name: body.name,
      kind: body.kind,
      status: "pending_verification",
      settings,
      models: models(body.models ?? [], body.org_id),
      workspace_count: 0,
      revision: 1,
    });
    secretState(created, body.secret);
    state.connections.push(created);
    return json({ connection: created }, 201);
  }

  const refusal = () => apiError(403, "authorization_denied");
  /** Whether an organization-wide item is shared with a community the account
   * administers; always, for an organization administrator. */
  const inScope = (field: string, id: string) =>
    !state.communityAdmin ||
    [...state.communityAdmin].some((community) =>
      ((state.communities.get(community)?.[field] ?? []) as string[]).includes(
        id,
      ),
    );
  const ORGANIZATION_ONLY = [
    /^orgs\/(get|update)$/,
    /^(connections|workspaces|members|users)\//,
    /^directory\//,
    /^agents\/local-access$/,
    /^(knowledge|integrations)\/(create|update|delete|verify)$/,
  ];
  /** What the runtime refuses an account that administers only some communities. */
  function communityAdminRefusal(
    route: string,
    body: Json,
  ): HostResponse | undefined {
    const scope = state.communityAdmin;
    if (!scope) return undefined;
    if (
      ORGANIZATION_ONLY.some((pattern) => pattern.test(route)) ||
      (route === "agents/list" && body.kind === "local")
    )
      return refusal();
    if (route.startsWith("communities/settings/")) {
      if (!scope.has(body.community_id)) return refusal();
      if (body.quota !== undefined || body.local_gateway !== undefined)
        return refusal();
    }
    if (
      route === "agents/list" &&
      body.community_id &&
      !scope.has(body.community_id)
    )
      return refusal();
    const agent = body.agent_id
      ? state.agents.find((a) => a.agent_id === body.agent_id)
      : undefined;
    if (route.startsWith("agents/") && agent && !scope.has(agent.community_id))
      return refusal();
    if (route === "agents/duplicate" && !scope.has(body.target_community_id))
      return refusal();
    return undefined;
  }

  function communityRoute(route: string, body: Json): HostResponse {
    const community = state.communities.get(body.community_id);
    if (!community) return apiError(404, "not_found");
    if (route === "communities/settings/get")
      return json({ settings: community });
    if (route !== "communities/settings/update")
      return { status: 404, headers: {}, body: "404 page not found" };
    if (community.status === "archived")
      return apiError(409, "community_archived");
    if (conflict(community, body)) return apiError(409, "revision_conflict");
    const {
      quota,
      local_gateway,
      connection_ids,
      org_id: _o,
      community_id: _c,
      expected_revision: _e,
      ...rest
    } = body;
    if (connection_ids && connection_ids.length !== 1)
      return apiError(400, "invalid_request");
    Object.assign(community, rest);
    if (connection_ids) community.connection_ids = connection_ids;
    if (quota) community.quota = { ...community.quota, ...quota };
    if (local_gateway) community.local_gateway = local_gateway;
    bump(community);
    return json({ settings: community });
  }

  function workspaceRoute(route: string, body: Json): HostResponse {
    const workspace = find(state.workspaces, "workspace_id", body.workspace_id);
    if (!workspace) return apiError(404, "not_found");
    if (route === "workspaces/get") return json({ workspace });
    if (route === "workspaces/delete") {
      if (workspace.agent_count > 0)
        return apiError(409, "workspace_not_empty");
      workspace.status = "deleting";
      workspace.purge_after = "2027-01-14T10:04:05Z";
      bump(workspace);
      return json({ workspace });
    }
    if (route === "workspaces/restore") {
      if (workspace.status !== "deleting")
        return apiError(409, "invalid_state");
      workspace.status = "active";
      workspace.purge_after = null;
      bump(workspace);
      return json({ workspace });
    }
    if (workspace.status === "deleting")
      return apiError(409, "workspace_deleting");
    if (conflict(workspace, body)) return apiError(409, "revision_conflict");
    if (
      body.name !== undefined &&
      taken(state.workspaces, body.name, workspace)
    )
      return apiError(409, "name_taken");
    const {
      quota,
      org_id: _o,
      workspace_id: _w,
      expected_revision: _e,
      ...rest
    } = body;
    Object.assign(workspace, rest);
    if (quota) workspace.quota = { ...workspace.quota, ...quota };
    bump(workspace);
    return json({ workspace });
  }

  function memberRoute(route: string, body: Json): HostResponse {
    if (route === "members/set-default") {
      for (const list of Object.values(state.members))
        for (const m of list)
          if (m.subject === body.subject) m.is_default = false;
      if (body.workspace_id === null) return json({});
      const member = find(
        state.members[body.workspace_id] ?? [],
        "subject",
        body.subject,
      );
      if (!member) return apiError(404, "not_found");
      member.is_default = true;
      return json({ member });
    }
    const workspace = find(state.workspaces, "workspace_id", body.workspace_id);
    if (!workspace) return apiError(404, "not_found");
    const list = state.members[workspace.workspace_id] ?? [];
    state.members[workspace.workspace_id] = list;
    if (route === "members/list") return page(list, body, "members");
    const member = find(list, "subject", body.subject);
    if (route === "members/add") {
      if (member) return json({ member });
      const person = state.people.find((p) => p.subject === body.subject);
      const added = wireMember({
        subject: body.subject,
        role: body.role ?? "member",
        is_default: false,
        email: person?.email,
        name: person?.name,
      });
      list.push(added);
      workspace.member_count = list.length;
      return json({ member: added });
    }
    if (!member) {
      return route === "members/remove"
        ? json({ removed: false })
        : apiError(404, "not_found");
    }
    if (route === "members/update") {
      member.role = body.role;
      return json({ member });
    }
    if (member.subject === "owner-of-agents")
      return apiError(409, "member_owns_agents");
    list.splice(list.indexOf(member), 1);
    workspace.member_count = list.length;
    return json({ removed: true });
  }

  function localAgentRoute(route: string, body: Json): HostResponse {
    if (route === "agents/list")
      return page(
        state.localAgents.filter(
          (a) => !body.owner_subject || a.owner_subject === body.owner_subject,
        ),
        body,
        "agents",
      );
    const agent = find(state.localAgents, "agent_pubkey", body.agent_pubkey);
    if (!agent) return apiError(404, "not_found");
    const channelFields =
      body.community_host !== undefined || body.channel_id !== undefined;
    if (body.action === "remove_from_channel") {
      if (!body.community_host || !body.channel_id)
        return apiError(400, "invalid_request");
    } else if (channelFields || !["revoke", "restore"].includes(body.action))
      return apiError(400, "invalid_request");
    if (body.action === "revoke") {
      agent.access = "revoked";
      agent.revoked_at ??= at();
      agent.grant_expires_at = null;
      if (state.relayDown) return apiError(503, "relay_unavailable");
      agent.channels = [];
      agent.messages = 0;
    } else if (body.action === "restore") {
      agent.access = "inactive";
      agent.revoked_at = null;
    } else if (state.relayDown) return apiError(503, "relay_unavailable");
    else {
      const channels = (agent.channels ?? []) as Json[];
      const channel = channels.find(
        (c) =>
          c.channel_id === body.channel_id &&
          c.community_host === body.community_host,
      );
      if (channel?.role === "owner") return apiError(409, "invalid_state");
      if (channel) {
        channels.splice(channels.indexOf(channel), 1);
        agent.messages -= channel.messages;
      }
    }
    return json({ agent });
  }

  function agentRoute(route: string, body: Json): HostResponse {
    if (route === "agents/local-access" || body.kind === "local") {
      if (route === "agents/list" && (body.workspace_id || body.status))
        return apiError(400, "invalid_request");
      return localAgentRoute(route, body);
    }
    if (route === "agents/list")
      return page(
        state.agents.filter(
          (a) =>
            (!body.workspace_id || a.workspace_id === body.workspace_id) &&
            (!body.community_id || a.community_id === body.community_id) &&
            (!state.communityAdmin ||
              state.communityAdmin.has(a.community_id)) &&
            (!body.owner_subject || a.owner_subject === body.owner_subject) &&
            (!body.status || a.status === body.status),
        ),
        body,
        "agents",
      );
    if (route === "agents/move") return apiError(410, "route_removed");
    const agent = find(state.agents, "agent_id", body.agent_id);
    if (route === "agents/duplicate") {
      if (!agent) return apiError(404, "not_found");
      const key = `${route}:${body.idempotency_key}`;
      const known = state.idempotent.get(key);
      const text = JSON.stringify(body);
      if (known)
        return known.body === text
          ? known.response
          : apiError(409, "idempotency_key_reused");
      const target = state.communities.get(body.target_community_id);
      if (!target) return apiError(404, "not_found");
      if (target.status === "archived")
        return apiError(409, "community_archived");
      if (agent.community_id === body.target_community_id)
        return apiError(409, "invalid_state");
      const name = body.agent_name ?? agent.agent_name;
      if (
        state.agents.some(
          (a) =>
            a.community_id === body.target_community_id &&
            a.owner_subject === agent.owner_subject &&
            a.agent_name === name,
        )
      )
        return apiError(409, "name_taken");
      const copy = wireAgent({
        ...agent,
        agent_id: `01930000-0000-7000-8000-${String(state.nextId++).padStart(12, "0")}`,
        agent_pubkey: "9f".repeat(32),
        agent_name: name,
        community_id: body.target_community_id,
        duplicated_from: agent.agent_id,
        status: "unattested",
        suspended_reason: null,
        runtime_state: "pending",
        revision: 1,
      });
      state.agents.push(copy);
      const response = json({ agent: copy }, 201);
      state.idempotent.set(key, { body: text, response });
      return response;
    }
    if (route === "agents/delete") {
      if (agent) state.agents.splice(state.agents.indexOf(agent), 1);
      return json({ status: agent ? "deleted" : "not_found" });
    }
    if (!agent) return apiError(404, "not_found");
    if (route === "agents/get") return json({ agent });
    if (route === "agents/suspend") {
      if (agent.status !== "suspended") {
        agent.status = "suspended";
        agent.suspended_reason = "admin";
        agent.runtime_state = "stopped";
        bump(agent);
      }
      return json({ agent });
    }
    if (route === "agents/resume") {
      if (agent.status !== "suspended") return apiError(409, "invalid_state");
      if (state.organization.status === "suspended")
        return apiError(409, "organization_suspended");
      if (state.inactiveOwners.has(agent.owner_subject))
        return apiError(409, "owner_inactive");
      if (state.agentQuotaFull) return apiError(422, "quota_exceeded");
      agent.status = "active";
      agent.suspended_reason = null;
      agent.runtime_state = "running";
      bump(agent);
      return json({ agent });
    }
    // `agents/update` is not served by the runtime yet.
    return { status: 404, headers: {}, body: "404 page not found" };
  }

  const settingsOf = (settings: Json) => ({
    url: settings.url,
    ...(settings.database ? { database: settings.database } : {}),
    environment: settings.environment ?? "production",
  });
  const areasOf = (areas: Json | undefined) => ({
    contacts: "none",
    sales: "none",
    inventory: "none",
    ...(areas ?? {}),
  });
  const verification = (): Json =>
    state.odooFailure
      ? {
          result: "failed",
          error_code: state.odooFailure,
          at: at(),
          odoo_version: null,
          user_name: null,
          companies: [],
          areas: {},
        }
      : {
          result: "succeeded",
          error_code: null,
          at: at(),
          odoo_version: "19.0",
          user_name: "Colmenis API",
          companies: ["Acme S.A. de C.V."],
          areas: {
            contacts: "ok",
            sales: "can_write",
            inventory: "not_permitted",
          },
          warnings: state.odooAdminUser ? ["administrator_user"] : [],
        };

  /** What a saved key records about the Settings right (contract §4.10). */
  const acceptance = (body: Json) => ({
    admin_user_risk_acceptance:
      state.odooAdminUser && body.accept_admin_user_risk === true
        ? { accepted_by: "kc-admin", accepted_at: at() }
        : null,
  });

  /** The rules of contract section 4.10 that a client can trip over. */
  function integrationProblem(
    body: Json,
    current: Json | undefined,
  ): HostResponse | undefined {
    const url = body.settings?.url;
    if (body.settings) {
      if (typeof url !== "string" || odooOrigin(url) === undefined)
        return apiError(400, "invalid_request");
      if (
        body.settings.database &&
        !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/.test(body.settings.database)
      )
        return apiError(400, "invalid_request");
    }
    if (
      Object.values(body.areas ?? {}).some(
        (access) => access !== "none" && access !== "read",
      )
    )
      return apiError(400, "invalid_request");
    if (body.secret !== undefined) {
      const key = body.secret?.api_key;
      if (typeof key !== "string" || key.length < 16 || key.length > 128)
        return apiError(400, "invalid_request");
    }
    if (
      current &&
      body.settings &&
      (body.settings.url !== current.settings.url ||
        (body.settings.database ?? null) !==
          (current.settings.database ?? null)) &&
      body.secret === undefined
    )
      return apiError(400, "invalid_request");
    if (!current && body.secret === undefined)
      return apiError(400, "invalid_request");
    if (
      body.name !== undefined &&
      taken(state.integrations, body.name, current)
    )
      return apiError(409, "name_taken");
    for (const id of body.workspace_ids ?? []) {
      const workspace = find(state.workspaces, "workspace_id", id);
      if (!workspace) return apiError(404, "not_found");
      if (workspace.status === "deleting")
        return apiError(409, "workspace_deleting");
      if (
        state.integrations.some(
          (other) => other !== current && other.workspace_ids.includes(id),
        )
      )
        return apiError(409, "integration_in_use");
    }
    if (
      body.secret !== undefined &&
      state.odooAdminUser &&
      body.accept_admin_user_risk !== true
    )
      return {
        status: 422,
        headers: {},
        body: JSON.stringify({
          error: {
            code: "integration_verification_failed",
            message: "administrator_user",
          },
          correlation_id: "corr-fixture",
        }),
      };
    if (body.secret !== undefined && state.odooFailure)
      return {
        status: 422,
        headers: {},
        body: JSON.stringify({
          error: {
            code: "integration_verification_failed",
            message: state.odooFailure,
          },
          correlation_id: "corr-fixture",
        }),
      };
    return undefined;
  }

  function integrationRoute(route: string, body: Json): HostResponse {
    if (route === "integrations/list")
      return json({
        integrations: state.integrations.filter((account) =>
          inScope("integration_account_ids", account.integration_id),
        ),
        catalog: state.catalog,
      });
    const integration = find(
      state.integrations,
      "integration_id",
      body.integration_id,
    );
    if (!integration) return apiError(404, "not_found");
    if (route === "integrations/delete") {
      state.integrations.splice(state.integrations.indexOf(integration), 1);
      return json({});
    }
    if (route === "integrations/verify") {
      integration.last_verification = verification();
      integration.status = state.odooFailure ? "failed" : "active";
      bump(integration);
      return json({ integration });
    }
    if (conflict(integration, body)) return apiError(409, "revision_conflict");
    const refused = integrationProblem(body, integration);
    if (refused) return refused;
    if (body.name !== undefined) integration.name = body.name;
    if (body.enabled !== undefined) integration.enabled = body.enabled;
    if (body.settings) integration.settings = settingsOf(body.settings);
    if (body.areas) integration.areas = areasOf(body.areas);
    if (body.workspace_ids) integration.workspace_ids = body.workspace_ids;
    if ("secret_expires_at" in body)
      integration.secret_expires_at = body.secret_expires_at;
    if (body.secret) {
      integration.secret_updated_at = at();
      integration.status = "active";
      integration.last_verification = verification();
      Object.assign(integration, acceptance(body));
    }
    bump(integration);
    return json({ integration });
  }

  /** A live base of the community already has the name. */
  const takenKnowledge = (communityId: string, name: string, except?: Json) =>
    taken(
      state.knowledge.filter(
        (base) => base.community_id === communityId && !base.deleted_at,
      ),
      name,
      except,
    );

  function knowledgeRoute(route: string, body: Json): HostResponse {
    if (route === "knowledge/list") {
      const scope = state.communityAdmin;
      if (scope && !body.community_id) return apiError(400, "invalid_request");
      if (scope && !scope.has(body.community_id)) return refusal();
      return json({
        knowledge: state.knowledge.filter(
          (base) =>
            (!body.community_id || base.community_id === body.community_id) &&
            (body.include_deleted || !base.deleted_at),
        ),
        available: scope
          ? []
          : state.available.map((id) => ({ knowledge_base_id: id })),
      });
    }
    const base = find(state.knowledge, "knowledge_id", body.knowledge_id);
    if (!base || base.deleted_at) return apiError(404, "not_found");
    if (route === "knowledge/delete") {
      base.deleted_at = at();
      state.available.push(base.knowledge_base_id);
      return json({});
    }
    if (conflict(base, body)) return apiError(409, "revision_conflict");
    if (
      body.workspace_ids !== undefined ||
      body.community_ids !== undefined ||
      (body.community_id !== undefined &&
        !base.paused &&
        body.community_id !== base.community_id)
    )
      return apiError(400, "invalid_request");
    const community = body.community_id ?? base.community_id;
    if (body.community_id !== undefined && !state.communities.has(community))
      return apiError(404, "not_found");
    if (
      (body.name !== undefined || body.community_id !== undefined) &&
      takenKnowledge(community, body.name ?? base.name, base)
    )
      return apiError(409, "name_taken");
    for (const key of ["name", "description"])
      if (body[key] !== undefined) base[key] = body[key];
    if (body.community_id !== undefined) {
      base.community_id = body.community_id;
      base.paused = false;
    }
    bump(base);
    return json({ knowledge: base });
  }

  function connectionRoute(route: string, body: Json): HostResponse {
    const connection = find(
      state.connections,
      "connection_id",
      body.connection_id,
    );
    if (!connection) return apiError(404, "not_found");
    if (route === "connections/get") return json({ connection });
    if (route === "connections/verify") {
      connection.last_verification = { ...state.verification, at: at() };
      connection.status =
        state.verification.result === "succeeded" ? "active" : "failed";
      return json({ connection });
    }
    if (route === "connections/delete") {
      if (
        state.workspaces.some(
          (w) => w.connection_id === connection.connection_id,
        )
      )
        return apiError(409, "connection_in_use");
      state.connections.splice(state.connections.indexOf(connection), 1);
      return json({ deleted: true });
    }
    if (conflict(connection, body)) return apiError(409, "revision_conflict");
    if (
      body.name !== undefined &&
      taken(state.connections, body.name, connection)
    )
      return apiError(409, "name_taken");
    if (body.name !== undefined) connection.name = body.name;
    if (body.settings)
      connection.settings = {
        ...connection.settings,
        ...body.settings,
      };
    if (body.models) connection.models = models(body.models, body.org_id);
    if (body.settings || body.secret || body.models)
      connection.status = "pending_verification";
    secretState(connection, body.secret);
    bump(connection);
    return json({ connection });
  }

  /** The agent requests the caller administers, as the runtime answers them. */
  function agentDraftRoute(route: string, body: Json): HostResponse {
    const scope = state.communityAdmin;
    const mine = (draft: Json) => !scope || scope.has(draft.community_id);
    if (route === "agent-drafts/list") {
      if (body.community_id && scope && !scope.has(body.community_id))
        return apiError(403, "authorization_denied");
      const drafts = state.agentDrafts.filter(
        (draft) =>
          mine(draft) &&
          (!body.community_id || draft.community_id === body.community_id) &&
          (body.history || draft.status === "pending_admin_approval"),
      );
      return json({ drafts: body.history ? [...drafts].reverse() : drafts });
    }
    const draft = state.agentDrafts.find(
      (item) => item.draft_id === body.draft_id && mine(item),
    );
    if (!draft) return apiError(404, "not_found");
    if (draft.status !== "pending_admin_approval")
      return apiError(409, "draft_resolved");
    const at = "2026-12-26T10:00:00Z";
    if (route === "agent-drafts/approve") {
      Object.assign(draft, {
        status: "approved",
        resolved_at: at,
        resolved_agent_id: "0193f0a0-0000-4000-8000-0000000000e1",
        audit: { ...draft.audit, approved_by_subject: "admin" },
      });
      return json({
        draft,
        agent: {
          agent_id: "0193f0a0-0000-4000-8000-0000000000e1",
          agent_name: draft.form?.agent_name,
          agent_pubkey: "e1".repeat(32),
          status: "unattested",
        },
      });
    }
    if (route === "agent-drafts/reject") {
      Object.assign(draft, {
        status: "rejected",
        resolved_at: at,
        audit: { ...draft.audit, rejected_by_subject: "admin" },
      });
      return json({ draft });
    }
    return apiError(404, "not_found");
  }

  return {
    state,
    /** Plays the host: the URL is the Builderlab API root plus the route. */
    async request(input: HostRequest): Promise<HostResponse> {
      const route = input.url.split("/v1/colmenis/admin/")[1] ?? "";
      const body = input.body ? (JSON.parse(input.body) as Json) : {};
      state.calls.push({ route, body });
      const response = handle(route, body);
      if (state.lostReplies.delete(route)) throw new Error("connection lost");
      return response;
    },
    ids: { AGENT_OPS, WS_RESEARCH, WS_OPS, CONN_AIGENTIS, CONN_BEDROCK },
    bedrock: () => wireBedrockConnection(),
  };
}
