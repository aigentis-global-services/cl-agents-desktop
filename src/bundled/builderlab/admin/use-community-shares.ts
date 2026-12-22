import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import type { CommunitySettings } from "./schema";
import { useLoad } from "./use-load";

/** What the organization shared with one community: the knowledge bases it
 * owns and the integration accounts it may use, from the community's settings.
 * Nothing is read while no community is chosen. */
export function useCommunityShares(
  client: AdminClient,
  orgId: string,
  community: AdminCommunity | undefined,
) {
  const { state } = useLoad<CommunitySettings | undefined>(
    async (signal) =>
      community
        ? client.getCommunitySettings(orgId, community.id, signal)
        : undefined,
    `${orgId}|${community?.id ?? ""}`,
  );
  if (!community) return { kind: "all" as const };
  if (state.kind === "failed")
    return { kind: "failed" as const, error: state.error };
  // A value read for another community is not this one's yet.
  if (state.kind === "ready" && state.value?.communityId === community.id)
    return {
      kind: "ready" as const,
      knowledgeIds: new Set(state.value.enabledKnowledgeIds),
      integrationAccountIds: new Set(state.value.integrationAccountIds),
    };
  return { kind: "loading" as const };
}
