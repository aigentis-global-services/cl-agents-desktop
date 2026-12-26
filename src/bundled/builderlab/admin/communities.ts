import type { OrganizationsClient } from "../organizations/client";
import type { CommunityRole } from "../organizations/model";

/** A community of one organization, as the admin panel names it. */
export type AdminCommunity = Readonly<{
  /** Builderlab's community id, which the runtime keys its settings by. */
  id: string;
  name: string;
  host: string;
  /** The administrator's own role there; unknown when the server omits it. */
  role: CommunityRole;
}>;

/** Builderlab's agent creation permission of a community (COL-446). */
export type AgentCreationPort = Pick<
  OrganizationsClient,
  "agentCreation" | "updateAgentCreation" | "communityMembers"
>;

/** Where the panel learns an organization's communities. */
export type CommunitiesSource = Readonly<{
  /** The communities the person may administer. */
  list(orgId: string, signal: AbortSignal): Promise<AdminCommunity[]>;
  /** Who may create agents in a community; absent where Builderlab is not
   * the source of the communities. */
  agentCreation?: AgentCreationPort | undefined;
}>;

/**
 * The live communities of the organization the account can see, from
 * `communities/list`. Which of them the person administers is the admin API's
 * to say (`orgs/list`), so the panel narrows this list by it. A server that
 * does not serve the list falls back to `communities/joined` (the communities
 * the account holds a row in); one that does not tell which organization each
 * community belongs to gives an empty list, and the panel keeps managing
 * workspaces.
 */
export function communitiesSource(
  client: Pick<OrganizationsClient, "joined" | "organizationCommunities">,
  agentCreation?: AgentCreationPort,
): CommunitiesSource {
  return {
    agentCreation,
    async list(orgId, signal) {
      const listed = await client.organizationCommunities(orgId, signal);
      const rows =
        listed ??
        (await client.joined(signal))?.communities.filter(
          (c) => c.organizationId === orgId,
        ) ??
        [];
      return rows
        .filter((c) => !c.archived)
        .map((c) => ({ id: c.id, name: c.name, host: c.host, role: c.role }));
    },
  };
}
