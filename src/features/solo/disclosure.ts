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

// Kept out of labels.ts: that file is loaded through Node by the browser-host
// broker (via channel-members/administration-protocol.ts), which cannot
// resolve the i18n modules.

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
