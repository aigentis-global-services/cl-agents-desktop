import type { PluginModule } from "../../plugins/api";
import { InboxBadge } from "./InboxBadge";
import { InboxPage } from "./InboxPage";
import { InboxPreview } from "./InboxPreview";
import { inboxRouteTarget, isInboxRoute, type InboxRoute } from "./route";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    activity: { id: "inbox.activity", defaultMessage: "Activity" },
    openUnread: {
      id: "inbox.openUnread",
      defaultMessage: "Open unread in Activity",
    },
    openThreads: {
      id: "inbox.openThreads",
      defaultMessage: "Open threads in Activity",
    },
    openMentions: {
      id: "inbox.openMentions",
      defaultMessage: "Open mentions in Activity",
    },
    openDms: { id: "inbox.openDms", defaultMessage: "Open DMs in Activity" },
  }),
);

export const inject = [
  "pages",
  "relay",
  "navigation",
  "conversation",
  "panels",
  "shortcuts",
];
export const apply: PluginModule["apply"] = (ctx) => {
  const relay = ctx.relay;
  const navigator = ctx.navigation;
  // Slack's chords for jumping to a filtered Activity view, including from the composer.
  const open = (
    id: string,
    title: string,
    key: string,
    order: number,
    params: InboxRoute,
  ) =>
    ctx.shortcuts.register({
      id,
      title,
      binding: { key, mod: true, shift: true },
      order,
      allowInEditable: true,
      run: () => {
        void navigator.open(inboxRouteTarget(params));
      },
    });
  open(
    "open-unread",
    activeIntl().formatMessage(messages.openUnread),
    "a",
    20,
    {
      activity: "all",
      attention: "unread",
    },
  );
  open(
    "open-threads",
    activeIntl().formatMessage(messages.openThreads),
    "t",
    30,
    {
      activity: "threads",
    },
  );
  open(
    "open-mentions",
    activeIntl().formatMessage(messages.openMentions),
    "m",
    40,
    {
      activity: "mentions",
    },
  );
  open("open-dms", activeIntl().formatMessage(messages.openDms), "k", 50, {
    activity: "dms",
  });
  ctx.pages.register({
    id: "inbox",
    title: activeIntl().formatMessage(messages.activity),
    layout: "workspace",
    primary: true,
    route: { version: 1, validate: isInboxRoute },
    badge: () => <InboxBadge relay={relay} />,
    component: ({ navigation }) => (
      <InboxPage
        relay={relay}
        navigator={navigator}
        tabs={ctx.conversation.ui.Tabs}
        navigation={navigation}
      />
    ),
    preview: ({ close }) => (
      <InboxPreview relay={relay} navigator={navigator} close={close} />
    ),
  });
};
