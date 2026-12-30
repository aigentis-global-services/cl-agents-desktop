import { useDndMonitor, useDraggable, useDroppable } from "@dnd-kit/core";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import type { OpenTarget } from "../navigation/targets";
import type { UnreadCapability } from "../relay/unread";
import type { CommunityUnread } from "../notifications/community-unread";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChecksIcon,
  LinkIcon,
  SignOutIcon,
  TicketIcon,
} from "../../shared/design-system/icons/index";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import { CountBadge } from "../../shared/design-system/ui/CountBadge";
import {
  ContextMenuRoot,
  ContextMenuTrigger,
  MenuIcon,
  MenuItem,
  MenuNote,
  MenuPopup,
  MenuSeparator,
} from "../../shared/design-system/ui/Menu";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import { communityDestination } from "./destination";
import { communityName } from "./names";
import type { Membership } from "./service";
import styles from "./Communities.module.css";
import { writeClipboardText } from "../../shared/clipboard";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    marked: {
      id: "onboarding.pickerItem.marked",
      defaultMessage: "Marked all as read.",
    },
    markFailed: {
      id: "onboarding.pickerItem.markFailed",
      defaultMessage: "Couldn’t mark everything as read.",
    },
    urlCopied: {
      id: "onboarding.pickerItem.urlCopied",
      defaultMessage: "Community URL copied.",
    },
    urlCopyFailed: {
      id: "onboarding.pickerItem.urlCopyFailed",
      defaultMessage: "Couldn’t copy the community URL.",
    },
    switchTo: {
      id: "onboarding.pickerItem.switchTo",
      defaultMessage:
        "Switch to {name}{state, select, attention {, {count, plural, one {# item needs} other {# items need}} you} unread {, unread} other {}}",
    },
    needsYou: {
      id: "onboarding.pickerItem.needsYou",
      defaultMessage:
        "{count, plural, one {# item needs} other {# items need}} you",
    },
    actionsFor: {
      id: "onboarding.pickerItem.actionsFor",
      defaultMessage: "Actions for {name}",
    },
    moveUp: { id: "onboarding.pickerItem.moveUp", defaultMessage: "Move up" },
    moveDown: {
      id: "onboarding.pickerItem.moveDown",
      defaultMessage: "Move down",
    },
    copyUrl: {
      id: "onboarding.pickerItem.copyUrl",
      defaultMessage: "Copy community URL",
    },
    invite: {
      id: "onboarding.pickerItem.invite",
      defaultMessage: "Invite to community",
    },
    leaving: {
      id: "onboarding.pickerItem.leaving",
      defaultMessage: "Leaving…",
    },
    leave: {
      id: "onboarding.pickerItem.leave",
      defaultMessage: "Leave community",
    },
    waiting: {
      id: "onboarding.pickerItem.waiting",
      defaultMessage: "Waiting for {name} to connect.",
    },
    openFirst: {
      id: "onboarding.pickerItem.openFirst",
      defaultMessage: "Open {name} to mark it as read.",
    },
    noSync: {
      id: "onboarding.pickerItem.noSync",
      defaultMessage: "Read state can’t sync on this connection.",
    },
    markAll: {
      id: "onboarding.pickerItem.markAll",
      defaultMessage: "Mark all as read",
    },
  }),
);

/** The bundled moderation plugin's Membership card, addressed by contribution key. */
export const MEMBERSHIP_SECTION = "colmenis.moderation/membership";

/** A community the menu can act on through its own ready session: the
 * selected one's, or the one behind an inactive community's known unread. No
 * item here ever acquires a session. */
export type CommunitySession = {
  unread: Pick<
    UnreadCapability,
    "sync" | "subscribeSync" | "markAllChannelsRead"
  >;
};

const noSubscription = () => () => {};

/** Marks every conversation read and reports the outcome in a toast. Shared by
 * the menu item and the Shift+Escape shortcut. */
export function markAllRead(
  unread: Pick<UnreadCapability, "markAllChannelsRead">,
  notify: ReturnType<typeof useToastNotification>,
) {
  const intl = activeIntl();
  return unread.markAllChannelsRead().then(
    () => notify(intl.formatMessage(messages.marked), "success"),
    () => notify(intl.formatMessage(messages.markFailed), "error"),
  );
}

