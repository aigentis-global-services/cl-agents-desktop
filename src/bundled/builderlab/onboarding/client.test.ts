import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Host, HostResponse } from "../../../features/host/service";
import { createTestSession } from "../test-helpers";
import { OnboardingError, createOnboardingClient } from "./client";

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_BUILDERLAB_URL", "https://builderlab.example");
});
afterEach(() => {
  vi.unstubAllEnvs();
});
const api = (path: string) => `https://builderlab.example/api/goose${path}`;
const reply = (
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): HostResponse => ({ status, headers, body: JSON.stringify(body) });
async function fixture(answer: HostResponse) {
  const host: Host = {
    runCommand: vi.fn(),
    request: vi.fn(async () => answer),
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
    client: createOnboardingClient(session),
    signal: new AbortController().signal,
  };
}
const organization = {
  id: "0b6c",
  slug: "acme",
  name: "Acme",
  status: "active",
  role: "owner",
};

it("reads whether the account needs an organization and may create one", async () => {
  const h = await fixture(
    reply({
      account_status: "ACCOUNT_STATUS_NEEDS_ORGANIZATION",
      capabilities: { can_create_organization: true },
    }),
  );
  expect(await h.client.status(h.signal)).toEqual({
    needsOrganization: true,
    canCreateOrganization: true,
  });
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: api("/v1/auth/me"), method: "GET" }),
  );
  const other = await fixture(reply({ capabilities: {} }));
  expect(await other.client.status(other.signal)).toEqual({
    needsOrganization: false,
    canCreateOrganization: false,
  });
});

it("asks for a suggestion by name or by slug and reads the verdict", async () => {
  const h = await fixture(
    reply({ slug: "acme2", available: true, reason: null }),
  );
  expect(await h.client.suggest({ name: "Acme" }, h.signal)).toEqual({
    slug: "acme2",
    available: true,
    reason: null,
  });
  expect(h.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: api("/v1/colmenis/organizations/slug-suggestion"),
      body: JSON.stringify({ name: "Acme" }),
    }),
  );
  const taken = await fixture(
    reply({ slug: "acme", available: false, reason: "taken" }),
  );
  expect(await taken.client.suggest({ slug: "acme" }, taken.signal)).toEqual({
    slug: "acme",
    available: false,
    reason: "taken",
  });
});

it("creates with the idempotency key and tells 201 from 202", async () => {
  const done = await fixture(
    reply(
      { organization, community: { host: "acme-general.relay.example" } },
      201,
    ),
  );
  expect(
    await done.client.create(
      { name: "Acme", slug: "acme", idempotencyKey: "k-1" },
      done.signal,
    ),
  ).toEqual({
    state: "created",
    organization: {
      id: "0b6c",
      slug: "acme",
      name: "Acme",
      status: "active",
    },
    communityHost: "acme-general.relay.example",
  });
  expect(done.host.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: api("/v1/colmenis/organizations/create"),
      body: JSON.stringify({
        name: "Acme",
        slug: "acme",
        idempotency_key: "k-1",
      }),
    }),
  );
  const pending = await fixture(
    reply(
      {
        organization: { ...organization, status: "provisioning" },
        community: null,
      },
      202,
      { "Retry-After": "4" },
    ),
  );
  expect(
    await pending.client.create(
      { name: "Acme", slug: "acme", idempotencyKey: "k-1" },
      pending.signal,
    ),
  ).toMatchObject({ state: "provisioning", retryAfterSeconds: 4 });
});

it("names each refusal by its contract code, with Retry-After", async () => {
  const cases: [number, unknown, Record<string, string>, string, boolean][] = [
    [
      409,
      { error: { code: "slug_taken", message: "x" } },
      {},
      "slug_taken",
      false,
    ],
    [403, { error: "email_not_verified" }, {}, "email_not_verified", false],
    [
      429,
      { error: { code: "rate_limited" } },
      { "Retry-After": "60" },
      "rate_limited",
      false,
    ],
    [
      503,
      { error: { code: "temporarily_unavailable" } },
      { "retry-after": "5" },
      "temporarily_unavailable",
      true,
    ],
  ];
  for (const [status, body, headers, code, retryable] of cases) {
    const h = await fixture(reply(body, status, headers));
    const failure = await h.client
      .create({ name: "Acme", slug: "acme", idempotencyKey: "k" }, h.signal)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(OnboardingError);
    expect(failure).toMatchObject({ code, status });
    expect((failure as OnboardingError).retryable).toBe(retryable);
    if (headers["Retry-After"] ?? headers["retry-after"])
      expect((failure as OnboardingError).retryAfterSeconds).toBeGreaterThan(0);
  }
});
