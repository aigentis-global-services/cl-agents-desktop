import { PluginUpdatesMenu } from "../PluginUpdates";
import { formatPublicKey } from "../../shared/identity/public-key";
import { usePresenceStatus } from "../../features/presence/react";
import { useRelayConnection } from "../../features/relay/react";
import { avatarMedia, avatarSource } from "../../shared/avatar-source";
import { useUserStatus } from "../../features/user-status/useUserStatus";
import { useStatusEditor } from "../../features/user-status/useStatusEditor";
import { statusShortcut } from "../../features/user-status/status-shortcut";
import { StatusEmoji } from "../../features/user-status/StatusEmoji";
import { Button } from "../../shared/design-system/ui/Button";
import { StatusEditor } from "../../features/user-status/StatusEditor";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CircleNotchIcon,
  SmileyIcon,
  CheckIcon,
  GearIcon,
  UserIcon,
  PlugIcon,
  SunIcon,
  MoonIcon,
  MonitorIcon,
} from "../../shared/design-system/icons/index";
import type {
  Appearance,
  ColorModePreference,
} from "../../shared/theme/service";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuSubmenu,
  MenuSubmenuTrigger,
  MenuSubmenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuItem,
  MenuIcon,
  MenuSeparator,
  MenuTrailing,
  MenuNote,
} from "../../shared/design-system/ui/Menu";
import type {
  AccountActionsService,
  RegisteredAccountAction,
} from "../../features/account-actions/service";
import type { Communities } from "../../features/communities/service";
import styles from "./ProfileButton.module.css";
import * as communityApi from "../../features/communities/api";
import {
  deviceTimeZone,
  shareDeviceTimeZone,
} from "../../features/profiles/share-time-zone";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    editProfile: {
      id: "shell.profile.editProfile",
      defaultMessage: "{name}, edit profile",
    },
    light: { id: "shell.profile.mode.light", defaultMessage: "Light" },
    dark: { id: "shell.profile.mode.dark", defaultMessage: "Dark" },
    system: { id: "shell.profile.mode.system", defaultMessage: "System" },
    online: {
      id: "shell.profile.availability.online",
      defaultMessage: "Online",
    },
    away: { id: "shell.profile.availability.away", defaultMessage: "Away" },
    offline: {
      id: "shell.profile.availability.offline",
      defaultMessage: "Offline",
    },
    unknown: {
      id: "shell.profile.availability.unknown",
      defaultMessage: "Availability unknown",
    },
    targetOnline: {
      id: "shell.profile.target.online",
      defaultMessage: "online",
    },
    targetAway: { id: "shell.profile.target.away", defaultMessage: "away" },
    targetOffline: {
      id: "shell.profile.target.offline",
      defaultMessage: "offline",
    },
    availabilityNamed: {
      id: "shell.profile.availability.named",
      defaultMessage: "Availability: {label}",
    },
    updatingAria: {
      id: "shell.profile.availability.updatingAria",
      defaultMessage: "{name}, updating to {target}",
    },
    updating: {
      id: "shell.profile.availability.updating",
      defaultMessage: "Updating to {target}…",
    },
    yourProfile: {
      id: "shell.profile.yourProfile",
      defaultMessage: "Your profile",
    },
    availabilityUnknownAria: {
      id: "shell.profile.avatar.unknown",
      defaultMessage: "Your availability is unknown",
    },
    yourStatus: {
      id: "shell.profile.avatar.status",
      defaultMessage: "Your status: {label}",
    },
    yourAvatar: {
      id: "shell.profile.avatar.label",
      defaultMessage: "Your avatar",
    },
    availability: {
      id: "shell.profile.availability.group",
      defaultMessage: "Availability",
    },
    confirmFailed: {
      id: "shell.profile.availability.failed",
      defaultMessage: "Could not confirm your availability. Try again.",
    },
    setStatusWith: {
      id: "shell.profile.status.setWith",
      defaultMessage: "Set a status: {status}",
    },
    setStatus: {
      id: "shell.profile.status.set",
      defaultMessage: "Set a status",
    },
    statusUnavailable: {
      id: "shell.profile.status.unavailable",
      defaultMessage: "Status updates are unavailable in this community.",
    },
    appearance: {
      id: "shell.profile.appearance",
      defaultMessage: "Appearance",
    },
    settings: { id: "shell.profile.settings", defaultMessage: "Settings" },
  }),
);

