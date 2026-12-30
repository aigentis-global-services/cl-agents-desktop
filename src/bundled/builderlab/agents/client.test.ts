import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Host, HostResponse } from "../../../features/host/service";
import { deferred, createTestSession } from "../test-helpers";
import { createAgentClient } from "./client";

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example");
  const storage = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
const row = {
  agent_id: "agent-1",
  agent_name: "Helper",
  agent_pubkey: "ab".repeat(32),
  status: "AGENT_STATUS_ACTIVE",
};
const response = (value: unknown, status = 200): HostResponse => ({
  status,
  headers: {},
  body: JSON.stringify(value),
});
const viewer = "cd".repeat(32);
const bound = (pubkey_hex = viewer) => response({ identity: { pubkey_hex } });
async function fixture(subject = "user", canUseRemoteAgents = true) {
  const session = createTestSession(
    async () => ({
      revision: "secret",
      account: {
        subject,
        email: "a@example.com",
        canUseRemoteAgents,
        canUseBuilderlabDecisions: false,
        canUseHostedTranscription: false,
        canAdministerOrganization: false,
      },
    }),
    undefined,
    { request: (input) => host.request(input) },
  );
  await session.signIn();
  const host: Host = {
    runCommand: vi.fn(),
    request: vi.fn(async () =>
      response({ status: "LIST_AGENTS_STATUS_SUCCESS", agents: [row] }),
    ),
  };
  const owner = {
    key: vi.fn(async (): Promise<string | null> => viewer),
    signBinding: vi.fn(async () => ({ id: "signed-binding" })),
  };
  return {
    session,
    host,
    owner,
    client: createAgentClient(session, owner),
    retain: vi.fn(),
    signal: new AbortController().signal,
  };
}
it("refuses remote reads and creation before sending requests or retaining replay state", async () => {
  const h = await fixture("user", false);
  await expect(h.client.list(h.signal)).rejects.toThrow(
    "unavailable for this account",
  );
  await expect(h.client.register("Helper", h.signal, h.retain)).rejects.toThrow(
    "unavailable for this account",
  );
  expect(h.host.request).not.toHaveBeenCalled();
  expect(h.retain).not.toHaveBeenCalled();
});
it("reads terminal task status only for the requested task IDs", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      outcomes: {
        done: "completed",
        failed: "failed",
        stopped: "cancelled",
        terminated: "terminated",
      },
    }),
  );
  expect(
    await h.client.turnStatus(
      "session",
      ["done", "failed", "stopped", "terminated"],
      h.signal,
    ),
  ).toEqual(
    new Map([
      ["done", "ended"],
      ["failed", "error"],
      ["stopped", "stopped"],
      ["terminated", "error"],
    ]),
  );
  for (const outcomes of [
    { other: "completed" },
    { done: "new-status" },
    { done: null },
    [],
  ]) {
    vi.mocked(h.host.request).mockResolvedValueOnce(response({ outcomes }));
    await expect(
      h.client.turnStatus("session", ["done"], h.signal),
    ).rejects.toThrow("invalid turn status");
  }
});
it("reads one page of an agent's stored sessions, or one conversation's, and a session's messages", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      sessions: [
        {
          session_id: "s-thread",
          channel_id: "alpha",
          thread_root_event_id: "r".repeat(64),
          updated_at: "1767225602000",
        },
        { session_id: "dm", channel_id: "beta" },
      ],
      next_cursor: "older",
    }),
  );
  expect(await h.client.sessions("agent-1", h.signal)).toEqual({
    cursor: "older",
    sessions: [
      {
        sessionId: "s-thread",
        channelId: "alpha",
        threadRootId: "r".repeat(64),
        updatedAt: 1_767_225_602_000,
      },
      { sessionId: "dm", channelId: "beta", updatedAt: 0 },
    ],
  });
  vi.mocked(h.host.request).mockResolvedValue(response({ sessions: [] }));
  expect(
    await h.client.sessions("agent-1", h.signal, {
      community: "wss://relay.example.org",
      channelId: "alpha",
      threadRootId: "r".repeat(64),
    }),
  ).toEqual({ cursor: undefined, sessions: [] });
  await h.client.sessions("agent-1", h.signal, {
    community: "wss://relay.example.org",
    channelId: "beta",
  });
  await h.client.sessions("agent-1", h.signal, undefined, "older");
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([input]) => [
      input.url.split("/").at(-1),
      JSON.parse(input.body ?? ""),
    ]);
  expect(bodies).toEqual([
    ["list-agent-sessions", { agent_id: "agent-1", limit: 50 }],
    [
      "list-agent-sessions",
      {
        agent_id: "agent-1",
        limit: 50,
        community: "relay.example.org",
        channel_id: "alpha",
        thread_root_event_id: "r".repeat(64),
      },
    ],
    [
      "list-agent-sessions",
      {
        agent_id: "agent-1",
        limit: 50,
        community: "relay.example.org",
        channel_id: "beta",
      },
    ],
    [
      "list-agent-sessions",
      { agent_id: "agent-1", limit: 50, cursor: "older" },
    ],
  ]);
  await expect(
    h.client.sessions("agent-1", h.signal, {
      community: "relay.example.org",
      channelId: "alpha",
    }),
  ).rejects.toThrow("The agent's community is not a URL: relay.example.org");
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ sessions: [{ session_id: "s" }] }),
  );
  await expect(h.client.sessions("agent-1", h.signal)).rejects.toThrow(
    "invalid session list",
  );
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ messages: [], turns: [] }),
  );
  expect(await h.client.sessionMessages("s", h.signal)).toEqual({
    messages: [],
    turns: [],
  });
  expect(
    JSON.parse(vi.mocked(h.host.request).mock.calls.at(-1)?.[0].body ?? ""),
  ).toEqual({ session_id: "s" });
});
it("lists the authenticated account through the configured native host", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agents: [{ ...row, agent_instructions: "Review carefully." }],
    }),
  );
  expect(await h.client.list(h.signal)).toEqual([
    {
      id: row.agent_id,
      name: row.agent_name,
      pubkey: row.agent_pubkey,
      status: "Active",
      instructions: "Review carefully.",
    },
  ]);
  expect(h.host.request).toHaveBeenCalledWith({
    url: "https://builderlab.example/api/goose/v3/beekeeper/list-agents",
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ include_instructions: true }),
  });
});
it.each([{}, { agents: [] }])(
  "accepts an empty protobuf list %j",
  async (value) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValue(
      response({ status: 1, ...value }),
    );
    expect(await h.client.list(h.signal)).toEqual([]);
  },
);
it("normalizes optional creation dates from JSON without inventing dates", async () => {
  const h = await fixture();
  const millis = Date.UTC(2026, 6, 15, 12);
  const values = [
    millis,
    millis / 1000,
    String(millis),
    String(millis / 1000),
    "2026-07-15T12:00:00Z",
    null,
    "",
    "bad date",
    undefined,
    true,
    1e20,
  ];
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agents: values.map((created_at) => ({ ...row, created_at })),
    }),
  );
  expect(
    (await h.client.list(h.signal)).map(({ createdAt }) => createdAt),
  ).toEqual([
    millis,
    millis,
    millis,
    millis,
    millis,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
  ]);
});
it.each([
  ["AGENT_STATUS_UNATTESTED", "Unattested"],
  [1, "Unattested"],
  ["AGENT_STATUS_REVOKED", "Revoked"],
  [3, "Revoked"],
  ["FUTURE_STATUS", "Unknown"],
  [undefined, "Unknown"],
])(
  "handles agent status %j without treating unknown as active",
  async (status, expected) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValue(
      response({ status: 1, agents: [{ ...row, status }] }),
    );
    expect((await h.client.list(h.signal))[0]?.status).toBe(expected);
  },
);
const channelA = "0b8a7f4e-5c1d-4e2a-9f3b-6d7c8e9a0b1c";
it.each([
  null,
  { status: 2 },
  { status: 1, agents: {} },
  { status: 1, agents: [null] },
  { status: 1, agents: [{ ...row, agent_pubkey: "bad" }] },
  { status: 1, agents: [{ ...row, agent_instructions: 42 }] },
  { status: 1, agents: [{ ...row, allowed_pubkeys: ["npub1"] }] },
  { status: 1, agents: [{ ...row, allowed_channels: "x" }] },
  { status: 1, agents: [{ ...row, allowed_channels: [7] }] },
  { status: 1, agents: [{ ...row, allowed_channels: ["general"] }] },
  {
    status: 1,
    agents: [{ ...row, allowed_channels: [channelA.toUpperCase()] }],
  },
  {
    status: 1,
    agents: [
      {
        ...row,
        allowed_channels: Array.from(
          { length: 51 },
          (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        ),
      },
    ],
  },
])("rejects invalid responses %j", async (value) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(response(value));
  await expect(h.client.list(h.signal)).rejects.toThrow(
    /invalid|did not return/,
  );
});
it.each([401, 403, 500])(
  "reports HTTP %s without disclosing the provider body",
  async (status) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValue(
      response({ error: "private-secret" }, status),
    );
    vi.useFakeTimers();
    let error: unknown;
    try {
      const pending = h.client.list(h.signal).catch((error: Error) => error);
      await vi.advanceTimersByTimeAsync(7000);
      error = await pending;
    } finally {
      vi.useRealTimers();
    }
    expect(error).toBeInstanceOf(Error);
    expect(String(error)).not.toContain("private-secret");
    // A 401 refuses only this call: the native session decides when it ends.
    expect(h.session.snapshot().status).toBe("signed-in");
  },
);
it.each([
  [400, "invalid_proof", "couldn't verify your authorization"],
  [404, "not_found", "no longer exists"],
  [409, "owner_refused", "refused to give this agent access"],
  [409, "model_not_offered", "does not offer"],
  [409, "name_conflict", "already has this name"],
  [409, "invalid_state", "current state"],
  [409, "a_code_from_the_future", "HTTP 409"],
])(
  "explains a %s %s refusal without the server's text",
  async (status, code, text) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({ error: { code, message: "private-secret" } }, status),
    );
    const error = await h.client
      .updateProfile(
        { pubkey: row.agent_pubkey, community: "wss://a", name: "Helper" },
        h.signal,
      )
      .catch((error: Error) => error);
    expect(error).toMatchObject({
      status,
      code,
      message: expect.stringContaining(text),
    });
    expect(String(error)).not.toContain("private-secret");
  },
);
it("says a suspended agent is for an administrator to delete", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({ status: 2 }));
  await expect(h.client.delete({ id: "agent-1" }, h.signal)).rejects.toThrow(
    "administrator",
  );
});
it.each(["sign-out", "new-login", "cancel", "dispose"])(
  "discards a held result after %s",
  async (action) => {
    const h = await fixture();
    const held = deferred<HostResponse>();
    const started = deferred<void>();
    vi.mocked(h.host.request).mockImplementation(() => {
      started.resolve();
      return held.promise;
    });
    const controller = new AbortController();
    const pending = h.client.list(controller.signal);
    const rejected = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await started.promise;
    try {
      if (action === "cancel") controller.abort();
      else if (action === "dispose") h.session.dispose();
      else {
        h.session.signOut();
        if (action === "new-login") await h.session.signIn();
      }
    } finally {
      held.resolve(
        response(
          { status: 1, agents: [row] },
          action === "new-login" ? 401 : 200,
        ),
      );
    }
    await rejected;
    if (action === "new-login")
      expect(h.session.snapshot().status).toBe("signed-in");
  },
);
it("does not dispatch signed-out or canceled requests", async () => {
  const h = await fixture();
  const controller = new AbortController();
  controller.abort();
  await expect(h.client.list(controller.signal)).rejects.toMatchObject({
    name: "AbortError",
  });
  h.session.signOut();
  await expect(h.client.list(h.signal)).rejects.toThrow("Sign in");
  expect(h.host.request).not.toHaveBeenCalled();
});

