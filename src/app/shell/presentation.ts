import {
  AlarmIcon,
  BellIcon,
  BrowserIcon,
  ChatsCircleIcon,
  NoteIcon,
  GearIcon,
  LightningIcon,
  RobotIcon,
  SendIcon,
} from "../../shared/design-system/icons/index";
import type { RegisteredPage } from "../../features/pages/service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    settings: { id: "shell.presentation.settings", defaultMessage: "Settings" },
    messages: { id: "shell.presentation.messages", defaultMessage: "Messages" },
  }),
);

// Shell-owned presentation keeps plugin content independent of navigation chrome.
// Add page identities here; unknown plugins inherit a consistent layout default.
export const shellPresentation = {
  settings: {
    get label() {
      return activeIntl().formatMessage(copy.settings);
    },
    icon: GearIcon,
    tone: "lavender",
  },
  channels: {
    get label() {
      return activeIntl().formatMessage(copy.messages);
    },
    icon: ChatsCircleIcon,
    tone: "lime",
  },
} as const;

// Navigation order is host policy, never plugin activation timing. Match full
// contribution keys so an external page's local ID cannot claim a bundled slot.
const bundledOrder = [
  "colmenis.channels/channels",
  "colmenis.inbox/inbox",
  "colmenis.drafts-and-sent/drafts-sent",
  "colmenis.reminders/reminders",
  "colmenis.bestie/bestie",
];
const dockOrder = [
  "colmenis.bestie/bestie",
  "colmenis.channels/channels",
  "colmenis.reminders/reminders",
];
export function orderPages(
  pages: readonly RegisteredPage[],
  location: "default" | "dock" = "default",
) {
  const order = location === "dock" ? dockOrder : bundledOrder;
  const rank = (page: RegisteredPage) => {
    const slot = order.indexOf(page.key);
    return slot === -1 ? order.length : slot;
  };
  // A stable order of product names, not display text: explicit English.
  return [...pages].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      pagePresentation(a).label.localeCompare(
        pagePresentation(b).label,
        "en",
      ) ||
      a.key.localeCompare(b.key, "en"),
  );
}

const bundledIcons = new Map<string, typeof BrowserIcon>([
  ["colmenis.inbox/inbox", BellIcon],
  ["colmenis.drafts-and-sent/drafts-sent", SendIcon],
  ["colmenis.reminders/reminders", AlarmIcon],
  ["colmenis.agents/agents", RobotIcon],
  ["colmenis.workflows/workflows", LightningIcon],
  ["colmenis.relay-notes/notes", NoteIcon],
  ["colmenis.docs/docs", NoteIcon],
]);
/** Resolve host navigation policy once, independently of icons and registrations. */
export function pagePlacement(page: RegisteredPage) {
  if (!page.primary) return undefined;
  switch (page.key) {
    // Activity is a row at the top of the Messages sidebar.
    case "colmenis.inbox/inbox":
      return "sidebar";
    case "colmenis.channels/channels":
    case "colmenis.bestie/bestie":
    case "colmenis.reminders/reminders":
    case "colmenis.agents/agents":
    case "colmenis.workflows/workflows":
      return "dock";
    default:
      // `topbar` and `toolbar` predate the dock; both mean it.
      return page.placement === undefined || page.placement === "sidebar"
        ? "sidebar"
        : "dock";
  }
}

/** The app whose navigation lists a destination: the dock selects it and the
 * shell shows its sidebar unless the page supplies its own. Pages listed in
 * the Messages sidebar belong to Messages while it is registered;
 * conversations already select the Messages page. Every other destination,
 * including Settings and unlisted pages, owns itself. */
export function navigationOwner(
  pages: readonly RegisteredPage[],
  selected: string,
) {
  const messages = "colmenis.channels/channels";
  const page = pages.find((page) => page.key === selected);
  return page &&
    (page.conversationNavigation || pagePlacement(page) === "sidebar") &&
    pages.some((page) => page.key === messages)
    ? messages
    : selected;
}

type PagePresentation = Readonly<{
  label: string;
  icon: typeof BrowserIcon;
  tone: string;
  image?: string;
}>;
export function pagePresentation(page: RegisteredPage): PagePresentation {
  if (page.key === "colmenis.channels/channels")
    return shellPresentation.channels;
  const tone = page.layout === "workspace" ? "lime" : "sky";
  const bundledIcon = bundledIcons.get(page.key);
  if (bundledIcon) return { label: page.title, icon: bundledIcon, tone };
  return {
    label: page.title,
    icon: BrowserIcon,
    tone,
    ...(page.icon === undefined ? {} : { image: page.icon }),
  };
}

/** Visibility compatibility for callers of AppShell predating registered sidebar contexts. */
export function legacySidebarAvailable(
  pages: readonly RegisteredPage[],
  selected: string,
) {
  return (
    navigationOwner(pages, selected) === "colmenis.channels/channels" ||
    pages.some((page) => page.key === selected && !!page.sidebar)
  );
}
