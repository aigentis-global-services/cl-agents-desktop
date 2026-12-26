import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Host, HostResponse } from "../../../features/host/service";
import { createTestSession } from "../test-helpers";
import { createOrganizationsClient } from "./client";

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example");
});
afterEach(() => {
  vi.unstubAllEnvs();
});
const route = (path: string) =>
  `https://builderlab.example/api/goose/v1/colmenis/${path}`;
const response = (body: unknown, status = 200): HostResponse => ({
  status,
  headers: {},
  body: JSON.stringify(body),
});
async function fixture(reply: HostResponse) {
  const host: Host = {
    runCommand: vi.fn(),
    request: vi.fn(async () => reply),
  };
  const session = createTestSession(
    async () => ({
      revision: "secret",
      account: {
        subject: "user",
        email: "a@example.com",
        canUseRemoteAgents: false,
        canUseBuilderlabDecisions: false,
        canUseHostedTranscription: false,
        canAdministerOrganization: false,
      },
    }),
    undefined,
    { request: (input) => host.request(input) },
  );
  await session.signIn();
  return {
    host,
    client: createOrganizationsClient(session),
    signal: new AbortController().signal,
  };
}

it("lists the organizations with the caller's role and skips rows it cannot name", async () => {
  const h = await fixture(
    response({
      organizations: [
        {
          id: "o1",
          slug: "acme",
          name: "Acme",
          status: "active",
          role: "owner",
        },
        { slug: "no-id" },
        { id: "o2", slug: "globex", role: "surprise" },
      ],
    }),
  );
  expect(await h.client.organizations(h.signal)).toEqual([
    { id: "o1", slug: "acme", name: "Acme", status: "active", role: "owner" },
    {
      id: "o2",
      slug: "globex",
      name: "globex",
      status: "unknown",
      role: "unknown",
    },
  ]);
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("organizations/list"),
      method: "POST",
      body: "{}",
    }),
  );
});

it("reads the joined communities, guest rows and archived ones included", async () => {
  const h = await fixture(
    response({
      communities: [
        {
          id: "c1",
          organization_id: "o1",
          slug: "general",
          name: "General",
          host: "acme-general.relay.example",
          normalized_host: "acme-general.relay.example",
          role: "guest",
          archived_at: null,
        },
        {
          id: "c2",
          name: "legacy",
          normalized_host: "legacy.relay.example",
          archived_at: "2026-12-01T00:00:00Z",
        },
      ],
      truncated: true,
    }),
  );
  expect(await h.client.joined(h.signal)).toEqual({
    communities: [
      {
        id: "c1",
        organizationId: "o1",
        slug: "general",
        name: "General",
        host: "acme-general.relay.example",
        role: "guest",
        archived: false,
      },
      {
        id: "c2",
        slug: "legacy",
        name: "legacy",
        host: "legacy.relay.example",
        role: "unknown",
        archived: true,
      },
    ],
    truncated: true,
  });
});

it("answers undefined where the server has no such route and rejects other failures", async () => {
  expect(
    await (await fixture(response({}, 404))).client.organizations(
      new AbortController().signal,
    ),
  ).toBeUndefined();
  const failing = await fixture(response({}, 503));
  await expect(failing.client.joined(failing.signal)).rejects.toThrow(
    "HTTP 503",
  );
});

it("lists one organization's communities with the caller's role in each", async () => {
  const h = await fixture(
    response({
      communities: [
        {
          id: "c1",
          organization_id: "o1",
          slug: "general",
          name: "General",
          host: "acme-general.relay.example",
          role: "admin",
          archived_at: null,
        },
        {
          id: "c2",
          organization_id: "o1",
          slug: "design",
          name: "Design",
          host: "acme-design.relay.example",
          role: null,
          archived_at: null,
        },
      ],
    }),
  );
  const found = await h.client.organizationCommunities("o1", h.signal);
  expect(found?.map((c) => [c.id, c.role])).toEqual([
    ["c1", "admin"],
    ["c2", "unknown"],
  ]);
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("communities/list"),
      body: JSON.stringify({ organization_id: "o1" }),
    }),
  );
});

it("answers undefined where communities/list is not served", async () => {
  const h = await fixture(response({}, 404));
  expect(
    await h.client.organizationCommunities("o1", h.signal),
  ).toBeUndefined();
});

const MEMBER = "5f0e0000-0000-4000-8000-000000000001";
const LUIS = {
  user_id: MEMBER,
  email: "luis@acme.example",
  name: "Luis",
  role: "member",
};
const luis = {
  userId: MEMBER,
  email: "luis@acme.example",
  name: "Luis",
  role: "member",
};
const creation = {
  settings: {
    community_id: "c1",
    agent_creation: "selected",
    agent_creators: [LUIS, { email: "no-id@acme.example" }],
  },
};

it("reads who may create agents in a community", async () => {
  const h = await fixture(response(creation));
  expect(await h.client.agentCreation("c1", h.signal)).toEqual({
    communityId: "c1",
    mode: "selected",
    creators: [luis],
    channelCreation: "draft",
  });
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("communities/agent-creation/get"),
      body: JSON.stringify({ community_id: "c1" }),
    }),
  );
});

it("reads how agents create channels, draft for an older server", async () => {
  const withIt = await fixture(
    response({
      settings: { ...creation.settings, agent_channel_creation: "direct" },
    }),
  );
  expect(
    (await withIt.client.agentCreation("c1", withIt.signal)).channelCreation,
  ).toBe("direct");
  const unknown = await fixture(
    response({
      settings: { ...creation.settings, agent_channel_creation: "other" },
    }),
  );
  expect(
    (await unknown.client.agentCreation("c1", unknown.signal)).channelCreation,
  ).toBe("draft");
});

it("sends the channel creation mode alone when only it changed", async () => {
  const h = await fixture(response(creation));
  await h.client.updateAgentCreation(
    "c1",
    { channelCreation: "direct" },
    h.signal,
  );
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("communities/agent-creation/update"),
      body: JSON.stringify({
        community_id: "c1",
        agent_channel_creation: "direct",
      }),
    }),
  );
});

it("sends only the changed agent creation fields", async () => {
  const h = await fixture(response(creation));
  await h.client.updateAgentCreation(
    "c1",
    { mode: "selected", creators: [MEMBER] },
    h.signal,
  );
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("communities/agent-creation/update"),
      body: JSON.stringify({
        community_id: "c1",
        agent_creation: "selected",
        agent_creators: [MEMBER],
      }),
    }),
  );
});

it("raises the server's own message when agent creation is refused", async () => {
  const message = `${MEMBER} is not a member`;
  const h = await fixture(
    response({ error: { code: "not_community_member", message } }, 409),
  );
  await expect(
    h.client.updateAgentCreation("c1", { creators: [MEMBER] }, h.signal),
  ).rejects.toMatchObject({
    status: 409,
    code: "not_community_member",
    message,
  });
});

it("pages through the members of a community", async () => {
  const h = await fixture(
    response({
      members: [LUIS, { email: "no-id@acme.example" }],
      next_cursor: "50",
    }),
  );
  expect(
    await h.client.communityMembers(
      "c1",
      { query: "lu", limit: 50, cursor: "0" },
      h.signal,
    ),
  ).toEqual({ members: [luis], nextCursor: "50" });
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: route("communities/members/list"),
      body: JSON.stringify({
        community_id: "c1",
        role: "member",
        query: "lu",
        limit: 50,
        cursor: "0",
      }),
    }),
  );
});