/** One picker row and its context menu. Selection stays with the picker. */
export function CommunityPickerItem({
  membership,
  index,
  move,
  icon,
  selected,
  viewer,
  session,
  unread,
  manager,
  leaving,
  onSelect,
  onOpenTarget,
  onMenuOpen,
  onLeave,
}: {
  membership: Membership;
  /** Its place among the communities, for the side a drop lands on. */
  index: number;
  /** The keyboard path for a drag; absent when there is nothing to reorder. */
  move:
    | { up: (() => void) | undefined; down: (() => void) | undefined }
    | undefined;
  icon: string | undefined;
  selected: boolean;
  viewer: string | undefined;
  /** This community's ready session, if the app already holds one. */
  session: CommunitySession | undefined;
  /** This community's unread, once known; never the selected community's. */
  unread?: CommunityUnread | undefined;
  /** The viewer is an owner or admin of this community, and this build can mint invites. */
  manager: boolean;
  /** A leave request for this community is in flight. */
  leaving: boolean;
  onSelect: (id: string) => void;
  onOpenTarget?: ((target: OpenTarget) => void) | undefined;
  onMenuOpen?: (() => void) | undefined;
  /** Asks the picker to confirm and run a leave; the picker owns the dialog. */
  onLeave: (membership: Membership) => void;
}) {
  // A keyboard open anchors to the picker item; a pointer open leaves the anchor
  // to Base UI's cursor point.
  const [menu, setMenu] = useState<{
    anchor: HTMLElement | undefined;
  } | null>(null);
  const button = useRef<HTMLElement | null>(null);
  const navigated = useRef(false);
  // Outlives `menu`, which is already null when the closing menu asks where
  // focus should go.
  const fromKeyboard = useRef(false);
  useEffect(() => {
    if (menu) fromKeyboard.current = menu.anchor !== undefined;
  }, [menu]);
  // Browsers focus the picker row on a right-click's mousedown, before the
  // contextmenu event opens the menu, so Base UI's own "previous focus" is
  // the button rather than the field the pointer interrupted. Remember that
  // field at pointerdown, ahead of the focus move.
  const interrupted = useRef<HTMLElement | null>(null);
  const rememberInterrupted = (event: PointerEvent<HTMLElement>) => {
    const active = event.currentTarget.ownerDocument.activeElement;
    interrupted.current =
      active instanceof HTMLElement && active !== active.ownerDocument.body
        ? active
        : null;
  };
  // One node is both the row a pull picks up and the place another lands.
  const drag = useDraggable({
    id: membership.id,
    data: { index },
    disabled: !move,
  });
  const drop = useDroppable({ id: membership.id, disabled: !move });
  const { setNodeRef: setDragRef } = drag;
  const { setNodeRef: setDropRef } = drop;
  const row = useCallback(
    (node: HTMLElement | null) => {
      setDragRef(node);
      setDropRef(node);
    },
    [setDragRef, setDropRef],
  );
  const from = drop.active?.data.current?.index;
  // A pull that Escape cancels can still be released over its own row, and
  // the browser then clicks it. That release is not a choice.
  const pulled = useRef(false);
  useDndMonitor({
    onDragStart: ({ active }) => {
      if (active.id === membership.id) pulled.current = true;
    },
  });
  const intl = activeIntl();
  const notify = useToastNotification();
  const name = communityName(membership);
  const origin = communityDestination(membership.id).url;
  const scope = viewer ? { viewer, communityOrigin: origin } : undefined;
  /** Both entry points open here, so the roster refresh runs for each. */
  const openMenu = (anchor?: HTMLElement) => {
    navigated.current = false;
    // Some browsers synthesise a contextmenu event for Shift+F10, which re-enters
    // through Base UI once the keyboard open has rendered: the first anchor
    // wins, and the roster is not read a second time for the same open.
    setMenu((current) => current ?? { anchor });
    if (menu === null) onMenuOpen?.();
  };
  const openFromKeyboard = (event: KeyboardEvent<HTMLElement>) => {
    if (
      event.key === "ContextMenu" ||
      (event.shiftKey && event.key === "F10")
    ) {
      event.preventDefault();
      openMenu(event.currentTarget);
    }
  };
  const open = (target: OpenTarget) => {
    navigated.current = true;
    onOpenTarget?.(target);
  };
  const copy = () =>
    writeClipboardText(origin).then(
      () => notify(intl.formatMessage(messages.urlCopied), "success"),
      () => notify(intl.formatMessage(messages.urlCopyFailed), "error"),
    );
  return (
    <ContextMenuRoot
      open={menu !== null}
      onOpenChange={(next) => {
        if (next) openMenu();
        else setMenu(null);
      }}
    >
      <ContextMenuTrigger
        render={
          <div
            ref={row}
            className={styles.item}
            data-dragging={drag.isDragging || undefined}
            data-drop-edge={
              drop.isOver && from !== undefined && from !== index
                ? from < index
                  ? "after"
                  : "before"
                : undefined
            }
          />
        }
        onKeyDown={openFromKeyboard}
        onPointerDown={(event) => {
          pulled.current = false;
          rememberInterrupted(event);
          drag.listeners?.onPointerDown?.(event);
        }}
      >
        <NavigationItem
          ref={(node) => {
            button.current = node;
          }}
          label={name}
          title={`${name} — ${origin}`}
          aria-label={intl.formatMessage(messages.switchTo, {
            name,
            state: !unread
              ? "none"
              : unread.attention > 0
                ? "attention"
                : unread.unread
                  ? "unread"
                  : "none",
            count: unread?.attention ?? 0,
          })}
          aria-current={selected ? "true" : undefined}
          selected={selected}
          trailing={unread && <UnreadBadge unread={unread} />}
          icon={
            <Avatar
              size="small"
              shape="squircle"
              alt=""
              fallback={name}
              src={icon}
            />
          }
          // Keyboard activation carries no pointer detail and always selects.
          onClick={(event) => {
            if (!pulled.current || event.detail === 0) onSelect(membership.id);
          }}
        />
      </ContextMenuTrigger>
      <MenuPopup
        aria-label={intl.formatMessage(messages.actionsFor, { name })}
        size="compact"
        anchor={menu?.anchor}
        side={menu?.anchor ? "right" : "bottom"}
        finalFocus={() => {
          // Opening Settings hands focus to the page, like the account menu does.
          if (navigated.current) {
            const main = document.getElementById("main-content");
            return main && !main.contains(document.activeElement)
              ? main
              : false;
          }
          // A keyboard open came from the picker, so focus goes back there.
          if (fromKeyboard.current) return button.current ?? false;
          // A pointer open may have interrupted typing elsewhere; that field
          // takes focus back while it is still in the document. With nothing
          // interrupted, Base UI's default lands on the picker row the
          // right-click focused.
          const field = interrupted.current;
          return field?.isConnected ? field : true;
        }}
      >
        <MarkAllReadItem
          name={name}
          selected={selected}
          session={session}
          notify={notify}
        />
        {move && (
          <>
            <MenuSeparator />
            <MenuItem disabled={!move.up} onClick={() => move.up?.()}>
              <MenuIcon>
                <ArrowUpIcon size={14} />
              </MenuIcon>
              {intl.formatMessage(messages.moveUp)}
            </MenuItem>
            <MenuItem disabled={!move.down} onClick={() => move.down?.()}>
              <MenuIcon>
                <ArrowDownIcon size={14} />
              </MenuIcon>
              {intl.formatMessage(messages.moveDown)}
            </MenuItem>
          </>
        )}
        <MenuSeparator />
        <MenuItem onClick={() => void copy()}>
          <MenuIcon>
            <LinkIcon size={14} />
          </MenuIcon>
          {intl.formatMessage(messages.copyUrl)}
        </MenuItem>
        {selected && manager && scope && onOpenTarget && (
          <MenuItem
            onClick={() =>
              open({
                version: 1,
                kind: "settings",
                section: MEMBERSHIP_SECTION,
                scope,
              })
            }
          >
            <MenuIcon>
              <TicketIcon size={14} />
            </MenuIcon>
            {intl.formatMessage(messages.invite)}
          </MenuItem>
        )}
        <MenuSeparator />
        <MenuItem
          tone="danger"
          disabled={leaving}
          onClick={() => {
            if (!leaving) onLeave(membership);
          }}
        >
          <MenuIcon>
            <SignOutIcon size={14} />
          </MenuIcon>
          {intl.formatMessage(leaving ? messages.leaving : messages.leave)}
        </MenuItem>
      </MenuPopup>
    </ContextMenuRoot>
  );
}

