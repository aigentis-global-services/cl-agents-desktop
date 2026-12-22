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

/** What an administrator may manage: the whole organization, or only the
 * communities they administer. */
export type AdminScope = "organization" | "community";

/** Where the panel learns an organization's communities. */
export type CommunitiesSource = Readonly<{
  /** The communities the person may administer. */
  list(orgId: string, signal: AbortSignal): Promise<AdminCommunity[]>;
  /** Whether the person administers the organization (every community, and the
   * organization-wide sections) or only some communities. Absent: the
   * organization. */
  scope?(orgId: string, signal: AbortSignal): Promise<AdminScope>;
}>;

/**
 * The communities an administrator may manage, from `communities/list` of the
 * organization: an organization owner or admin gets every live community, a
 * community admin only those where they hold the `admin` role. A server that
 * does not serve the list falls back to `communities/joined` (the communities
 * the account holds a row in); one that does not tell which organization each
 * community belongs to gives an empty list, and the panel keeps managing
 * workspaces.
 */
export function communitiesSource(
  client: Pick<
    OrganizationsClient,
    "joined" | "organizationCommunities" | "organizations"
  >,
): CommunitiesSource {
  const scope = async (
    orgId: string,
    signal: AbortSignal,
  ): Promise<AdminScope> => {
    const organizations = await client.organizations(signal);
    const role = organizations?.find((org) => org.id === orgId)?.role;
    // Unknown where the server does not say: the server decides on every
    // request, and the panel keeps its organization-wide view.
    return role === "member" ? "community" : "organization";
  };
  return {
    scope,
    async list(orgId, signal) {
      const listed = await client.organizationCommunities(orgId, signal);
      const rows =
        listed ??
        (await client.joined(signal))?.communities.filter(
          (c) => c.organizationId === orgId,
        ) ??
        [];
      const organizationWide = (await scope(orgId, signal)) === "organization";
      return rows
        .filter((c) => !c.archived && (organizationWide || c.role === "admin"))
        .map((c) => ({ id: c.id, name: c.name, host: c.host, role: c.role }));
    },
  };
}
