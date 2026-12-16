// A signed-in session and client over the in-memory admin routes, for tests
// and the browser fixture. Never imported by the shipped panel.
import type { BuilderlabSession, Credential } from "../session";
import { createAdminClient } from "./client";
import { createFakeAdmin } from "./fake-server";

export function adminFixture(options?: Parameters<typeof createFakeAdmin>[0]) {
  const fake = createFakeAdmin(options);
  const credential: Credential = {
    revision: "fixture",
    account: {
      subject: "admin",
      email: "admin@acme.example",
      canUseRemoteAgents: false,
      canUseBuilderlabDecisions: false,
      canUseHostedTranscription: false,
      canAdministerOrganization: true,
    },
  };
  const session = {
    snapshot: () => ({
      status: "signed-in" as const,
      account: credential.account,
    }),
    subscribe: () => () => {},
    credential: () => credential,
    request: (
      _credential: Credential,
      input: { path: string; body?: string },
    ) =>
      fake.request({
        url: `https://builderlab.example/api/goose${input.path}`,
        method: "POST",
        ...(input.body !== undefined ? { body: input.body } : {}),
      }),
  } as unknown as BuilderlabSession;
  return { fake, client: createAdminClient(session) };
}