const proof = ["auth", "cd".repeat(32), "", "ef".repeat(64)] as const;
const remoteAgent = {
  id: row.agent_id,
  name: row.agent_name,
  pubkey: row.agent_pubkey,
  status: "Active",
} as const;
it("loads the standalone catalog with model-specific effort identifiers", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      models: [
        {
          id: "model-one",
          display_name: "Friendly Model",
          supported_reasoning_efforts: ["none", "max"],
        },
        {
          id: "model-two",
          display_name: "Fast Model",
          supported_reasoning_efforts: ["low"],
          fast: true,
        },
      ],
    }),
  );
  expect(await h.client.modelCatalog(h.signal)).toEqual({
    models: [
      {
        id: "model-one",
        displayName: "Friendly Model",
        supportedReasoningEfforts: ["none", "max"],
        fast: false,
      },
      {
        id: "model-two",
        displayName: "Fast Model",
        supportedReasoningEfforts: ["low"],
        fast: true,
      },
    ],
  });
  expect(vi.mocked(h.host.request).mock.calls[0]?.[0].url).toBe(
    "https://builderlab.example/api/goose/v3/beekeeper/get-model-catalog",
  );
});
it.each([
  [{ model_id: "model-one", reasoning_effort: "max" }, true],
  [{ model_id: "model-one", reasoning_effort: "high" }, false],
  [{ model_id: "missing", reasoning_effort: "max" }, false],
  [{ model_id: "model-one" }, false],
  ["model-one", false],
  [null, false],
])(
  "keeps only a recommendation the catalog offers: %j",
  async (recommended_selection, kept) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({
        models: [
          {
            id: "model-one",
            display_name: "Friendly Model",
            supported_reasoning_efforts: ["none", "max"],
          },
        ],
        recommended_selection,
      }),
    );
    expect((await h.client.modelCatalog(h.signal)).recommended).toEqual(
      kept ? { modelId: "model-one", reasoningEffort: "max" } : undefined,
    );
  },
);
it.each([
  null,
  [null],
  [{ id: "model" }],
  [{ id: "model", display_name: "Model", supported_reasoning_efforts: [""] }],
])("rejects malformed catalog choices: %j", async (models) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({ models }));
  if (models === null)
    expect(await h.client.modelCatalog(h.signal)).toEqual({ models: [] });
  else
    await expect(h.client.modelCatalog(h.signal)).rejects.toThrow(
      "invalid model catalog",
    );
});
it.each([
  [1, "valid"],
  ["MODEL_SELECTION_STATUS_SETUP_REQUIRED", "setup-required"],
  [3, "model-unavailable"],
  ["MODEL_SELECTION_STATUS_EFFORT_UNSUPPORTED", "effort-unsupported"],
  [99, "unknown"],
])("reads the saved pair and server validity %s", async (status, expected) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agents: [
        {
          ...row,
          model_id: "one",
          reasoning_effort: "max",
          model_selection_status: status,
        },
      ],
    }),
  );
  expect((await h.client.list(h.signal))[0]).toMatchObject({
    modelId: "one",
    reasoningEffort: "max",
    modelSelectionStatus: expected,
  });
});
it("does not treat empty model fields as reset requests", async () => {
  const h = await fixture();
  await expect(
    h.client.updateModel(remoteAgent, "", "high", h.signal),
  ).rejects.toThrow("Choose a model");
  await expect(
    h.client.updateModel(remoteAgent, "one", "", h.signal),
  ).rejects.toThrow("Choose a model");
  expect(h.host.request).not.toHaveBeenCalled();
});
it("replaces instructions verbatim through the authenticated host", async () => {
  const h = await fixture();
  const instructions = "  Review carefully.\nPreserve formatting.\n";
  vi.mocked(h.host.request).mockResolvedValue(response({}));
  await h.client.updateInstructions(remoteAgent, instructions, h.signal);
  expect(h.host.request).toHaveBeenCalledWith({
    url: "https://builderlab.example/api/goose/v3/beekeeper/update-agent",
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      agent_pubkey: row.agent_pubkey,
      agent_instructions: instructions,
    }),
  });
});
it.each([
  { instructions: "", purpose: "empty clearing", accepted: true },
  {
    instructions: "x".repeat(20_000),
    purpose: "maximum length",
    accepted: true,
  },
  { instructions: "   ", purpose: "blank", accepted: false },
  { instructions: "x".repeat(20_001), purpose: "oversized", accepted: false },
])(
  "validates $purpose instructions before dispatch",
  async ({ instructions, accepted }) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValue(response({}));
    if (accepted) {
      await h.client.updateInstructions(remoteAgent, instructions, h.signal);
      expect(h.host.request).toHaveBeenCalledOnce();
      expect(
        JSON.parse(vi.mocked(h.host.request).mock.calls[0]?.[0].body ?? "{}")
          .agent_instructions,
      ).toBe(instructions);
    } else {
      await expect(
        h.client.updateInstructions(remoteAgent, instructions, h.signal),
      ).rejects.toThrow("Instructions must");
      expect(h.host.request).not.toHaveBeenCalled();
    }
  },
);
it("does not edit inactive agents or invalid identities", async () => {
  const h = await fixture();
  for (const agent of [
    { ...remoteAgent, status: "Unattested" as const },
    { ...remoteAgent, pubkey: "bad" },
  ])
    await expect(
      h.client.updateInstructions(agent, "Review carefully.", h.signal),
    ).rejects.toThrow("Only Active agents");
  expect(h.host.request).not.toHaveBeenCalled();
});
it("deletes through the configured authenticated host", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(
    response({ status: "DELETE_AGENT_STATUS_DELETED" }),
  );
  await h.client.delete(remoteAgent, h.signal);
  expect(h.host.request).toHaveBeenCalledWith({
    url: "https://builderlab.example/api/goose/v3/beekeeper/delete-agent",
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ agent_id: row.agent_id }),
  });
});
it.each([
  [3, undefined],
  ["DELETE_AGENT_STATUS_DISABLED", "suspended"],
  [0, "not confirmed"],
])("handles deletion status %s", async (status, error) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(response({ status }));
  const deleting = h.client.delete(remoteAgent, h.signal);
  if (error) await expect(deleting).rejects.toThrow(error);
  else await expect(deleting).resolves.toBeUndefined();
});
const turn = {
  community: "wss://agent.example:4443",
  channelId: "channel-1",
  threadRootId: "root-1",
};
it("asks Builderlab to cancel the agent's turn in one conversation by its community host", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(response({ status: 1 }));
  await h.client.cancelTurn(remoteAgent, turn, h.signal);
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "https://builderlab.example/api/goose/v3/beekeeper/cancel-agent-turn",
      method: "POST",
      body: JSON.stringify({
        agent_id: row.agent_id,
        community: "agent.example:4443",
        channel_id: "channel-1",
        thread_root_event_id: "root-1",
      }),
    }),
  );
});
it.each([
  [1, true],
  ["CANCEL_AGENT_TURN_STATUS_CANCELLING", true],
  [2, false],
  ["CANCEL_AGENT_TURN_STATUS_NOTHING_RUNNING", false],
  [3, false],
  ["CANCEL_AGENT_TURN_STATUS_NOT_FOUND", false],
])(
  "reports whether a turn was running for cancel status %s",
  async (status, running) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValue(response({ status }));
    expect(await h.client.cancelTurn(remoteAgent, turn, h.signal)).toBe(
      running,
    );
  },
);
it.each([
  [{ status: 4, message: "Provider is busy." }, "Provider is busy."],
  [{ status: "CANCEL_AGENT_TURN_STATUS_FAILED" }, "did not stop the agent"],
  [{ status: 0, message: "" }, "did not stop the agent"],
  [{}, "did not stop the agent"],
])("fails to cancel a turn for response %j", async (result, error) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(response(result));
  await expect(
    h.client.cancelTurn(remoteAgent, turn, h.signal),
  ).rejects.toThrow(error);
});
it("registers with a saved UUID and submits the supplied owner proof", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(
      response({
        status: "REGISTER_AGENT_STATUS_UNATTESTED",
        agent_id: row.agent_id,
        agent_pubkey: row.agent_pubkey,
      }),
    )
    .mockResolvedValueOnce(bound())
    .mockResolvedValueOnce(response({ status: "ATTEST_AGENT_STATUS_ACTIVE" }));
  const agent = await h.client.register(" Helper ", h.signal, h.retain);
  expect(agent).toMatchObject({ name: "Helper", status: "Unattested" });
  const input = vi.mocked(h.host.request).mock.calls[0]?.[0];
  expect(input).toMatchObject({
    url: "https://builderlab.example/api/goose/v3/beekeeper/register-agent",
    method: "POST",
  });
  expect(JSON.parse(input?.body ?? "{}")).toEqual({
    agent_name: "Helper",
    idempotency_key: expect.stringMatching(/^[0-9a-f-]{36}$/),
  });
  await h.client.activate(agent.pubkey, proof, undefined, h.signal);
  expect(h.host.request).toHaveBeenLastCalledWith(
    expect.objectContaining({
      url: expect.stringContaining("/attest-agent"),
      body: JSON.stringify({
        agent_pubkey: row.agent_pubkey,
        owner_auth_tag_json: JSON.stringify(proof),
      }),
    }),
  );
});
it("registers in the chosen community and explains community refusals", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agent_id: row.agent_id,
      agent_pubkey: row.agent_pubkey,
    }),
  );
  await h.client.register(
    "Helper",
    h.signal,
    h.retain,
    undefined,
    "wss://agent.example",
  );
  expect(
    JSON.parse(vi.mocked(h.host.request).mock.calls[0]?.[0].body ?? "{}"),
  ).toEqual({
    agent_name: "Helper",
    idempotency_key: expect.any(String),
    community_url: "wss://agent.example",
  });
  const refusals: [number, string, string][] = [
    [404, "not_found", "not available to your account"],
    [403, "authorization_denied", "Guests cannot create agents"],
    [403, "organization_suspended", "organization is suspended"],
  ];
  for (const [status, code, message] of refusals) {
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({ error: { code, message: "x" } }, status),
    );
    await expect(
      h.client.register(
        "Other",
        h.signal,
        h.retain,
        undefined,
        "wss://agent.example",
      ),
    ).rejects.toMatchObject({
      status,
      message: expect.stringContaining(message),
    });
  }
});
const NO_PERMISSION = {
  code: "authorization_denied",
  reason: "agent_creation",
  message: "No tienes permiso para crear agentes en esta comunidad.",
};
const AT_LIMIT = {
  code: "limit_reached",
  reason: "max_agents_per_member",
  limit: 5,
  message: "Llegaste al límite de 5 agentes.",
};
it.each([
  [403, NO_PERMISSION],
  [409, AT_LIMIT],
])(
  "shows the server message of the %s creation refusal when registering",
  async (status, error) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({ error }, status),
    );
    await expect(
      h.client.register(
        "Helper",
        h.signal,
        h.retain,
        undefined,
        "wss://agent.example",
      ),
    ).rejects.toMatchObject({ status, message: error.message });
  },
);
it.each([
  [403, NO_PERMISSION],
  [409, AT_LIMIT],
])(
  "shows the server message of the %s creation refusal when approving a draft",
  async (status, error) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({ error }, status),
    );
    await expect(h.client.approveDraft("d1", h.signal)).rejects.toMatchObject({
      status,
      message: error.message,
    });
  },
);
it("keeps the generic text for a 403 without the creation reason", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ error: { code: "authorization_denied", message: "x" } }, 403),
  );
  await expect(h.client.approveDraft("d1", h.signal)).rejects.toThrow(
    "cannot manage remote agents",
  );
});
it("registers with a picture and replays it unchanged", async () => {
  const h = await fixture();
  const registered = response({
    status: 1,
    agent_id: row.agent_id,
    agent_pubkey: row.agent_pubkey,
  });
  vi.mocked(h.host.request)
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(registered);
  await expect(
    h.client.register("Helper", h.signal, h.retain, "https://a.example/1.png"),
  ).rejects.toThrow("Retry the same name");
  const agent = await h.client.register(
    "Helper",
    h.signal,
    h.retain,
    "https://a.example/2.png",
  );
  // The caller lists the picture Beekeeper actually registered.
  expect(agent.picture).toBe("https://a.example/1.png");
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([input]) => JSON.parse(input.body ?? "{}"));
  expect(bodies[0]).toEqual({
    agent_name: "Helper",
    agent_picture_url: "https://a.example/1.png",
    idempotency_key: expect.any(String),
  });
  // Beekeeper refuses a replay whose picture differs from the first request.
  expect(bodies[1]).toEqual(bodies[0]);
});
it.each([
  ["https://a.example/1.png", "https://a.example/1.png"],
  [undefined, ""],
])("updates the profile with picture %s", async (picture, sent) => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({}));
  await h.client.updateProfile(
    {
      pubkey: row.agent_pubkey,
      community: "wss://agent.example",
      name: " Helper ",
      ...(picture ? { picture } : {}),
    },
    h.signal,
  );
  expect(h.host.request).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      url: "https://builderlab.example/api/goose/v3/beekeeper/update-agent-profile",
      body: JSON.stringify({
        agent_pubkey: row.agent_pubkey,
        community_url: "wss://agent.example",
        agent_name: "Helper",
        agent_picture_url: sent,
      }),
    }),
  );
});
it("does not update the profile to an invalid name", async () => {
  const h = await fixture();
  await expect(
    h.client.updateProfile(
      { pubkey: row.agent_pubkey, community: "wss://a", name: "bad/name" },
      h.signal,
    ),
  ).rejects.toThrow("agent name");
  expect(h.host.request).not.toHaveBeenCalled();
});
it.each(["network", "server", "malformed", "cancel"])(
  "retains the registration UUID after an uncertain %s result",
  async (failure) => {
    const h = await fixture();
    const controller = new AbortController();
    vi.mocked(h.host.request).mockImplementationOnce(async () => {
      if (failure === "network") throw new Error("private transport details");
      if (failure === "cancel") controller.abort();
      return failure === "server" ? response({}, 503) : response({});
    });
    await expect(
      h.client.register("Helper", controller.signal, h.retain),
    ).rejects.toThrow();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({
        status: 1,
        agent_id: row.agent_id,
        agent_pubkey: row.agent_pubkey,
      }),
    );
    // A fresh consumer after navigation/restart reuses the persisted intent.
    await createAgentClient(h.session).register("Helper", h.signal, h.retain);
    const bodies = vi
      .mocked(h.host.request)
      .mock.calls.map(([input]) => JSON.parse(input.body ?? "{}"));
    expect(bodies[1].idempotency_key).toBe(bodies[0].idempotency_key);
  },
);
it("does not reuse a pending creation for another verified account with the same email", async () => {
  const first = await fixture("account-a");
  vi.mocked(first.host.request).mockRejectedValueOnce(new Error("offline"));
  await expect(
    first.client.register("Helper", first.signal, first.retain),
  ).rejects.toThrow("Retry the same name");
  first.session.signOut();
  const second = await fixture("account-b");
  vi.mocked(second.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agent_id: row.agent_id,
      agent_pubkey: row.agent_pubkey,
    }),
  );
  await second.client.register("Helper", second.signal, second.retain);
  const oldBody = JSON.parse(
    vi.mocked(first.host.request).mock.calls[0]?.[0].body ?? "{}",
  );
  const newBody = JSON.parse(
    vi.mocked(second.host.request).mock.calls[0]?.[0].body ?? "{}",
  );
  expect(newBody.idempotency_key).not.toBe(oldBody.idempotency_key);
});
it("keeps each sign-in server's pending creation apart for the same account", async () => {
  const first = await fixture("account-a");
  vi.mocked(first.host.request).mockRejectedValueOnce(new Error("offline"));
  await expect(
    first.client.register("Helper", first.signal, first.retain),
  ).rejects.toThrow("Retry the same name");
  const peer = { ...first.session, target: "https://peer.example/goose" };
  vi.mocked(first.host.request).mockResolvedValueOnce(
    response({
      status: 1,
      agent_id: row.agent_id,
      agent_pubkey: row.agent_pubkey,
    }),
  );
  await createAgentClient(peer, first.owner).register(
    "Helper",
    first.signal,
    first.retain,
  );
  const [oldBody, newBody] = vi
    .mocked(first.host.request)
    .mock.calls.map(([input]) => JSON.parse(input.body ?? "{}"));
  expect(newBody.idempotency_key).not.toBe(oldBody.idempotency_key);
});
it.each([2, 3, 4, 5, "REGISTER_AGENT_STATUS_TOO_MANY_AGENTS"])(
  "reports a terminal registration status %s and allows a fresh retry",
  async (status) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(response({ status }));
    await expect(
      h.client.register("Helper", h.signal, h.retain),
    ).rejects.toThrow(/can't be created|setup|limit|already have/);
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({
        status: 1,
        agent_id: row.agent_id,
        agent_pubkey: row.agent_pubkey,
      }),
    );
    await h.client.register("Helper", h.signal, h.retain);
    const bodies = vi
      .mocked(h.host.request)
      .mock.calls.map(([input]) => JSON.parse(input.body ?? "{}"));
    expect(bodies[1].idempotency_key).not.toBe(bodies[0].idempotency_key);
  },
);
it.each(["", "bad/name", "x".repeat(65)])(
  "does not register invalid name %s",
  async (name) => {
    const h = await fixture();
    await expect(h.client.register(name, h.signal, h.retain)).rejects.toThrow(
      "agent name",
    );
    expect(h.host.request).not.toHaveBeenCalled();
  },
);
it("blocks creation when the intent cannot be stored", async () => {
  const h = await fixture();
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw new Error("full");
    },
  });
  await expect(h.client.register("Helper", h.signal, h.retain)).rejects.toThrow(
    "Could not save",
  );
  expect(h.host.request).not.toHaveBeenCalled();
});
const challenge = {
  challenge_id: "550e8400-e29b-41d4-a716-446655440000",
  nonce: "n".repeat(43),
  verification_code: "123456",
  origin: "https://builderlab.example",
  expires_at: "2999-01-01T00:00:00Z",
};
it("links an unbound Colmenis key to the account before attesting", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(
      response({ error: { code: "missing_mapping", setup_needed: true } }, 404),
    )
    .mockResolvedValueOnce(response({ ...challenge, kind: 24243 }))
    .mockResolvedValueOnce(bound())
    .mockResolvedValueOnce(response({ status: "ATTEST_AGENT_STATUS_ACTIVE" }));
  await h.client.activate(row.agent_pubkey, proof, undefined, h.signal);
  const calls = vi.mocked(h.host.request).mock.calls.map(([input]) => input);
  expect(calls.map((input) => input.url)).toEqual([
    "https://builderlab.example/api/goose/v1/colmenis/nostr-identities/current",
    "https://builderlab.example/api/goose/v1/colmenis/nostr-identities/challenge",
    "https://builderlab.example/api/goose/v1/colmenis/nostr-identities/verify",
    "https://builderlab.example/api/goose/v3/beekeeper/attest-agent",
  ]);
  expect(calls[1]?.headers).toEqual({
    Accept: "application/json",
    "Content-Type": "application/json",
    Origin: "https://builderlab.example",
  });
  expect(JSON.parse(calls[1]?.body ?? "")).toEqual({
    origin: "https://builderlab.example",
  });
  expect(h.owner.signBinding).toHaveBeenCalledWith(challenge);
  expect(JSON.parse(calls[2]?.body ?? "")).toEqual({
    challenge_id: challenge.challenge_id,
    nonce: challenge.nonce,
    signed_payload: JSON.stringify({ id: "signed-binding" }),
  });
});
it("asks another sign-in server's binding challenge for its own origin", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(response({ identity: null }))
    .mockResolvedValueOnce(response({ error: { code: "stop" } }, 400));
  const peer = { ...h.session, target: "https://peer.example/goose" };
  await expect(
    createAgentClient(peer, h.owner).link(h.signal),
  ).rejects.toThrow();
  const calls = vi.mocked(h.host.request).mock.calls.map(([input]) => input);
  expect(calls[1]?.headers?.Origin).toBe("https://peer.example");
  expect(JSON.parse(calls[1]?.body ?? "")).toEqual({
    origin: "https://peer.example",
  });
});
it("never signs another site's challenge from a sign-in server", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(response({ identity: null }))
    .mockResolvedValueOnce(response({ ...challenge, kind: 24243 }));
  const peer = { ...h.session, target: "https://peer.example/goose" };
  await expect(createAgentClient(peer, h.owner).link(h.signal)).rejects.toThrow(
    "challenge for another site",
  );
  expect(h.owner.signBinding).not.toHaveBeenCalled();
  expect(h.host.request).toHaveBeenCalledTimes(2);
});
it("skips linking when this key is already bound", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(bound(viewer.toUpperCase()))
    .mockResolvedValueOnce(response({ status: 1 }));
  await h.client.activate(row.agent_pubkey, proof, undefined, h.signal);
  expect(h.host.request).toHaveBeenCalledTimes(2);
  expect(h.owner.signBinding).not.toHaveBeenCalled();
});
it.each([
  [
    "another key is bound to the account",
    [bound("ab".repeat(32))],
    "linked to a different Colmenis identity",
  ],
  [
    "the key is bound to another account",
    [
      response({ correlation_id: "c" }),
      response(challenge),
      response({ error: { code: "pubkey_already_bound" } }, 409),
    ],
    "linked to a different Builderlab account",
  ],
  [
    "the origin is refused",
    [
      response({ correlation_id: "c" }),
      response({ error: { code: "invalid_origin" } }, 403),
    ],
    "(invalid_origin)",
  ],
])("refuses to attest when %s", async (_, replies, message) => {
  const h = await fixture();
  for (const reply of replies)
    vi.mocked(h.host.request).mockResolvedValueOnce(reply);
  await expect(
    h.client.activate(row.agent_pubkey, proof, undefined, h.signal),
  ).rejects.toThrow(message);
  expect(
    vi
      .mocked(h.host.request)
      .mock.calls.some(([input]) => input.url.endsWith("/attest-agent")),
  ).toBe(false);
});
it("refuses to link without a local Colmenis identity", async () => {
  const h = await fixture();
  h.owner.key.mockResolvedValueOnce(null);
  await expect(h.client.link(h.signal)).rejects.toThrow(
    "Set up your Colmenis identity",
  );
  expect(h.host.request).not.toHaveBeenCalled();
});
it("refuses activation with a 401, keeping the session and claiming no expiry", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({}, 401));
  await expect(
    h.client.activate(row.agent_pubkey, proof, undefined, h.signal),
  ).rejects.toMatchObject({
    message: "Builderlab didn’t accept this request. Try again.",
    status: 401,
  });
  expect(h.session.snapshot().status).toBe("signed-in");
  expect(h.host.request).toHaveBeenCalledTimes(1);
});
it("attests without linking when there is no native identity", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(response({ status: 1 }));
  await createAgentClient(h.session, null).activate(
    row.agent_pubkey,
    proof,
    undefined,
    h.signal,
  );
  expect(h.host.request).toHaveBeenCalledTimes(1);
  expect(vi.mocked(h.host.request).mock.calls[0]?.[0].url).toMatch(
    /\/attest-agent$/,
  );
});
it("does not verify a binding signed under a replaced session", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(response({ correlation_id: "c" }))
    .mockResolvedValueOnce(response(challenge));
  h.owner.signBinding.mockImplementationOnce(async () => {
    h.session.signOut();
    return { id: "signed-binding" };
  });
  await expect(h.client.link(h.signal)).rejects.toThrow("session changed");
  expect(h.host.request).toHaveBeenCalledTimes(2);
});
it("names the attest status when setup is not confirmed", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(bound())
    .mockResolvedValueOnce(
      response({ status: "ATTEST_AGENT_STATUS_NO_OWNER_IDENTITY_BOUND" }),
    );
  await expect(
    h.client.activate(row.agent_pubkey, proof, undefined, h.signal),
  ).rejects.toThrow(
    "Agent setup was not confirmed (ATTEST_AGENT_STATUS_NO_OWNER_IDENTITY_BOUND).",
  );
});
it("shares one binding attempt between overlapping links", async () => {
  const h = await fixture();
  const current = deferred<HostResponse>();
  vi.mocked(h.host.request)
    .mockImplementationOnce(() => current.promise)
    .mockResolvedValueOnce(response({ status: 1 }));
  const signIn = h.client.link(h.signal);
  const activation = h.client.activate(
    row.agent_pubkey,
    proof,
    undefined,
    h.signal,
  );
  current.resolve(bound());
  await Promise.all([signIn, activation]);
  expect(
    vi
      .mocked(h.host.request)
      .mock.calls.map(([input]) => input.url.split("/").at(-1)),
  ).toEqual(["current", "attest-agent"]);
});

