import { viewerMember } from "../relay/membership.ts";
import type { ChannelSummary } from "../relay/contracts.ts";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    accessDisclosure: {
      id: "solo.access.disclosure",
      defaultMessage:
        "Everyone in this community will be able to read this chat’s full history and Canvas, including its workspace folders and agent instructions.",
    },
    shareDisclosure: {
      id: "solo.access.shareDisclosure",
      defaultMessage:
        "Everyone in this community can read {multiple, select, true {each chat’s} other {its}} full history, Canvas, workspace folders, and agent instructions.",
    },
    joined: {
      id: "solo.access.joinedRemain",
      defaultMessage:
        "People who already joined remain members and keep their access until you remove them{where, select, none {} other { in {where}}}.",
    },
    viewOnly: {
      id: "solo.access.viewOnlyRemain",
      defaultMessage:
        "People who joined while it was View only are members and keep reading until you remove them{where, select, none {} other { in {where}}}.",
    },
    people: { id: "solo.access.people", defaultMessage: "People" },
  }),
);

// Wire format, kept for compatibility with stored events.
/** Presentation provenance in the relay's existing NIP-CL labels, never access. */
export const SOLO_NAMED_LABEL = "buzz.session.named";
// Wire format, kept for compatibility with stored events.
/** NIP-CL label marking a Solo chat: a channel whose owner talks with
 * their agents at top level. Every member and agent reads it from channel
 * metadata. Presentation and composition only; ordinary channel permissions
 * remain the access authority. Conversion to a channel clears it. */
export const SOLO_LABEL = "buzz.solo";

export const soloAccessDisclosure = () =>
  activeIntl().formatMessage(copy.accessDisclosure);

export function soloShareDisclosure(multiple = false): string {
  return activeIntl().formatMessage(copy.shareDisclosure, {
    multiple: String(multiple),
  });
}

/** Switching an open Solo chat to Private never removes its members. */
export function soloRetainedAccessWarning(
  base: Pick<ChannelSummary, "visibility" | "joinRole">,
  mayHaveGuestMembers = true,
  removalLocation: string | null = activeIntl().formatMessage(copy.people),
): string {
  if (base.visibility !== "public") return "";
  const where = removalLocation ?? "none";
  if (base.joinRole !== "guest")
    return activeIntl().formatMessage(copy.joined, { where });
  return mayHaveGuestMembers
    ? activeIntl().formatMessage(copy.viewOnly, { where })
    : "";
}

export function soloLabels(labels: readonly string[] | undefined): boolean {
  return !!labels?.includes(SOLO_LABEL);
}

/** The viewer's own Solo chat: one they created. Anyone else in a shared
 * Solo chat sees its flat treatment and finds it with their own chats. */
export function ownSolo(
  channel:
    | Readonly<{
        channelType?: string | undefined;
        creator?: string | undefined;
      }>
    | undefined,
  viewer: string | undefined,
): boolean {
  return (
    channel?.channelType === "solo" && !!viewer && channel.creator === viewer
  );
}

export function soloChatLinkName(channel: { id: string; name: string }) {
  // Unnamed chats still carry their starting title from the first prompt.
  return channel.name.trim() || channel.id.slice(0, 8);
}

/** The title a link to a Solo chat itself reads by, in its conversation and
 * in previews of it, in place of a channel's `#name`; empty for any other
 * link. `channels` is the session's own list: only a chat the relay has
 * confirmed counts, and a retained copy's `cached` can be out of date. */
export function linkedSoloChatName(
  link: { channelId: string; messageId?: string; threadRootId?: string },
  channels:
    | readonly Pick<ChannelSummary, "id" | "name" | "channelType" | "cached">[]
    | undefined,
) {
  if (link.messageId || link.threadRootId) return "";
  const channel = channels?.find((item) => item.id === link.channelId);
  return channel?.channelType === "solo" && !channel.cached
    ? soloChatLinkName(channel)
    : "";
}

/** The authorized Solo inventory; unknown metadata never implies Solo. */
export function eligibleSolo(
  channel: ChannelSummary,
  viewer: string | undefined,
) {
  return (
    !channel.archived &&
    channel.channelType === "solo" &&
    (!channel.readOnly ||
      ownSolo(channel, viewer) ||
      (!!viewer &&
        channel.viewerRole === "guest" &&
        viewerMember(channel, viewer)))
  );
}
