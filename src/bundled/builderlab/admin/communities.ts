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

/** Where the panel learns an organization's communities. */
export type CommunitiesSource = Readonly<{
  list(orgId: string, signal: AbortSignal): Promise<AdminCommunity[]>;
}>;

/**
 * The organization's communities the account holds a row in, from
 * `communities/joined`. A server that does not tell which organization each
 * community belongs to (the answer from before the organization model) gives
 * an empty list, and the panel keeps managing workspaces.
 */
export function communitiesSource(
  client: Pick<OrganizationsClient, "joined">,
): CommunitiesSource {
  return {
    async list(orgId, signal) {
      const read = await client.joined(signal);
      return (read?.communities ?? [])
        .filter((c) => c.organizationId === orgId && !c.archived)
        .map((c) => ({ id: c.id, name: c.name, host: c.host, role: c.role }));
    },
  };
}