it("shares one binding attempt across clients of one sign-in", async () => {
  const h = await fixture();
  const current = deferred<HostResponse>();
  vi.mocked(h.host.request)
    .mockImplementationOnce(() => current.promise)
    .mockResolvedValueOnce(response({ status: 1 }));
  const signIn = createAgentClient(h.session, h.owner).link(h.signal);
  const activation = h.client.activate(
    row.agent_pubkey,
    proof,
    undefined,
    h.signal,
  );
  current.resolve(bound());
  await Promise.all([signIn, activation]);
  expect(
    vi
      .mocked(h.host.request)
      .mock.calls.map(([input]) => input.url.split("/").at(-1)),
  ).toEqual(["current", "attest-agent"]);
});

it.each(["network", "429"])(
  "quietly recovers read-only Builderlab discovery after %s",
  async (failure) => {
    const h = await fixture();
    vi.useFakeTimers();
    try {
      const request = vi.mocked(h.host.request);
      if (failure === "network")
        request.mockRejectedValueOnce(new Error("offline"));
      else request.mockResolvedValueOnce(response({}, Number(failure)));
      const pending = h.client.list(h.signal);
      await vi.advanceTimersByTimeAsync(499);
      expect(request).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(501);
      expect(await pending).toHaveLength(1);
      expect(request).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  },
);

it("does not replay a Builderlab mutation after a transport failure", async () => {
  const h = await fixture();
  vi.useFakeTimers();
  try {
    const request = vi
      .mocked(h.host.request)
      .mockRejectedValue(new Error("offline"));
    await expect(h.client.delete({ id: "agent-1" }, h.signal)).rejects.toThrow(
      "Could not reach Builderlab",
    );
    await vi.advanceTimersByTimeAsync(7000);
    expect(request).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

it("exhausts Builderlab reads once and cancels the same backoff on account change", async () => {
  const h = await fixture();
  vi.useFakeTimers();
  try {
    const request = vi
      .mocked(h.host.request)
      .mockResolvedValue(response({}, 503));
    const rejected = expect(h.client.list(h.signal)).rejects.toThrow(
      "HTTP 503",
    );
    await vi.advanceTimersByTimeAsync(7000);
    await rejected;
    expect(request).toHaveBeenCalledTimes(4);
    const pending = h.client.list(h.signal);
    const cancelled = expect(pending).rejects.toMatchObject({
      name: "AbortError",
    });
    await vi.advanceTimersByTimeAsync(0);
    h.session.signOut();
    await vi.advanceTimersByTimeAsync(1000);
    await cancelled;
    expect(request).toHaveBeenCalledTimes(5);
  } finally {
    vi.useRealTimers();
  }
});

it("reads the channels whose members may instruct an agent, if sent", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(
    response({
      status: 1,
      agents: [
        { ...row, allowed_channels: [channelA] },
        { ...row, agent_id: "two" },
      ],
    }),
  );
  const [shared, plain] = await h.client.list(h.signal);
  expect(shared?.allowedChannels).toEqual([channelA]);
  expect(plain).not.toHaveProperty("allowedChannels");
});
it("sends only the access lists it is given", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValue(response({}));
  await h.client.updateAccess(remoteAgent, { channels: [channelA] }, h.signal);
  await h.client.updateAccess(
    remoteAgent,
    { allowed: [row.agent_pubkey], channels: [] },
    h.signal,
  );
  const bodies = vi
    .mocked(h.host.request)
    .mock.calls.map(([call]) => JSON.parse(call.body ?? "{}"));
  expect(bodies).toEqual([
    { agent_pubkey: row.agent_pubkey, allowed_channels: [channelA] },
    {
      agent_pubkey: row.agent_pubkey,
      allowed_pubkeys: [row.agent_pubkey],
      allowed_channels: [],
    },
  ]);
});
it("refuses an access change with nothing to change or a bad channel", async () => {
  const h = await fixture();
  await expect(
    h.client.updateAccess(remoteAgent, {}, h.signal),
  ).rejects.toThrow();
  await expect(
    h.client.updateAccess(remoteAgent, { channels: ["general"] }, h.signal),
  ).rejects.toThrow(/channel/i);
  expect(h.host.request).not.toHaveBeenCalled();
});

const draftRow = {
  draft_id: "d1",
  action: "create",
  status: "pending",
  community_url: "wss://acme-sales.relay.example",
  requested_by_agent_name: "Jarvis",
  request_id: "r1",
  payload: { agent_name: "Helper", agent_instructions: "Help." },
  expires_at: "2026-12-31T10:00:00Z",
};
const sentTo = (h: Awaited<ReturnType<typeof fixture>>, path: string) =>
  vi
    .mocked(h.host.request)
    .mock.calls.filter(([input]) => input.url.endsWith(path));

it("lists the owner's pending agent drafts from the runtime", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ drafts: [draftRow] }),
  );
  const [draft] = await h.client.listDrafts(h.signal);
  expect(draft).toMatchObject({
    id: "d1",
    action: "create",
    requestedByName: "Jarvis",
    name: "Helper",
    instructions: "Help.",
    community: "wss://acme-sales.relay.example",
    expiresAt: Date.parse("2026-12-31T10:00:00Z"),
  });
  expect(
    JSON.parse(sentTo(h, "/list-agent-drafts")[0]?.[0].body ?? ""),
  ).toEqual({});
});