/** Items that need you as a count, otherwise a dot for any unread. The row's
 * label speaks it. */
function UnreadBadge({ unread }: { unread: CommunityUnread }) {
  if (unread.attention > 0)
    return (
      <CountBadge
        count={unread.attention}
        label={activeIntl().formatMessage(messages.needsYou, {
          count: unread.attention,
        })}
      />
    );
  return unread.unread ? (
    <span className={styles.unreadDot} aria-hidden="true" />
  ) : null;
}

/** Mounted only while the menu is open, so the read-state subscription is too. */
function MarkAllReadItem({
  name,
  selected,
  session,
  notify,
}: {
  name: string;
  selected: boolean;
  session: CommunitySession | undefined;
  notify: ReturnType<typeof useToastNotification>;
}) {
  const intl = activeIntl();
  const noteId = useId();
  const unread = session?.unread;
  const subscribe = useCallback(
    (listener: () => void) =>
      unread ? unread.subscribeSync(listener) : noSubscription(),
    [unread],
  );
  const capability = useSyncExternalStore(
    subscribe,
    () => unread?.sync().capability,
    () => unread?.sync().capability,
  );
  // Read state is session-bound and validated against the relay snapshot, so an
  // inactive community is marked only through the session its unread came from.
  const reason = !unread
    ? selected
      ? intl.formatMessage(messages.waiting, { name })
      : intl.formatMessage(messages.openFirst, { name })
    : capability !== "frontier-sync"
      ? intl.formatMessage(messages.noSync)
      : undefined;
  return (
    <>
      <MenuItem
        disabled={!!reason}
        aria-describedby={reason ? noteId : undefined}
        onClick={() => {
          if (!unread || reason) return;
          void markAllRead(unread, notify);
        }}
      >
        <MenuIcon>
          <ChecksIcon size={14} />
        </MenuIcon>
        {intl.formatMessage(messages.markAll)}
      </MenuItem>
      {reason && <MenuNote id={noteId}>{reason}</MenuNote>}
    </>
  );
}
