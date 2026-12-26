import type { HostResponse } from "../../../features/host/service";
import type { BuilderlabSession, Credential } from "../session";
import {
  parseAgentCreation,
  parsePeople,
  type AgentChannelCreation,
  type AgentCreation,
  type AgentCreationMode,
  type CommunityPeoplePage,
} from "./agent-creation";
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

/** A refusal of Builderlab, with the words it sent for the person. */
export class BuilderlabRefusal extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

function refusal(status: number, body: string): BuilderlabRefusal {
  let code: string | undefined;
  let message: string | undefined;
  try {
    const error = JSON.parse(body)?.error;
    if (typeof error === "string") code = error;
    else if (error && typeof error === "object") {
      code = text(error.code);
      message = text(error.message);
    }
  } catch {
    // Reported with the HTTP status.
  }
  return new BuilderlabRefusal(
    message ?? `Builderlab request failed (HTTP ${status}).`,
    status,
    code,
  );
}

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
    /** Every status is a refusal with the server's message; no 404 shortcut. */
    strict = false,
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
    if (!strict && response.status === 404) return undefined;
    if (strict && (response.status < 200 || response.status >= 300))
      throw refusal(response.status, response.body);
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
    /** Who may create agents in a community (administrators only). */
    async agentCreation(
      communityId: string,
      signal: AbortSignal,
    ): Promise<AgentCreation> {
      const value = await post(
        "communities/agent-creation/get",
        signal,
        { community_id: communityId },
        true,
      );
      const settings = parseAgentCreation(value);
      if (!settings) throw new Error(UNREADABLE);
      return settings;
    },
    /** Sets the mode and/or replaces the creators; answers the new setting. */
    async updateAgentCreation(
      communityId: string,
      changes: {
        mode?: AgentCreationMode | undefined;
        creators?: readonly string[] | undefined;
        channelCreation?: AgentChannelCreation | undefined;
      },
      signal: AbortSignal,
    ): Promise<AgentCreation> {
      const value = await post(
        "communities/agent-creation/update",
        signal,
        {
          community_id: communityId,
          ...(changes.mode ? { agent_creation: changes.mode } : {}),
          ...(changes.creators ? { agent_creators: changes.creators } : {}),
          ...(changes.channelCreation
            ? { agent_channel_creation: changes.channelCreation }
            : {}),
        },
        true,
      );
      const settings = parseAgentCreation(value);
      if (!settings) throw new Error(UNREADABLE);
      return settings;
    },
    /** A page of the community's members (not guests), to pick creators from. */
    async communityMembers(
      communityId: string,
      page: {
        query?: string | undefined;
        limit: number;
        cursor?: string | undefined;
      },
      signal: AbortSignal,
    ): Promise<CommunityPeoplePage> {
      const value = await post(
        "communities/members/list",
        signal,
        {
          community_id: communityId,
          role: "member",
          ...(page.query ? { query: page.query } : {}),
          limit: page.limit,
          ...(page.cursor ? { cursor: page.cursor } : {}),
        },
        true,
      );
      if (!value) throw new Error(UNREADABLE);
      const next = text(value.next_cursor);
      return {
        members: parsePeople(value.members),
        ...(next ? { nextCursor: next } : {}),
      };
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