it("approves a draft and returns the unattested agent for attestation", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      draft: { ...draftRow, status: "approved" },
      agent: {
        agent_id: "agent-2",
        agent_name: "Helper",
        agent_pubkey: "ab".repeat(32),
        status: "unattested",
      },
    }),
  );
  const approved = await h.client.approveDraft("d1", h.signal);
  expect(approved.agent).toEqual({
    id: "agent-2",
    name: "Helper",
    pubkey: "ab".repeat(32),
    status: "unattested",
  });
  expect(
    JSON.parse(sentTo(h, "/approve-agent-draft")[0]?.[0].body ?? ""),
  ).toEqual({
    draft_id: "d1",
  });
});

it("lists the proposals sent to the administrators, with the agents they approved", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      drafts: [
        {
          ...draftRow,
          status: "approved",
          agent: {
            agent_id: "agent-2",
            agent_name: "Helper",
            agent_pubkey: "ab".repeat(32),
            status: "unattested",
          },
        },
        { ...draftRow, draft_id: "d2", status: "pending_admin_approval" },
        // A runtime without the list answers its pending ones: not these.
        { ...draftRow, draft_id: "d3" },
      ],
    }),
  );
  const listed = await h.client.listRequestedDrafts(h.signal);
  expect(listed.map(({ draft }) => [draft.id, draft.status])).toEqual([
    ["d1", "approved"],
    ["d2", "pending_admin_approval"],
  ]);
  expect(listed[0]?.agent).toMatchObject({
    id: "agent-2",
    status: "unattested",
  });
  expect(listed[1]?.agent).toBeUndefined();
  expect(
    JSON.parse(sentTo(h, "/list-agent-drafts")[0]?.[0].body ?? ""),
  ).toEqual({ requested: true });
});

