import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

/** Words the search palette shares between its result groups and its chrome. */
const messages = plain(
  defineMessages({
    agents: { id: "shell.search.group.agents", defaultMessage: "Agents" },
    chats: { id: "shell.search.group.chats", defaultMessage: "Chats" },
    channels: { id: "shell.search.group.channels", defaultMessage: "Channels" },
    people: { id: "shell.search.group.people", defaultMessage: "People" },
    pages: { id: "shell.search.group.pages", defaultMessage: "Pages" },
    messages: { id: "shell.search.group.messages", defaultMessage: "Messages" },
    dates: { id: "shell.search.group.dates", defaultMessage: "Dates" },
    recents: { id: "shell.search.group.recents", defaultMessage: "Recents" },
    unread: { id: "shell.search.group.unread", defaultMessage: "Unread" },
    directMessages: {
      id: "shell.search.group.directMessages",
      defaultMessage: "Direct messages",
    },
    topResults: {
      id: "shell.search.group.topResults",
      defaultMessage: "Top results",
    },
    filters: { id: "shell.search.group.filters", defaultMessage: "Filters" },
    searchColmenis: {
      id: "shell.search.label",
      defaultMessage: "Search Colmenis",
    },
    search: { id: "shell.search.placeholder", defaultMessage: "Search" },
    searchThisConversation: {
      id: "shell.search.label.conversationShared",
      defaultMessage: "Search this conversation",
    },
    mostRelevant: {
      id: "shell.search.sort.relevantShared",
      defaultMessage: "Most relevant",
    },
  }),
);

/** A shared search word in the active language. */
export const searchWord = (key: keyof typeof messages) =>
  activeIntl().formatMessage(messages[key]);
