import { m, t } from "./messages";
import type { ComponentProps } from "react";
import type { ChannelSummary } from "../../features/relay/contracts";
import type { RelaySession } from "../../features/relay/session";
import { SurfaceButton } from "../../shared/design-system/ui/SurfaceButton";
import { SoloChatTitle } from "../../features/solo/SoloChatTitle";
import { ChannelMemberAvatars } from "./ChannelMemberAvatars";
import styles from "./ChannelHeaderIdentity.module.css";
import { Badge } from "../../shared/design-system/ui/Badge";
import { useLinkedChannel } from "../../features/channel-links/badges";
import { shareText } from "../../features/channel-links/text";
import { activeIntl } from "../../i18n/intl";

type AccessChannel = Pick<
  ChannelSummary,
  "channelType" | "viewerRole" | "readOnly" | "joinRole"
>;

const soloReadOnlyAccess = Object.freeze({
  get title() {
    return t(m["access.chat"]);
  },
  label: (name: string) => t(m["access.chatFor"], { name }),
});
const soloAccess = Object.freeze({
  get title() {
    return t(m["access.share"]);
  },
  label: (name: string) => t(m["access.shareTo"], { name }),
});
const readOnlyAccess = Object.freeze({
  get title() {
    return t(m["access.channel"]);
  },
  label: (name: string) => t(m["access.channelFor"], { name }),
});
const manageAccess = Object.freeze({
  get title() {
    return t(m["access.manage"]);
  },
  label: (name: string) => t(m["access.manageOf"], { name }),
});

/** What the viewer can do in a conversation's access dialog: its title, and
 * the name of a control that opens it. Returns one of four shared, frozen
 * objects so a list subscription can select it without re-rendering. */
export function memberAccess(channel: AccessChannel | undefined) {
  const solo = channel?.channelType === "solo";
  const readOnly =
    channel?.viewerRole === "guest" ||
    (channel?.readOnly && channel.joinRole === "guest");
  if (solo && readOnly) return soloReadOnlyAccess;
  if (solo) return soloAccess;
  if (readOnly) return readOnlyAccess;
  return manageAccess;
}

/** One artwork/name target opens the conversation's existing access dialog. */
export function ChannelHeaderIdentity({
  session,
  channelId,
  name,
  detail,
  access,
  ...props
}: Omit<
  ComponentProps<typeof SurfaceButton>,
  "children" | "className" | "aria-label" | "title" | "aria-haspopup"
> & {
  session: RelaySession;
  channelId: string;
  name: string;
  /** Extra context, such as a Solo chat's owner, for the name and hint. */
  detail?: string | undefined;
  /** From `memberAccess`, so the name matches the dialog it opens. */
  access: ReturnType<typeof memberAccess>;
}) {
  const linked = useLinkedChannel(session, channelId)
    ? activeIntl().formatMessage(shareText.linked)
    : undefined;
  return (
    <SurfaceButton
      {...props}
      aria-label={`${access.label(name)}${detail ? `, ${detail}` : ""}${linked ? `, ${linked}` : ""}`}
      title={detail ?? access.title}
      aria-haspopup="dialog"
      className={styles.identity}
    >
      <span className={styles.avatars} aria-hidden="true">
        <ChannelMemberAvatars
          key={channelId}
          session={session}
          channelId={channelId}
        />
      </span>
      <span className={styles.label}>
        <span className={`${styles.name} text-body-sm`}>
          {access === soloAccess || access === soloReadOnlyAccess ? (
            <SoloChatTitle
              key={channelId}
              channelId={channelId}
              title={name}
              details={session.channelDetails}
            />
          ) : (
            name
          )}
        </span>
        {linked && <Badge>{linked}</Badge>}
      </span>
    </SurfaceButton>
  );
}