it("reads an approval the administrators must answer", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response(
      {
        draft: { ...draftRow, status: "pending_admin_approval" },
        agent: null,
      },
      202,
    ),
  );
  const approved = await h.client.approveDraft("d1", h.signal);
  expect(approved.draft.status).toBe("pending_admin_approval");
  expect(approved.agent).toBeUndefined();
});

it("rejects a draft", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({ draft: { ...draftRow, status: "rejected" } }),
  );
  expect((await h.client.rejectDraft("d1", h.signal)).status).toBe("rejected");
});

it.each([
  [404, "not_found", "no longer exists"],
  [409, "draft_resolved", "already answered"],
  [409, "draft_expired", "expired"],
  [409, "limit_reached", "agent limit"],
  [409, "name_conflict", "already has this name"],
  [409, "model_not_offered", "does not offer"],
])(
  "explains a %s %s refusal of a draft in plain words",
  async (status, code, text) => {
    const h = await fixture();
    vi.mocked(h.host.request).mockResolvedValueOnce(
      response({ error: { code } }, status),
    );
    await expect(h.client.approveDraft("d1", h.signal)).rejects.toMatchObject({
      message: expect.stringContaining(text),
      status,
      code,
    });
  },
);

it("reads a draft's form, requester and channels, and falls back for old runtimes", async () => {
  const h = await fixture();
  const channel = "11111111-1111-4111-8111-111111111111";
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      drafts: [
        {
          ...draftRow,
          resolver: "requester",
          requested_by_pubkey: viewer,
          payload: { agent_name: "Helper", agent_instructions: "Help." },
          edited_payload: { agent_name: "Better", purpose: null },
          form: {
            agent_name: "Better",
            purpose: "Find sources",
            agent_instructions: "Help well.",
            model_id: "m1",
            reasoning_effort: "high",
            channel_ids: [channel],
          },
        },
        {
          ...draftRow,
          draft_id: "d2",
          payload: {
            agent_name: "Old",
            agent_instructions: "Old.",
            channel_id: channel,
          },
        },
      ],
    }),
  );
  const [edited, old] = await h.client.listDrafts(h.signal);
  expect(edited).toMatchObject({
    name: "Better",
    purpose: "Find sources",
    instructions: "Help well.",
    modelId: "m1",
    reasoningEffort: "high",
    channelIds: [channel],
    resolver: "requester",
    requestedByPubkey: viewer,
  });
  // Without `form` the proposal is the form, and the owner resolves it.
  expect(old).toMatchObject({
    name: "Old",
    channelIds: [channel],
    resolver: "owner",
    requestedByPubkey: undefined,
  });
});

