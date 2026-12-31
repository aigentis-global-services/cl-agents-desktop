// A signed-in session over scripted channel-link routes, for tests. Never
// imported by shipped code.
import type { BuilderlabSession, Credential } from "../session";

export type Call = { route: string; body: Record<string, unknown> };
export type Reply = { status?: number; body?: unknown };
export type Routes = Record<
  string,
  Reply | ((body: Record<string, unknown>) => Reply)
>;

export function linkSession(routes: Routes) {
  const calls: Call[] = [];
  const listeners = new Set<() => void>();
  let status: "signed-in" | "signed-out" = "signed-in";
  const credential: Credential = {
    revision: "fixture",
    account: {
      subject: "me",
      email: "me@acme.example",
      canUseRemoteAgents: false,
      canUseBuilderlabDecisions: false,
      canUseHostedTranscription: false,
      canAdministerOrganization: true,
    },
  };
  const session = {
    snapshot: () =>
      status === "signed-in"
        ? { status, account: credential.account }
        : { status },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    credential: () => credential,
    request: async (
      _credential: Credential,
      input: { path: string; body?: string },
    ) => {
      const route = input.path.replace("/v1/colmenis/", "");
      const body = JSON.parse(input.body ?? "{}");
      calls.push({ route, body });
      const found = routes[route];
      const reply =
        typeof found === "function"
          ? found(body)
          : (found ?? {
              status: 404,
              body: { error: { code: "not_found" } },
            });
      return {
        status: reply.status ?? 200,
        headers: {},
        body: JSON.stringify(reply.body ?? {}),
      };
    },
  } as unknown as BuilderlabSession;
  return {
    session,
    calls,
    signOut() {
      status = "signed-out";
      for (const listener of listeners) listener();
    },
  };
}

export const linkRow = (overrides: Record<string, unknown> = {}) => ({
  link_id: "l1",
  status: "pending",
  status_reason: null,
  cross_organization: true,
  host: {
    community_id: "host-1",
    community_name: "Ventas",
    community_host: "acme-ventas.relay.example",
    organization_id: "o1",
    organization_name: "Acme",
  },
  channel_id: "c1",
  channel_name: "clientes-clave",
  partner: {
    community_id: "partner-1",
    community_name: "Soporte",
    community_host: "globex-soporte.relay.example",
    organization_id: "o2",
    organization_name: "Globex",
  },
  allow_community_knowledge: false,
  guest_count: 0,
  guest_cap_reached: false,
  requested_by: "me",
  requested_at: "2026-12-31T10:00:00Z",
  approved_by_host: "me",
  approved_by_host_at: "2026-12-31T10:00:00Z",
  approved_by_partner: null,
  approved_by_partner_at: null,
  expires_at: null,
  ...overrides,
});
