import type { HostResponse } from "../../../features/host/service";
import type { BuilderlabSession, Credential } from "../session";
import type {
  CommunityRole,
  JoinedCommunity,
  Organization,
  OrganizationRole,
} from "./model";

const ROLES: Record<string, OrganizationRole> = {
  owner: "owner",
  admin: "admin",
  member: "member",
};
const COMMUNITY_ROLES: Record<string, CommunityRole> = {
  admin: "admin",
  member: "member",
  guest: "guest",
};

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;

/** An organization row, or undefined for one this client cannot name. */
export function parseOrganization(row: unknown): Organization | undefined {
  if (!row || typeof row !== "object") return undefined;
  const value = row as Record<string, unknown>;
  const id = text(value.id);
  const slug = text(value.slug);
  if (!id || !slug) return undefined;
  return {
    id,
    slug,
    name: text(value.name) ?? slug,
    status: text(value.status) ?? "unknown",
    role: ROLES[String(value.role)] ?? "unknown",
  };
}

/** A community row of `communities/joined`: the contract's fields, or the
 * ones a server from before the organization model sends. */
export function parseJoined(row: unknown): JoinedCommunity | undefined {
  if (!row || typeof row !== "object") return undefined;
  const value = row as Record<string, unknown>;
  const id = text(value.id);
  const host = text(value.host) ?? text(value.normalized_host);
  if (!id || !host) return undefined;
  const organizationId = text(value.organization_id);
  const name = text(value.name) ?? host;
  return {
    id,
    ...(organizationId ? { organizationId } : {}),
    slug: text(value.slug) ?? name,
    name,
    host,
    role: COMMUNITY_ROLES[String(value.role)] ?? "unknown",
    archived: typeof value.archived_at === "string",
  };
}

export type JoinedRead = Readonly<{
  communities: JoinedCommunity[];
  /** The server listed fewer communities than the person holds. */
  truncated: boolean;
}>;

const UNREADABLE = "Builderlab sent a reply this app can’t read.";

/**
 * The organization and community reads of the signed-in Builderlab account.
 * Each read is one POST under the session's credential. A route the server
 * does not serve (404) answers `undefined`, so the app shows no organization
 * until it does; any other failure rejects and the caller retries later.
 */
export function createOrganizationsClient(session: BuilderlabSession) {
  function check(credential: Credential, signal: AbortSignal) {
    signal.throwIfAborted();
    if (
      session.snapshot().status !== "signed-in" ||
      session.credential() !== credential
    )
      throw new DOMException("Builderlab session changed.", "AbortError");
  }
  async function post(
    path: string,
    signal: AbortSignal,
    body: Record<string, unknown> = {},
  ): Promise<Record<string, unknown> | undefined> {
    signal.throwIfAborted();
    const credential = session.credential();
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path: `/v1/colmenis/${path}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch {
      check(credential, signal);
      throw new Error("Couldn’t reach Builderlab.");
    }
    check(credential, signal);
    if (response.status === 404) return undefined;
    if (response.status < 200 || response.status >= 300)
      throw new Error(`Builderlab request failed (HTTP ${response.status}).`);
    let value: unknown;
    try {
      value = JSON.parse(response.body);
    } catch {
      throw new Error(UNREADABLE);
    }
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error(UNREADABLE);
    return value as Record<string, unknown>;
  }
  return {
    /** The organizations the account belongs to, by slug; `undefined` where
     * the server has no organizations. */
    async organizations(
      signal: AbortSignal,
    ): Promise<Organization[] | undefined> {
      const value = await post("organizations/list", signal);
      if (!value) return undefined;
      const rows = value.organizations ?? [];
      if (!Array.isArray(rows)) throw new Error(UNREADABLE);
      return rows.flatMap((row) => {
        const organization = parseOrganization(row);
        return organization ? [organization] : [];
      });
    },
    /** The communities of one organization the account may see
     * (`communities/list`): an organization admin sees every one, anybody else
     * those they hold a row in or that are open to the organization. `role` is
     * the account's own role in each, `unknown` where it holds none. */
    async organizationCommunities(
      organizationId: string,
      signal: AbortSignal,
    ): Promise<JoinedCommunity[] | undefined> {
      const value = await post("communities/list", signal, {
        organization_id: organizationId,
      });
      if (!value) return undefined;
      const rows = value.communities ?? [];
      if (!Array.isArray(rows)) throw new Error(UNREADABLE);
      return rows.flatMap((row) => {
        const community = parseJoined(row);
        return community ? [community] : [];
      });
    },
    /** The communities the account holds a live row in, guest rows included. */
    async joined(signal: AbortSignal): Promise<JoinedRead | undefined> {
      const value = await post("communities/joined", signal);
      if (!value) return undefined;
      const rows = value.communities ?? [];
      if (!Array.isArray(rows)) throw new Error(UNREADABLE);
      return {
        communities: rows.flatMap((row) => {
          const community = parseJoined(row);
          return community ? [community] : [];
        }),
        truncated: value.truncated === true,
      };
    },
  };
}
export type OrganizationsClient = ReturnType<typeof createOrganizationsClient>;