it("saves a draft's edits, and sends them with the approval", async () => {
  const h = await fixture();
  vi.mocked(h.host.request)
    .mockResolvedValueOnce(response({ draft: draftRow }))
    .mockResolvedValueOnce(response({ draft: draftRow, agent: null }));
  const changes = {
    name: "Better",
    purpose: null,
    instructions: "Help well.",
    model: { modelId: "m1", reasoningEffort: "high" },
    channelIds: null,
  };
  await h.client.updateDraft("d1", changes, h.signal);
  await h.client.approveDraft("d1", h.signal, { model: null });
  expect(
    JSON.parse(sentTo(h, "/update-agent-draft")[0]?.[0].body ?? ""),
  ).toEqual({
    draft_id: "d1",
    changes: {
      agent_name: "Better",
      purpose: null,
      agent_instructions: "Help well.",
      model_id: "m1",
      reasoning_effort: "high",
      channel_ids: null,
    },
  });
  expect(
    JSON.parse(sentTo(h, "/approve-agent-draft")[0]?.[0].body ?? ""),
  ).toEqual({
    draft_id: "d1",
    changes: { model_id: null, reasoning_effort: null },
  });
});

it("explains a refusal to create agents in the community", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response(
      { error: { code: "authorization_denied", reason: "agent_creation" } },
      403,
    ),
  );
  await expect(h.client.approveDraft("d1", h.signal)).rejects.toMatchObject({
    message:
      "You can't create agents in this community; ask a community admin.",
    status: 403,
    code: "authorization_denied",
  });
});

