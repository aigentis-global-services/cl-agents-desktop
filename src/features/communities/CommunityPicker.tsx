import {
  type CollisionDetection,
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  createContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import {
  BuildingIcon,
  GlobeIcon,
  PlusIcon,
  UsersPlusIcon,
} from "../../shared/design-system/icons/index";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import type { SettingsCards } from "../settings/service";
import type { OpenTarget } from "../navigation/targets";
import { communityFromScope } from "../relay/gifs";
import { useRelayConnection } from "../relay/react";
import type { Communities, Membership } from "./service";
import {
  departCommunity,
  departedText,
  departureFailureText,
  type Departure,
  type DepartureIntent,
  leaveUnsettled,
} from "./departure";
import { CommunityDialog, type JoinReports } from "./CommunityDialog";
import type { FederatedIdentity } from "../federated-identity/service";
import type { JoinRequest } from "./invite-intent";
import { CommunityPickerItem, MEMBERSHIP_SECTION } from "./CommunityPickerItem";
import { communityDestination } from "./destination";
import { SharedChannelsSection } from "../channel-links/SharedChannelsSection";
import {
  hiddenByScope,
  NO_SCOPE_STATE,
  type CommunityScopesService,
} from "./scopes";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPopup,
} from "../../shared/design-system/ui/Popover";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import styles from "./Communities.module.css";
import {
  communityName,
  communityDefaultName,
  communityActionLabel,
} from "./names";
import { useCommunityRole } from "./useCommunityRole";
import type {
  CommunityUnread,
  CommunityUnreads,
} from "../notifications/community-unread";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    nav: { id: "onboarding.picker.nav", defaultMessage: "Communities" },
    personal: {
      id: "onboarding.picker.personal",
      defaultMessage: "Personal space",
    },
    switcher: {
      id: "onboarding.picker.switcher",
      defaultMessage:
        "Community switcher: {current}{elsewhere, select, true {, unread in other communities} other {}}",
    },
    switchCommunity: {
      id: "onboarding.picker.switchCommunity",
      defaultMessage: "Switch community",
    },
    join: { id: "onboarding.picker.join", defaultMessage: "Join a community" },
    create: {
      id: "onboarding.picker.create",
      defaultMessage: "Create community",
    },
    leaveTitle: {
      id: "onboarding.picker.leaveTitle",
      defaultMessage: "Leave {name}?",
    },
    leaveFailedTitle: {
      id: "onboarding.picker.leaveFailedTitle",
      defaultMessage: "Couldn’t leave {name}",
    },
    leaveDescription: {
      id: "onboarding.picker.leaveDescription",
      defaultMessage:
        "This sends a leave request to the community’s relay, then removes {name} from this device along with its saved drafts and reading positions. Rejoining may need a new invite.",
    },
    removeDescription: {
      id: "onboarding.picker.removeDescription",
      defaultMessage:
        "Its relay didn’t confirm the leave, so you may still be a member. You can remove {name} from this device instead, along with its saved drafts and reading positions. This doesn’t change your membership.",
    },
    cancel: { id: "onboarding.picker.cancel", defaultMessage: "Cancel" },
    leave: { id: "onboarding.picker.leave", defaultMessage: "Leave community" },
    removeDevice: {
      id: "onboarding.picker.removeDevice",
      defaultMessage: "Remove from this device",
    },
    shownAs: {
      id: "onboarding.picker.shownAs",
      defaultMessage: "Shown as {name} on this device",
    },
  }),
);

const noUnreads: ReadonlyMap<string, CommunityUnread> = new Map();

const noSubscription = () => () => {};

// A click must still select the row; only a deliberate pull starts a move.
// useSensor memoizes on this object, so it is not an inline literal.
const pointerSensorOptions = { activationConstraint: { distance: 6 } };

/** Opens the shell's community switcher from a page. Absent where the shell
 * doesn't mount the switcher. */
export const OpenCommunitySwitcher = createContext<(() => void) | undefined>(
  undefined,
);

/** A host that opens the switcher from elsewhere owns its open state, so it
 * passes both props; otherwise the picker keeps the state itself. */
type SwitcherState =
  | { open: boolean; onOpenChange: (open: boolean) => void }
  | { open?: undefined; onOpenChange?: undefined };

