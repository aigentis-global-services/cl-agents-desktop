import { useSyncExternalStore } from "react";
import { LinkIcon } from "../../shared/design-system/icons";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import { activeIntl } from "../../i18n/intl";
import { communityDestination } from "../communities/destination";
import type { OpenTarget } from "../navigation/targets";
import { useChannelLinkSource } from "./react";
import type { SharedChannel } from "./service";
import { shareText } from "./text";

const none: readonly SharedChannel[] = [];
const idle = () => () => {};

const originOf = (id: string) => {
  try {
    return communityDestination(id).url;
  } catch {
    return undefined;
  }
};

/** The switcher's linked channels of other communities: a held community opens
 * on the channel, another is offered to join first. */
export function SharedChannelsSection({
  memberships,
  viewer,
  onOpen,
  onJoin,
}: {
  memberships: readonly { id: string }[];
  viewer: string | undefined;
  onOpen: ((target: OpenTarget) => void) | undefined;
  onJoin(): void;
}) {
  const source = useChannelLinkSource();
  const listed = () => source?.shared() ?? none;
  const channels = useSyncExternalStore(
    source?.subscribe ?? idle,
    listed,
    listed,
  );
  if (!source || !channels.length) return null;
  const intl = activeIntl();
  const open = (channel: SharedChannel) => {
    const held = memberships.some(
      (membership) => originOf(membership.id) === channel.communityUrl,
    );
    if (!held) {
      onJoin();
      source.join(channel.relayUrl);
    } else if (viewer)
      onOpen?.({
        version: 1,
        kind: "conversation",
        scope: { viewer, communityOrigin: channel.communityUrl },
        channelId: channel.channelId,
      });
  };
  const title = intl.formatMessage(shareText.section);
  return (
    <section aria-label={title} className="grid">
      <p className="m-0 px-3 py-1 text-caption text-subtle">{title}</p>
      {channels.map((channel) => (
        <NavigationItem
          key={`${channel.linkId}:${channel.channelId}`}
          label={intl.formatMessage(shareText.row, {
            channel: channel.channelName,
            organization: channel.organizationName,
          })}
          title={channel.communityName}
          icon={<LinkIcon size={20} />}
          onClick={() => open(channel)}
        />
      ))}
    </section>
  );
}