it("asks for a community's catalog with a purpose and reads the recommendation", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      models: [
        {
          id: "m1",
          display_name: "Haiku",
          supported_reasoning_efforts: ["low", "medium"],
          purposes: ["chat", "bogus", 3],
          cost_tier: "low",
          description: " Fast and cheap. ",
          available: true,
        },
        {
          id: "m2",
          display_name: "Opus",
          supported_reasoning_efforts: ["high"],
          cost_tier: "extreme",
          available: false,
        },
      ],
      recommendation: {
        model_id: "m1",
        reasoning_effort: "medium",
        explanation: "Haiku: fast.",
      },
    }),
  );
  const catalog = await h.client.modelCatalog(h.signal, {
    community: "wss://acme-sales.relay.example",
    purpose: "chat",
    locale: "en",
  });
  const sent = sentTo(h, "/get-model-catalog")[0]?.[0];
  expect(JSON.parse(sent?.body ?? "")).toEqual({
    purpose: "chat",
    locale: "en",
  });
  expect(sent?.headers).toMatchObject({
    "x-colmenis-community": "acme-sales.relay.example",
  });
  expect(catalog.models[0]).toMatchObject({
    purposes: ["chat", "bogus"],
    costTier: "low",
    description: "Fast and cheap.",
    available: true,
  });
  expect(catalog.models[1]).toMatchObject({ available: false });
  expect(catalog.models[1]).not.toHaveProperty("costTier");
  expect(catalog.recommendation).toEqual({
    modelId: "m1",
    reasoningEffort: "medium",
    explanation: "Haiku: fast.",
  });
});

it("reads why a catalog recommends nothing, and still reads an old catalog", async () => {
  const h = await fixture();
  vi.mocked(h.host.request).mockResolvedValueOnce(
    response({
      models: [
        {
          id: "m1",
          display_name: "Haiku",
          supported_reasoning_efforts: ["low"],
          available: false,
        },
      ],
      recommendation: null,
      recommendation_unavailable: "budget_reached",
    }),
  );
  expect(await h.client.modelCatalog(h.signal)).toMatchObject({
    recommendationUnavailable: "budget_reached",
  });
  expect(
    JSON.parse(sentTo(h, "/get-model-catalog")[0]?.[0].body ?? ""),
  ).toEqual({});
});