/** Shell navigation only: selecting a community remains owned by Communities. */
export function CommunityPicker({
  communities,
  unreads,
  federatedIdentity,
  invite,
  joinVisit,
  onJoin,
  joinReports,
  onInviteClose,
  onSelect,
  onOpenTarget,
  settingsCards,
  scopes,
  open,
  onOpenChange,
}: {
  communities: Communities;
  /** Badges communities other than the selected one; absent shows none. */
  unreads?:
    | Pick<CommunityUnreads, "snapshot" | "subscribe" | "session">
    | undefined;
  federatedIdentity?: FederatedIdentity | undefined;
  invite?: (JoinRequest & { requestId: string }) | undefined;
  /** An open join visit with no address yet: the manual Join a community. */
  joinVisit?: string | undefined;
  /** Opens Join a community as a navigation visit; without it, local state. */
  onJoin?: (() => void) | undefined;
  /** The open join dialog's reports to the app: writes and the typed address. */
  joinReports?: JoinReports | undefined;
  onInviteClose?: ((requestId: string) => void) | undefined;
  settingsCards?: Pick<SettingsCards, "subscribe" | "has"> | undefined;
  /** A plugin's scope narrows the list, such as to one organization. */
  scopes?: Pick<CommunityScopesService, "snapshot" | "subscribe"> | undefined;
  onSelect?: ((id: string | null) => void) | undefined;
  /** Menu destinations (Invites, hosting) open through the host's navigation. */
  onOpenTarget?: ((target: OpenTarget) => void) | undefined;
} & SwitcherState) {
  const [localOpen, setLocalOpen] = useState(false);
  const switcherOpen = open ?? localOpen;
  const setSwitcherOpen = onOpenChange ?? setLocalOpen;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [joiningHere, setJoining] = useState(false);
  const joining = joiningHere || !!joinVisit;
  const navigated = useRef(false);
  // However it opened, a fresh switcher returns focus to its trigger until a
  // choice navigates.
  useLayoutEffect(() => {
    if (switcherOpen) navigated.current = false;
  }, [switcherOpen]);
  const wasJoining = useRef(false);
  useEffect(() => {
    if (wasJoining.current && !joining) triggerRef.current?.focus();
    wasJoining.current = joining;
  }, [joining]);
  // The confirm dialog belongs to the picker so it outlives the item it removes.
  const [leaving, setLeaving] = useState<{
    membership: Membership;
    intent: DepartureIntent;
    pending: boolean;
  } | null>(null);
  const wasLeaving = useRef<Membership | null>(null);
  const notify = useToastNotification();
  const client = useSyncExternalStore(
    communities.subscribe,
    communities.snapshot,
  );
  useEffect(() => {
    // The picker closes before confirmation. Its surviving trigger owns
    // return focus whether the community was retained or removed.
    if (wasLeaving.current && !leaving) triggerRef.current?.focus();
    wasLeaving.current = leaving?.membership ?? null;
  }, [leaving]);
  // The compatibility reader follows selection, so this is only ever the
  // selected community's session; inactive communities stay unacquired.
  const connection = useRelayConnection(communities.relay);
  const selectedOrigin = client.selected
    ? communityDestination(client.selected).url
    : null;
  const session =
    connection.status === "ready" &&
    connection.scope &&
    communityFromScope(connection.scope) === selectedOrigin
      ? connection.session
      : undefined;
  // Roles come from the relay-signed roster, as the Membership card derives
  // them, verified against the authority the selected session already holds
  // rather than a second session contract request. Skip the read where no
  // item could use it.
  const membershipAvailable = useSyncExternalStore(
    settingsCards?.subscribe ?? noSubscription,
    // Registration is not authorization: the picker refreshes the role on menu
    // open even if Settings last cached a non-admin role.
    () => settingsCards?.has(MEMBERSHIP_SECTION) ?? false,
  );
  const hostedAvailable = useSyncExternalStore(
    settingsCards?.subscribe ?? noSubscription,
    () => settingsCards?.has("block.builderlab/login") ?? false,
  );
  const invites = !!onOpenTarget && membershipAvailable;
  const role = useCommunityRole(invites ? session : undefined, client.viewer);
  useEffect(() => communities.retainPresentation(), [communities]);
  const select = (id: string | null) => {
    setSwitcherOpen(false);
    if (onSelect) onSelect(id);
    else communities.select(id);
  };
  const sensors = useSensors(useSensor(PointerSensor, pointerSensorOptions));
  const popupRef = useRef<HTMLDivElement>(null);
  // A row scrolled out of the switcher keeps its bounds past the edge. Only a
  // pointer inside the switcher is over a row that shows.
  const shownRows = useCallback<CollisionDetection>((args) => {
    const pointer = args.pointerCoordinates;
    const shown = popupRef.current?.getBoundingClientRect();
    return pointer &&
      shown &&
      pointer.x >= shown.left &&
      pointer.x <= shown.right &&
      pointer.y >= shown.top &&
      pointer.y <= shown.bottom
      ? pointerWithin(args)
      : [];
  }, []);
  const [draggingId, setDragging] = useState<string>();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const offeringRemoval = leaving?.intent === "remove" && !leaving.pending;
  useLayoutEffect(() => {
    // The confirm button kept focus through the failed leave; a repeated
    // Enter must not remove the community without a fresh choice, so focus
    // moves before the browser handles another key.
    if (offeringRemoval) cancelRef.current?.focus();
  }, [offeringRemoval]);
  /** A leave publishes first; the device forgets the community only once the
   * relay has released the membership, reports it never held one, or refuses
   * the viewer as banned. If the relay never settles it, for example because
   * its domain no longer resolves, the dialog offers to remove the community
   * from this device instead, which needs no relay. */
  const depart = async () => {
    if (!leaving || leaving.pending) return;
    const { membership, intent } = leaving;
    setLeaving({ membership, intent, pending: true });
    let result: Departure;
    try {
      result = await departCommunity(communities, membership, intent);
    } catch (error) {
      if (intent === "leave" && leaveUnsettled(error)) {
        setLeaving({ membership, intent: "remove", pending: false });
        return;
      }
      notify(
        departureFailureText(communityActionLabel(membership), intent, error),
        "error",
      );
      setLeaving(null);
      return;
    }
    // The community is gone from this device whatever happens next, so only
    // the service call above may read as a cleanup failure.
    if (result.wasSelected) {
      // The service already fell back to Personal space. Telling the host too
      // gives the departure the same navigation and ingress recovery as
      // clicking Personal space, instead of a page scoped to a gone community.
      try {
        onSelect?.(null);
      } catch (error) {
        // A host that cannot navigate is the host's failure, not the device's.
        console.error(
          `Couldn't select Personal space after removing ${communityName(membership)}`,
          error,
        );
      }
    }
    notify(...departedText(communityActionLabel(membership), result));
    setLeaving(null);
  };
  const intl = activeIntl();
  const scope = useSyncExternalStore(
    scopes?.subscribe ?? noSubscription,
    () => scopes?.snapshot()[0],
  );
  const scopeState = useSyncExternalStore(
    scope?.subscribe ?? noSubscription,
    () => scope?.state() ?? NO_SCOPE_STATE,
  );
  const shown = client.memberships.filter(
    (membership) => !hiddenByScope(scopeState, membership.id),
  );
  // Choosing another option may hide the community in view; the person lands
  // on the option's own community rather than on one it no longer lists.
  const chooseScope = (optionId: string) => {
    if (!scope) return;
    const origin = scope.select(optionId);
    const current = client.memberships.find(
      (membership) => membership.id === client.selected,
    );
    if (!current || !hiddenByScope(scope.state(), current.id)) return;
    const next =
      origin &&
      client.memberships.find((membership) => {
        try {
          return communityDestination(membership.id).url === origin;
        } catch {
          return false;
        }
      });
    if (next) select(next.id);
  };
  const active = client.memberships.find(
    (membership) => membership.id === client.selected,
  );
  const dragging = client.memberships.find(
    (membership) => membership.id === draggingId,
  );
  const unread = useSyncExternalStore(
    unreads?.subscribe ?? noSubscription,
    () => unreads?.snapshot() ?? noUnreads,
  );
  const elsewhere = client.memberships.some(
    (membership) =>
      membership.id !== client.selected && unread.get(membership.id)?.unread,
  );
  return (
    <>
      <nav
        aria-label={intl.formatMessage(messages.nav)}
        className={styles.picker}
      >
        <PopoverRoot
          open={switcherOpen}
          onOpenChange={(next, details) => {
            // Mid-pull, Escape belongs to the move: it reaches the sensor,
            // which cancels, and the switcher stays open under the pointer.
            if (draggingId && !next) details.allowPropagation();
            else setSwitcherOpen(next);
          }}
        >
          <PopoverTrigger
            render={
              <IconButton
                ref={triggerRef}
                size="md"
                variant="avatar"
                shape="round"
                aria-label={intl.formatMessage(messages.switcher, {
                  current: active
                    ? communityName(active)
                    : client.memberships.length === 0
                      ? intl.formatMessage(messages.nav)
                      : intl.formatMessage(messages.personal),
                  elsewhere: String(elsewhere),
                })}
                title={
                  active
                    ? communityName(active)
                    : client.memberships.length === 0
                      ? intl.formatMessage(messages.nav)
                      : intl.formatMessage(messages.personal)
                }
                icon={
                  <span className={styles.trigger}>
                    {active ? (
                      <Avatar
                        size="small"
                        shape="squircle"
                        alt=""
                        fallback={communityName(active)}
                        src={active.publishedIcon ?? active.icon}
                      />
                    ) : (
                      <GlobeIcon size={22} aria-hidden="true" />
                    )}
                    {elsewhere && (
                      <span className={styles.triggerDot} aria-hidden="true" />
                    )}
                  </span>
                }
              />
            }
          />
          <PopoverPopup
            ref={popupRef}
            aria-label={intl.formatMessage(messages.switchCommunity)}
            onKeyDown={(event) => {
              if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key))
                return;
              const rows = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  "button:not([disabled])",
                ),
              );
              const index = rows.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              event.preventDefault();
              const next =
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? rows.length - 1
                    : (index +
                        (event.key === "ArrowDown" ? 1 : -1) +
                        rows.length) %
                      rows.length;
              rows[next]?.focus();
            }}
            side="right"
            align="end"
            padding="list"
            finalFocus={() =>
              joining || leaving
                ? false
                : navigated.current
                  ? document.getElementById("main-content")
                  : triggerRef.current
            }
          >
            {scope && scopeState.options.length > 1 && (
              <section aria-label={scope.label} className="grid">
                <p className="m-0 px-3 py-1 text-caption text-subtle">
                  {scope.label}
                </p>
                {scopeState.options.map((option) => (
                  <NavigationItem
                    key={option.id}
                    label={option.label}
                    selected={scopeState.selected === option.id}
                    aria-current={
                      scopeState.selected === option.id ? "true" : undefined
                    }
                    icon={<BuildingIcon size={20} />}
                    onClick={() => chooseScope(option.id)}
                  />
                ))}
              </section>
            )}
            <NavigationItem
              label={intl.formatMessage(messages.personal)}
              selected={client.selected === null}
              aria-current={client.selected === null ? "true" : undefined}
              icon={<GlobeIcon size={20} />}
              onClick={() => select(null)}
            />
            <DndContext
              sensors={sensors}
              collisionDetection={shownRows}
              // Drag announcements live outside the switcher, as the sidebar's do.
              accessibility={{ container: document.body }}
              onDragStart={({ active }) => setDragging(String(active.id))}
              onDragCancel={() => setDragging(undefined)}
              onDragEnd={({ active, over }) => {
                setDragging(undefined);
                if (over)
                  communities.reorder(String(active.id), String(over.id));
              }}
            >
              {shown.map((membership, index, all) => {
                const selected = client.selected === membership.id;
                const previous = all[index - 1];
                const next = all[index + 1];
                return (
                  <CommunityPickerItem
                    key={membership.id}
                    membership={membership}
                    index={index}
                    move={
                      all.length > 1
                        ? {
                            up:
                              previous &&
                              (() =>
                                communities.reorder(
                                  membership.id,
                                  previous.id,
                                )),
                            down:
                              next &&
                              (() =>
                                communities.reorder(membership.id, next.id)),
                          }
                        : undefined
                    }
                    icon={membership.publishedIcon ?? membership.icon}
                    selected={selected}
                    viewer={client.viewer}
                    session={
                      selected ? session : unreads?.session(membership.id)
                    }
                    unread={selected ? undefined : unread.get(membership.id)}
                    manager={selected && invites && role.manager}
                    leaving={
                      leaving?.membership.id === membership.id &&
                      leaving.pending
                    }
                    onSelect={select}
                    onOpenTarget={
                      onOpenTarget
                        ? (target) => {
                            navigated.current = true;
                            setSwitcherOpen(false);
                            onOpenTarget(target);
                          }
                        : undefined
                    }
                    // Roles can change while the app runs; opening the selected
                    // community's menu re-reads the roster it gates on.
                    onMenuOpen={selected && invites ? role.refresh : undefined}
                    onLeave={(target) => {
                      setSwitcherOpen(false);
                      setLeaving({
                        membership: target,
                        intent: "leave",
                        pending: false,
                      });
                    }}
                  />
                );
              })}
              {createPortal(
                // The popover is transformed, which would anchor a fixed
                // preview to it, so the preview sits on the body, above it.
                // The move relocates the row; nothing remains to settle onto.
                <DragOverlay
                  dropAnimation={null}
                  style={{ zIndex: "var(--layer-tooltip)" }}
                >
                  {dragging && (
                    <div className={styles.dragOverlay}>
                      <Avatar
                        size="small"
                        shape="squircle"
                        alt=""
                        fallback={communityName(dragging)}
                        src={dragging.publishedIcon ?? dragging.icon}
                      />
                      <span>{communityName(dragging)}</span>
                    </div>
                  )}
                </DragOverlay>,
                document.body,
              )}
            </DndContext>
            <SharedChannelsSection
              memberships={client.memberships}
              viewer={client.viewer}
              onOpen={
                onOpenTarget &&
                ((target) => {
                  setSwitcherOpen(false);
                  navigated.current = true;
                  onOpenTarget(target);
                })
              }
              onJoin={() => setSwitcherOpen(false)}
            />
            <NavigationItem
              label={intl.formatMessage(messages.join)}
              icon={<UsersPlusIcon size={20} />}
              onClick={() => {
                setSwitcherOpen(false);
                if (onJoin) onJoin();
                else setJoining(true);
              }}
            />
            {onOpenTarget && hostedAvailable && (
              <NavigationItem
                label={intl.formatMessage(messages.create)}
                icon={<PlusIcon size={20} />}
                onClick={() => {
                  navigated.current = true;
                  setSwitcherOpen(false);
                  onOpenTarget({
                    version: 1,
                    kind: "settings",
                    section: "block.builderlab/login",
                    route: { version: 1, params: "create-community" },
                  });
                }}
              />
            )}
          </PopoverPopup>
        </PopoverRoot>
      </nav>
      {(joining || invite) && (
        <CommunityDialog
          key={invite ? invite.requestId : (joinVisit ?? "manual")}
          communities={communities}
          federatedIdentity={federatedIdentity}
          mode="join"
          invite={invite}
          {...joinReports}
          submittedDestination={invite?.submitted === true}
          onJoined={(id) => select(id)}
          close={() => {
            setJoining(false);
            const visit = invite?.requestId ?? joinVisit;
            if (visit) onInviteClose?.(visit);
          }}
        />
      )}
      {leaving && (
        <AlertDialog
          title={
            leaving.intent === "leave"
              ? intl.formatMessage(messages.leaveTitle, {
                  name: communityDefaultName(leaving.membership),
                })
              : intl.formatMessage(messages.leaveFailedTitle, {
                  name: communityDefaultName(leaving.membership),
                })
          }
          description={
            leaving.intent === "leave"
              ? intl.formatMessage(messages.leaveDescription, {
                  name: communityDefaultName(leaving.membership),
                })
              : intl.formatMessage(messages.removeDescription, {
                  name: communityDefaultName(leaving.membership),
                })
          }
          pending={leaving.pending}
          onClose={() => setLeaving(null)}
          // The picker's own effect places focus once the dialog is gone.
          finalFocus={false}
          actions={
            <>
              <Button
                ref={cancelRef}
                disabled={leaving.pending}
                onClick={() => setLeaving(null)}
              >
                {intl.formatMessage(messages.cancel)}
              </Button>
              <Button
                variant={
                  leaving.intent === "leave" ? "destructive" : "prominent"
                }
                loading={leaving.pending}
                onClick={() => void depart()}
              >
                {leaving.intent === "leave"
                  ? intl.formatMessage(messages.leave)
                  : intl.formatMessage(messages.removeDevice)}
              </Button>
            </>
          }
        >
          <div className="min-w-0 space-y-2 text-body-sm">
            {leaving.membership.localName &&
              leaving.membership.localName !==
                communityDefaultName(leaving.membership) && (
                <p className="text-muted">
                  {intl.formatMessage(messages.shownAs, {
                    name: leaving.membership.localName,
                  })}
                </p>
              )}
            <p className="break-all">
              {communityDestination(leaving.membership.id).url}
            </p>
          </div>
        </AlertDialog>
      )}
    </>
  );
}