const noSubscription = () => () => {};
// The parent row retains the icon for the saved appearance preference.
const colorModes = {
  light: { label: copy.light, Icon: SunIcon },
  dark: { label: copy.dark, Icon: MoonIcon },
  system: { label: copy.system, Icon: MonitorIcon },
} as const satisfies Record<
  ColorModePreference,
  { label: MessageDescriptor; Icon: typeof SunIcon }
>;

export function ProfileButton({
  communities,
  accountActions,
  appearance,
  settingsSelected,
  pluginRecommendations = 0,
  onSettings,
}: {
  communities: Communities;
  accountActions: AccountActionsService;
  appearance: Appearance;
  settingsSelected: boolean;
  pluginRecommendations?: number;
  /** Opens Settings, optionally at one of its own sections. */
  onSettings(section?: "profile" | "plugins"): void;
}) {
  const {
    profile: localProfile,
    viewer,
    selected,
  } = useSyncExternalStore(communities.subscribe, communities.snapshot);
  const presence = useSyncExternalStore(
    communities.presence.subscribe,
    communities.presence.snapshot,
  );
  const { preference, error: appearanceError } = useSyncExternalStore(
    appearance.subscribe,
    appearance.snapshot,
  );
  const colorMode = colorModes[preference];
  const ColorModeIcon = colorMode.Icon;
  const connection = useRelayConnection(communities.relay);
  const session = connection.session;
  const observed = usePresenceStatus(
    selected && connection.viewer === viewer ? session?.presence : undefined,
    viewer ?? undefined,
  );
  const label = {
    online: activeIntl().formatMessage(copy.online),
    away: activeIntl().formatMessage(copy.away),
    offline: activeIntl().formatMessage(copy.offline),
    unknown: activeIntl().formatMessage(copy.unknown),
  }[observed];
  const targetName = {
    online: activeIntl().formatMessage(copy.targetOnline),
    away: activeIntl().formatMessage(copy.targetAway),
    offline: activeIntl().formatMessage(copy.targetOffline),
  };
  // The unknown label already names the control.
  const availabilityName =
    observed === "unknown"
      ? label
      : activeIntl().formatMessage(copy.availabilityNamed, { label });
  const [statusChange, setStatusChange] = useState<{
    target: "online" | "away" | "offline";
    session: typeof session;
    viewer: typeof viewer;
    community: typeof selected;
    failed?: boolean;
  }>();
  const currentChange =
    statusChange?.session === session &&
    statusChange?.viewer === viewer &&
    statusChange?.community === selected
      ? statusChange
      : undefined;
  const pending =
    currentChange && !currentChange.failed && observed !== currentChange.target;
  useEffect(() => {
    if (!statusChange) return;
    if (!currentChange || observed === currentChange.target)
      setStatusChange(undefined);
  }, [statusChange, currentChange, observed]);
  useEffect(() => {
    if (!statusChange || statusChange.failed) return;
    // One deadline per click; intermediate observations must not extend it.
    // This is confirmation feedback, not a publication retry or optimistic evidence.
    const timer = setTimeout(() => {
      setStatusChange((current) =>
        current === statusChange ? { ...current, failed: true } : current,
      );
    }, 15000);
    return () => clearTimeout(timer);
  }, [statusChange]);
  // The selected session owns community identity; never copy it into local defaults.
  const profiles =
    selected && connection.viewer === viewer ? session?.profiles : undefined;
  const readProfile = useCallback(
    () => (viewer ? profiles?.snapshot().get(viewer) : undefined),
    [profiles, viewer],
  );
  const communityProfile = useSyncExternalStore(
    profiles?.subscribe ?? noSubscription,
    readProfile,
    readProfile,
  );
  // Only the refresh inputs: live heads change on every message and prefetch.
  const readRoster = () => session?.live.snapshot()?.roster;
  const readLiveStatus = () => session?.live.snapshot()?.status;
  const roster = useSyncExternalStore(
    session?.live.subscribe ?? noSubscription,
    readRoster,
    readRoster,
  );
  const liveStatus = useSyncExternalStore(
    session?.live.subscribe ?? noSubscription,
    readLiveStatus,
    readLiveStatus,
  );
  useEffect(() => {
    if (
      !profiles ||
      !viewer ||
      connection.status !== "ready" ||
      roster?.state !== "verified" ||
      (liveStatus !== "connected" && liveStatus !== "unavailable")
    )
      return;
    // Roster setup can cancel earlier reads, and disk hydration can hold an old
    // profile. Refresh once at this authority boundary through the same session.
    const controller = new AbortController();
    const read = session.read([{ kinds: [0], authors: [viewer], limit: 5 }], {
      priority: "background",
      fresh: true,
      signal: controller.signal,
    });
    read.catch(() => {});
    // Local time is shared by default. This fresh read triggers it; a strong
    // read just before publishing supplies what is published.
    if (selected)
      void shareDeviceTimeZone({
        community: selected,
        viewer,
        communities,
        read,
        inspect: () => communityApi.inspectProfile(selected, session),
        signal: controller.signal,
        zone: deviceTimeZone(),
        publish: (profile, existing) =>
          communityApi.publishProfile(selected, profile, existing),
      });
    return () => controller.abort();
  }, [
    communities,
    profiles,
    viewer,
    selected,
    connection.status,
    session,
    roster,
    liveStatus,
  ]);
  const profile = selected ? communityProfile : localProfile;
  const displayName = profile?.name.trim();
  const name =
    displayName ||
    (viewer ? formatPublicKey(viewer) : undefined) ||
    activeIntl().formatMessage(copy.yourProfile);
  const source = avatarSource(profile?.picture);
  const picture = selected ? avatarMedia(source, session?.media) : source;
  const status = useUserStatus(session?.statuses, viewer ?? "");
  const statusEditor = useStatusEditor(session, viewer ?? undefined);
  // The Set status shortcut follows the menu item's availability.
  const statusAvailable =
    !!viewer && !!session?.statuses?.writable && !!connection.scope;
  const openStatus = useEffectEvent(() => statusEditor.open());
  useEffect(() => {
    if (!statusAvailable) return;
    const open = () => openStatus();
    statusShortcut.current = open;
    return () => {
      if (statusShortcut.current === open) statusShortcut.current = undefined;
    };
  }, [statusAvailable]);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const appearanceTrigger = useRef<HTMLDivElement>(null);
  const openingStatus = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Settings takes focus once the menu has closed.
  const handoff = useRef(false);
  const actions = useSyncExternalStore(
    accountActions.subscribe,
    accountActions.snapshot,
  );
  const [selectedAction, setSelectedAction] =
    useState<RegisteredAccountAction | null>(null);
  const ActionDialog = actions.find(
    (action) => action === selectedAction,
  )?.component;
  const renderAction = (action: RegisteredAccountAction) => (
    <MenuItem key={action.key} onClick={() => setSelectedAction(action)}>
      <MenuIcon>{action.icon ?? <PlugIcon size={17} />}</MenuIcon>
      {action.title}
    </MenuItem>
  );
  const accountLabel = useId();
  const statusUnavailable = useId();
  const avatar = (
    <Avatar
      src={picture}
      alt=""
      fallback={name}
      fallbackContent={displayName ? undefined : <UserIcon size={19} />}
      size="fill"
      statusBadge={viewer && observed !== "unknown" ? observed : undefined}
    />
  );
  return (
    <>
      <MenuRoot
        modal={false}
        open={menuOpen}
        onOpenChange={(open) => {
          setMenuOpen(open);
          if (open) {
            handoff.current = false;
            openingStatus.current = false;
          } else {
            openingStatus.current = false;
          }
        }}
        onOpenChangeComplete={(open) => {
          // Let the menu finish its keyboard handling before handing focus to
          // the page. Other dismissals retain the shared menu's focus behavior.
          if (!open && handoff.current) {
            const main = document.getElementById("main-content");
            // A user may already be editing Settings, or the profile panel may
            // have focused itself, while the menu animates out.
            if (
              !document.querySelector('[aria-modal="true"]') &&
              !main?.contains(document.activeElement)
            )
              main?.focus();
          }
        }}
      >
        <MenuTrigger
          render={
            <IconButton
              type="button"
              aria-label={activeIntl().formatMessage(copy.yourProfile)}
              ref={profileTrigger}
              title={name}
              variant="avatar"
              shape="round"
              icon={
                <span
                  className={styles.triggerAvatar}
                  role="img"
                  aria-label={
                    viewer
                      ? observed === "unknown"
                        ? activeIntl().formatMessage(
                            copy.availabilityUnknownAria,
                          )
                        : activeIntl().formatMessage(copy.yourStatus, { label })
                      : activeIntl().formatMessage(copy.yourAvatar)
                  }
                >
                  {avatar}
                </span>
              }
            />
          }
        />
        <MenuPopup
          data-profile-menu=""
          side="right"
          collisionAvoidance={{ fallbackAxisSide: "start" }}
          align="end"
          sideOffset={8}
          aria-labelledby={accountLabel}
          finalFocus={() => !handoff.current && !openingStatus.current}
        >
          <span id={accountLabel} className="sr-only">
            {name}
          </span>
          <div className={styles.profileHeader}>
            <span className={styles.profileAvatar}>
              <MenuItem
                nativeButton
                onClick={() => {
                  handoff.current = true;
                  onSettings("profile");
                }}
                render={
                  <IconButton
                    type="button"
                    aria-label={activeIntl().formatMessage(copy.editProfile, {
                      name,
                    })}
                    variant="avatar"
                    shape="round"
                    icon={avatar}
                  />
                }
              />
            </span>
            <div className={styles.profileDetails}>
              <p className="m-0 truncate text-body">{name}</p>
              {viewer && (
                <MenuRoot modal={false}>
                  <span className={styles.availability} data-status={observed}>
                    <MenuTrigger
                      aria-label={
                        pending
                          ? activeIntl().formatMessage(copy.updatingAria, {
                              name: availabilityName,
                              target: targetName[currentChange.target],
                            })
                          : availabilityName
                      }
                      render={
                        <Button variant="subtle" size="xs">
                          {pending && (
                            <CircleNotchIcon
                              size={12}
                              aria-hidden="true"
                              className="motion-safe:animate-spin"
                            />
                          )}
                          {label}
                          {pending && (
                            <span role="status" className="sr-only">
                              {currentChange
                                ? activeIntl().formatMessage(copy.updating, {
                                    target: targetName[currentChange.target],
                                  })
                                : null}
                            </span>
                          )}
                        </Button>
                      }
                    />
                  </span>
                  <MenuPopup align="start" size="compact">
                    <MenuRadioGroup
                      value={observed === "unknown" ? "" : observed}
                      onValueChange={(value) => {
                        if (
                          value !== "online" &&
                          value !== "away" &&
                          value !== "offline"
                        )
                          return;
                        setStatusChange({
                          target: value,
                          session,
                          viewer,
                          community: selected,
                        });
                        communities.presence.setPreference(value);
                      }}
                      aria-label={activeIntl().formatMessage(copy.availability)}
                    >
                      {(
                        [
                          ["online", activeIntl().formatMessage(copy.online)],
                          ["away", activeIntl().formatMessage(copy.away)],
                          ["offline", activeIntl().formatMessage(copy.offline)],
                        ] as const
                      ).map(([value, name]) => (
                        <MenuRadioItem
                          key={value}
                          value={value}
                          closeOnClick={false}
                        >
                          {name}
                        </MenuRadioItem>
                      ))}
                    </MenuRadioGroup>
                  </MenuPopup>
                </MenuRoot>
              )}
            </div>
          </div>
          {currentChange?.failed && (
            <p
              role="alert"
              className="mx-3 my-2 max-w-56 text-body-sm text-danger"
            >
              {activeIntl().formatMessage(copy.confirmFailed)}
            </p>
          )}
          {presence.error && (
            <p
              role="alert"
              className="mx-3 my-2 max-w-56 text-body-sm text-danger"
            >
              {presence.error}
            </p>
          )}
          {viewer && session?.statuses && (
            <div className={styles.statusAction}>
              <MenuItem
                aria-label={
                  status
                    ? activeIntl().formatMessage(copy.setStatusWith, {
                        status: [status.emoji, status.text]
                          .filter(Boolean)
                          .join(" "),
                      })
                    : activeIntl().formatMessage(copy.setStatus)
                }
                aria-describedby={
                  !session.statuses.writable ? statusUnavailable : undefined
                }
                closeOnClick={false}
                disabled={!session.statuses.writable}
                onClick={() => {
                  if (statusEditor.open()) {
                    openingStatus.current = true;
                    setMenuOpen(false);
                  }
                }}
              >
                {status ? (
                  <>
                    <StatusEmoji
                      session={session}
                      value={status.emoji}
                      url={status.emojiUrl}
                      hint
                    />
                    <span className="min-w-0 truncate text-body-sm">
                      {status.text}
                    </span>
                  </>
                ) : (
                  <>
                    <MenuIcon>
                      <SmileyIcon size={16} aria-hidden="true" />
                    </MenuIcon>
                    {activeIntl().formatMessage(copy.setStatus)}
                  </>
                )}
              </MenuItem>
            </div>
          )}
          {session?.statuses && !session.statuses.writable && (
            <p
              id={statusUnavailable}
              className="mx-3 my-2 max-w-56 text-body-sm text-muted"
            >
              {activeIntl().formatMessage(copy.statusUnavailable)}
            </p>
          )}
          <MenuSeparator />
          <MenuSubmenu>
            <MenuSubmenuTrigger ref={appearanceTrigger}>
              <MenuIcon>
                <ColorModeIcon size={16} aria-hidden="true" />
              </MenuIcon>
              {activeIntl().formatMessage(copy.appearance)}
            </MenuSubmenuTrigger>
            <MenuSubmenuPopup
              aria-label={activeIntl().formatMessage(copy.appearance)}
              finalFocus={appearanceTrigger}
            >
              <MenuRadioGroup
                value={preference}
                onValueChange={(value) => {
                  if (
                    value === "light" ||
                    value === "dark" ||
                    value === "system"
                  )
                    appearance.setMode(value);
                }}
              >
                {(["light", "dark", "system"] as const).map((value) => {
                  const { label, Icon } = colorModes[value];
                  return (
                    <MenuRadioItem
                      key={value}
                      value={value}
                      closeOnClick={false}
                    >
                      <MenuIcon>
                        <Icon size={16} aria-hidden="true" />
                      </MenuIcon>
                      {activeIntl().formatMessage(label)}
                    </MenuRadioItem>
                  );
                })}
              </MenuRadioGroup>
              {appearanceError && (
                <MenuNote role="alert">{appearanceError}</MenuNote>
              )}
            </MenuSubmenuPopup>
          </MenuSubmenu>
          <PluginUpdatesMenu
            recommendations={pluginRecommendations}
            returnFocus={() => profileTrigger.current}
            onManage={() => {
              handoff.current = true;
              onSettings("plugins");
            }}
          />
          {actions
            .filter((action) => action.placement === "before-settings")
            .map(renderAction)}
          <MenuItem
            aria-current={settingsSelected ? "page" : undefined}
            onClick={() => {
              handoff.current = true;
              onSettings();
            }}
          >
            <MenuIcon>
              <GearIcon aria-hidden="true" size={16} />
            </MenuIcon>
            {activeIntl().formatMessage(copy.settings)}
            {settingsSelected && (
              <MenuTrailing>
                <CheckIcon aria-hidden="true" size={14} />
              </MenuTrailing>
            )}
          </MenuItem>
          {actions.some((action) => action.placement !== "before-settings") && (
            <MenuSeparator />
          )}
          {actions
            .filter((action) => action.placement !== "before-settings")
            .map(renderAction)}
        </MenuPopup>
      </MenuRoot>
      {ActionDialog && (
        <ActionDialog
          open
          onOpenChange={(open) => {
            if (!open) setSelectedAction(null);
          }}
        />
      )}
      {statusEditor.editor && session && connection.scope && (
        <StatusEditor
          session={session}
          scope={connection.scope}
          current={statusEditor.editor.current}
          viewer={statusEditor.editor.viewer}
          close={statusEditor.close}
          finalFocus={profileTrigger}
        />
      )}
    </>
  );
}
