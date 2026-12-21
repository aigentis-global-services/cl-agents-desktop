import { relayOrigin } from "../../../features/communities/destination";
import type {
  CommunityScopeOption,
  CommunityScopeState,
} from "../../../features/communities/scopes";

/** The caller's role in an organization; anything else the server may add
 * reads as `unknown`. */
export type OrganizationRole = "owner" | "admin" | "member" | "unknown";
/** The caller's role in a community. `guest` sees only the channels it was
 * invited to; the relay enforces that. */
export type CommunityRole = "admin" | "member" | "guest" | "unknown";

export type Organization = Readonly<{
  id: string;
  slug: string;
  name: string;
  status: string;
  role: OrganizationRole;
}>;

export type JoinedCommunity = Readonly<{
  id: string;
  /** Absent for a community that has no organization yet. */
  organizationId?: string;
  slug: string;
  name: string;
  /** The community's host, without a scheme. */
  host: string;
  role: CommunityRole;
  archived: boolean;
}>;

/** The choice that collects the communities a person holds only as a guest,
 * in organizations they do not belong to. */
export const GUEST_OPTION = "guest";

const originOf = (host: string): string | undefined => {
  try {
    return relayOrigin(`https://${host}`);
  } catch {
    return undefined;
  }
};

/** Whether a community is listed under an organization the person is a member
 * of, as opposed to one they only visit as a guest. */
function ownedBy(
  community: JoinedCommunity,
  organizations: readonly Organization[],
): string | undefined {
  return organizations.find((org) => org.id === community.organizationId)?.id;
}

/** The community's option: its organization when the person belongs to it,
 * else guest access. A community without an organization has none. */
function optionOf(
  community: JoinedCommunity,
  organizations: readonly Organization[],
): string | undefined {
  if (!community.organizationId) return undefined;
  return ownedBy(community, organizations) ?? GUEST_OPTION;
}

/** One option per organization the person belongs to, then guest access when
 * they hold a community elsewhere as a guest. */
export function scopeOptions(
  organizations: readonly Organization[],
  joined: readonly JoinedCommunity[],
): CommunityScopeOption[] {
  const options: CommunityScopeOption[] = organizations.map((org) => ({
    id: org.id,
    label: org.name || org.slug,
    description:
      org.role === "unknown" ? org.slug : `${org.slug} · ${org.role}`,
  }));
  if (joined.some((c) => optionOf(c, organizations) === GUEST_OPTION))
    options.push({
      id: GUEST_OPTION,
      label: "Guest access",
      description: "Communities you were invited to",
    });
  return options;
}

/** The option to show: the saved one while it is still offered, else the
 * first. */
export function resolveActive(
  saved: string | undefined,
  options: readonly CommunityScopeOption[],
): string | undefined {
  return options.find((option) => option.id === saved)?.id ?? options[0]?.id;
}

/** The communities to list under an option: only those the person can enter.
 * Archived communities admit no one. */
export function communitiesOf(
  option: string | undefined,
  organizations: readonly Organization[],
  joined: readonly JoinedCommunity[],
): JoinedCommunity[] {
  return joined.filter(
    (community) =>
      !community.archived && optionOf(community, organizations) === option,
  );
}

/** The community to open when an option is chosen: `general` where there is
 * one, else the first. */
export function communityToOpen(
  option: string | undefined,
  organizations: readonly Organization[],
  joined: readonly JoinedCommunity[],
): JoinedCommunity | undefined {
  const own = communitiesOf(option, organizations, joined);
  return own.find((community) => community.slug === "general") ?? own[0];
}

/**
 * The origins the switcher must not list. A saved community stays visible
 * unless Builderlab says it is out of reach:
 * - it belongs to another option than the chosen one;
 * - it is archived;
 * - the person held it before and the server no longer lists it, which is
 *   how a removed member or a revoked guest looks. `previous` is what an
 *   earlier read listed; pass an empty set when this read may be partial.
 * Communities Builderlab never listed (other relays) stay visible.
 */
export function hiddenOrigins(
  active: string | undefined,
  organizations: readonly Organization[],
  joined: readonly JoinedCommunity[],
  previous: ReadonlySet<string> = new Set(),
): Set<string> {
  const hidden = new Set<string>();
  const current = new Set<string>();
  for (const community of joined) {
    const origin = originOf(community.host);
    if (!origin) continue;
    current.add(origin);
    if (
      community.archived ||
      (community.organizationId &&
        optionOf(community, organizations) !== active)
    )
      hidden.add(origin);
  }
  for (const origin of previous) if (!current.has(origin)) hidden.add(origin);
  return hidden;
}

/** The origins of every listed community, archived ones too, for the next
 * read's `previous`. */
export function listedOrigins(joined: readonly JoinedCommunity[]): string[] {
  return joined.flatMap((community) => {
    const origin = originOf(community.host);
    return origin ? [origin] : [];
  });
}

export function scopeState(
  organizations: readonly Organization[],
  joined: readonly JoinedCommunity[],
  saved: string | undefined,
  previous: ReadonlySet<string>,
): CommunityScopeState {
  const options = scopeOptions(organizations, joined);
  const selected = resolveActive(saved, options);
  return {
    options,
    selected,
    hidden: hiddenOrigins(selected, organizations, joined, previous),
  };
}

export const originOfHost = originOf;
