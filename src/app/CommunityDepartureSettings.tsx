import { useActiveLocale } from "../i18n/locale";
import { useEffect, useRef, useState } from "react";
import {
  communityActionLabel,
  communityDefaultName,
} from "../features/communities/names";
import { communityDestination } from "../features/communities/destination";
import type { Communities, Membership } from "../features/communities/service";
import {
  CommunityDepartureError,
  deviceRemovalFailureText,
  leaveCleanupFailureText,
  leaveCommunity,
  leaveCommunityFailureText,
  leftCommunityText,
  removeCommunityFromDevice,
  removedFromDeviceText,
} from "../features/communities/departure";
import { AlertDialog } from "../shared/design-system/ui/AlertDialog";
import { Button } from "../shared/design-system/ui/Button";
import { Header } from "../shared/design-system/ui/Header";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { useToastNotification } from "../shared/design-system/ui/Toast";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsDepartureTitle: {
      id: "settings.departure.title",
      defaultMessage: "Leave or remove",
    },
    settingsDepartureSubtitle: {
      id: "settings.departure.subtitle",
      defaultMessage:
        "Remove community from Colmenis on this device or leave community completely.",
    },
    settingsDepartureRemove: {
      id: "settings.departure.remove",
      defaultMessage: "Remove from this device",
    },
    settingsDepartureRemoveDescription: {
      id: "settings.departure.removeDescription",
      defaultMessage:
        "Removes community connection and data from Colmenis on this device only. Your membership won't change.",
    },
    settingsDepartureLeave: {
      id: "settings.departure.leave",
      defaultMessage: "Leave community",
    },
    settingsDepartureLeaveDescription: {
      id: "settings.departure.leaveDescription",
      defaultMessage:
        "Ends your membership and removes community from this device. Rejoining may require a new invite.",
    },
    settingsDepartureLeaveTitle: {
      id: "settings.departure.leaveTitle",
      defaultMessage: "Leave {name}?",
    },
    settingsDepartureRemoveTitle: {
      id: "settings.departure.removeTitle",
      defaultMessage: "Remove {name} from this device?",
    },
    settingsDepartureLeaveConfirm: {
      id: "settings.departure.leaveConfirm",
      defaultMessage:
        "This will send a leave request to the community’s relay and remove it from this device. You may need a new invite to rejoin.",
    },
    settingsDepartureRemoveConfirm: {
      id: "settings.departure.removeConfirm",
      defaultMessage:
        "The community connection and any saved drafts or data will be removed from Colmenis on this device.",
    },
    settingsDepartureCancel: {
      id: "settings.departure.cancel",
      defaultMessage: "Cancel",
    },
    settingsDepartureShownAs: {
      id: "settings.departure.shownAs",
      defaultMessage: "Shown as {name} on this device",
    },
  }),
);

type Intent = "remove" | "leave";

