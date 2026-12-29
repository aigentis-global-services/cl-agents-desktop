import { m, t } from "./messages";
import type { ChannelSummary } from "../../features/relay/contracts";
import type { ChannelLifecycleAction } from "../../features/relay/channel-lifecycle-protocol";
import { Button } from "../../shared/design-system/ui/Button";
import {
  ArchiveIcon,
  SignOutIcon,
  TrashIcon,
} from "../../shared/design-system/icons";
import type { LifecycleNoun } from "./ChannelLifecycleDialog";
import { useLifecycleOffer, type LifecycleSession } from "./useLifecycleOffer";

/** The archived footer uses the same live permissions as Settings. */
export function ChannelUnarchiveButton({
  channel,
  session,
  unarchive,
}: {
  channel: ChannelSummary;
  session: LifecycleSession;
  unarchive(trigger: HTMLElement): void;
}) {
  const offer = useLifecycleOffer(session, channel);
  return (
    offer?.canUnarchive &&
    session.channelLifecycle.available && (
      <Button
        type="button"
        size="sm"
        variant="prominent"
        onClick={(event) => unarchive(event.currentTarget)}
      >
        {t(m["common.unarchive"])}
      </Button>
    )
  );
}

/** Settings offers live-state actions; the sidebar owns confirmation. */
export function ChannelLifecycleActions({
  channel,
  session,
  choose,
  noun = "channel",
}: {
  channel: ChannelSummary;
  session: LifecycleSession;
  choose(action: ChannelLifecycleAction, trigger: HTMLElement): void;
  noun?: LifecycleNoun;
}) {
  const permissions = useLifecycleOffer(session, channel);
  if (!session.channelLifecycle.available)
    return <p>{t(m["lifecycle.unavailable"])}</p>;
  return (
    <>
      {permissions?.canLeave && (
        <Button onClick={(event) => choose("leave", event.currentTarget)}>
          <SignOutIcon size={16} aria-hidden="true" />
          {t(m["lifecycle.title.leave"], { noun })}
        </Button>
      )}
      {(permissions?.canArchive || permissions?.canUnarchive) && (
        <Button
          onClick={(event) =>
            choose(
              permissions.canUnarchive ? "unarchive" : "archive",
              event.currentTarget,
            )
          }
        >
          <ArchiveIcon size={16} aria-hidden="true" />
          {t(
            permissions.canUnarchive
              ? m["lifecycle.title.unarchive"]
              : m["lifecycle.title.archive"],
            { noun },
          )}
        </Button>
      )}
      {permissions?.canDelete && (
        <Button
          variant="destructive"
          onClick={(event) => choose("delete", event.currentTarget)}
        >
          <TrashIcon size={16} aria-hidden="true" />
          {t(m["lifecycle.title.delete"], { noun })}
        </Button>
      )}
    </>
  );
}
