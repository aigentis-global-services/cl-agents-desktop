import { useEffect, useSyncExternalStore } from "react";
import { Badge } from "../../shared/design-system/ui/Badge";
import { activeIntl } from "../../i18n/intl";
import type { ChannelQueries } from "../relay/contracts";
import { useListedChannel } from "../relay/listed-channel";
import { splitPartition } from "../relay/partition";
import { useChannelLinkSource } from "./react";
import { shareText } from "./text";

type Session = {
  scope?: string | undefined;
  channels?:
    | Partial<Pick<ChannelQueries, "list" | "subscribeList">>
    | undefined;
};

const idle = () => () => {};

/** Whether the relay marks the channel as shared with another community. */
export function useLinkedChannel(
  session: Session | undefined,
  channelId: string | undefined,
): boolean {
  return useListedChannel(
    session?.channels,
    channelId,
    (channel) => !!channel?.linked,
  );
}

/** "External · <organization>" for a partner person of a linked channel. */
export function ExternalBadge({
  session,
  channelId,
  pubkey,
}: {
  session: Session | undefined;
  channelId: string;
  pubkey: string;
}) {
  const source = useChannelLinkSource();
  const linked = useLinkedChannel(source ? session : undefined, channelId);
  const community =
    linked && splitPartition(session?.scope ?? "")?.communityOrigin;
  useEffect(() => {
    if (source && community) source.loadParticipants(community, channelId);
  }, [source, community, channelId]);
  const external = () =>
    source && community
      ? source.participants(community, channelId).get(pubkey)
      : undefined;
  const organization = useSyncExternalStore(
    source?.subscribe ?? idle,
    external,
    external,
  );
  if (!organization) return null;
  return (
    <Badge>
      {activeIntl().formatMessage(shareText.external, { organization })}
    </Badge>
  );
}

/** Warns before an agent joins a linked channel (ADR D134). */
export function SharedAgentWarning() {
  return (
    <p role="note" className="m-0 text-body-sm text-secondary">
      {activeIntl().formatMessage(shareText.agentWarning)}
    </p>
  );
}