export function CommunityDepartureSettings({
  communities,
  community,
  onRemoved,
  onPending,
}: {
  communities: Communities;
  community: Membership;
  onRemoved(): void;
  onPending?: (pending: boolean) => void;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const notify = useToastNotification();
  const [intent, setIntent] = useState<Intent | null>(null);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const completed = useRef(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const run = async () => {
    if (!intent || busy.current) return;
    const viewer = communities.snapshot().viewer;
    busy.current = true;
    setPending(true);
    onPending?.(true);
    try {
      if (intent === "leave") {
        const result = await leaveCommunity(communities, community);
        // Removing the selected community can unmount this page before cleanup
        // finishes. Its result still belongs in the host toast, not a new form.
        if (communities.snapshot().viewer === viewer)
          notify(
            leftCommunityText(
              communityActionLabel(community),
              result.outcome,
              result.residue.length > 0,
            ),
            result.outcome === "left" ? "success" : "info",
          );
      } else {
        const result = await removeCommunityFromDevice(communities, community);
        if (communities.snapshot().viewer === viewer)
          notify(
            removedFromDeviceText(
              communityActionLabel(community),
              result.residue.length > 0,
            ),
            "success",
          );
      }
      if (mounted.current && communities.snapshot().viewer === viewer) {
        completed.current = true;
        setIntent(null);
        onRemoved();
      }
    } catch (error) {
      if (communities.snapshot().viewer !== viewer) return;
      const departure =
        error instanceof CommunityDepartureError ? error : undefined;
      notify(
        intent === "remove"
          ? deviceRemovalFailureText(
              communityActionLabel(community),
              departure?.reason ?? error,
            )
          : departure?.phase === "device"
            ? leaveCleanupFailureText(
                communityActionLabel(community),
                departure.reason,
                departure.outcome,
              )
            : leaveCommunityFailureText(
                communityActionLabel(community),
                departure?.reason ?? error,
              ),
        "error",
      );
      if (mounted.current) setIntent(null);
    } finally {
      busy.current = false;
      if (mounted.current) {
        setPending(false);
        onPending?.(false);
      }
    }
  };
  return (
    <section aria-labelledby="leave-community-title">
      <Header
        id="leave-community-title"
        title={intl.formatMessage(messages.settingsDepartureTitle)}
        subtitle={intl.formatMessage(messages.settingsDepartureSubtitle)}
      />
      <SettingsGroup>
        <PreferenceRow
          title={intl.formatMessage(messages.settingsDepartureRemove)}
          subtitle={intl.formatMessage(
            messages.settingsDepartureRemoveDescription,
          )}
          trailing={
            <Button
              ref={removeButton}
              type="button"
              disabled={pending}
              onClick={() => setIntent("remove")}
            >
              {intl.formatMessage(messages.settingsDepartureRemove)}
            </Button>
          }
        />
        <PreferenceRow
          title={intl.formatMessage(messages.settingsDepartureLeave)}
          subtitle={intl.formatMessage(
            messages.settingsDepartureLeaveDescription,
          )}
          trailing={
            <Button
              ref={leaveButton}
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => setIntent("leave")}
            >
              {intl.formatMessage(messages.settingsDepartureLeave)}
            </Button>
          }
        />
      </SettingsGroup>
      {intent && (
        <AlertDialog
          title={
            intent === "leave"
              ? intl.formatMessage(messages.settingsDepartureLeaveTitle, {
                  name: communityDefaultName(community),
                })
              : intl.formatMessage(messages.settingsDepartureRemoveTitle, {
                  name: communityDefaultName(community),
                })
          }
          description={
            intent === "leave"
              ? intl.formatMessage(messages.settingsDepartureLeaveConfirm)
              : intl.formatMessage(messages.settingsDepartureRemoveConfirm)
          }
          pending={pending}
          finalFocus={() =>
            completed.current
              ? false
              : intent === "leave"
                ? leaveButton.current
                : removeButton.current
          }
          onClose={() => setIntent(null)}
          actions={
            <>
              <Button disabled={pending} onClick={() => setIntent(null)}>
                {intl.formatMessage(messages.settingsDepartureCancel)}
              </Button>
              <Button
                variant={intent === "leave" ? "destructive" : "prominent"}
                loading={pending}
                onClick={() => void run()}
              >
                {intent === "leave"
                  ? intl.formatMessage(messages.settingsDepartureLeave)
                  : intl.formatMessage(messages.settingsDepartureRemove)}
              </Button>
            </>
          }
        >
          <div className="min-w-0 space-y-2 text-body-sm">
            {community.localName &&
              community.localName !== communityDefaultName(community) && (
                <p className="text-muted">
                  {intl.formatMessage(messages.settingsDepartureShownAs, {
                    name: community.localName,
                  })}
                </p>
              )}
            <p className="break-all">
              {communityDestination(community.id).url}
            </p>
          </div>
        </AlertDialog>
      )}
    </section>
  );
}
