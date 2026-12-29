import { type MessageDescriptor, defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

/** The text of this area (ids `channelNavigation.*`). */
export const m = plain(
  defineMessages({
    "boundary.failed": {
      id: "channelNavigation.boundary.failed",
      defaultMessage: "Conversations couldn’t open.",
    },
    "boundary.retry": {
      id: "channelNavigation.boundary.retry",
      defaultMessage: "Retry sidebar",
    },
    "common.actionFailed": {
      id: "channelNavigation.common.actionFailed",
      defaultMessage: "The action could not run.",
    },
    "common.actionsFor": {
      id: "channelNavigation.common.actionsFor",
      defaultMessage: "Actions for {name}",
    },
    "common.dismiss": {
      id: "channelNavigation.common.dismiss",
      defaultMessage: "Dismiss",
    },
    "common.newTask": {
      id: "channelNavigation.common.newTask",
      defaultMessage: "New task",
    },
    "common.retry": {
      id: "channelNavigation.common.retry",
      defaultMessage: "Retry",
    },
    "common.sidebar": {
      id: "channelNavigation.common.sidebar",
      defaultMessage: "Sidebar",
    },
    "contribution.actionFailed": {
      id: "channelNavigation.contribution.actionFailed",
      defaultMessage: "This sidebar action couldn’t finish.",
    },
    "contribution.unavailable": {
      id: "channelNavigation.contribution.unavailable",
      defaultMessage:
        "{title} is unavailable. Other sidebar sections remain available.",
    },
    "dnd.addToNew": {
      id: "channelNavigation.dnd.addToNew",
      defaultMessage: "Add to new workspace",
    },
    "mute.failedTitle": {
      id: "channelNavigation.mute.failedTitle",
      defaultMessage:
        "Couldn’t {muted, select, yes {mute} other {unmute}} {name}",
    },
    "mute.tryAgain": {
      id: "channelNavigation.mute.tryAgain",
      defaultMessage: "Please try again.",
    },
    "region.newTaskIn": {
      id: "channelNavigation.region.newTaskIn",
      defaultMessage: "New task in {name}",
    },
    "sidebar.resize": {
      id: "channelNavigation.sidebar.resize",
      defaultMessage: "Resize sidebar",
    },
    "solo.managedBy": {
      id: "channelNavigation.solo.managedBy",
      defaultMessage: "This chat is managed by {title}.",
    },
    "solo.pluginChats": {
      id: "channelNavigation.solo.pluginChats",
      defaultMessage: "Plugin chats",
    },
    "solo.selectionNotReady": {
      id: "channelNavigation.solo.selectionNotReady",
      defaultMessage: "Workspace selection is not ready. Try again.",
    },
    "sources.inventoryFailed": {
      id: "channelNavigation.sources.inventoryFailed",
      defaultMessage: "Conversations couldn’t open.",
    },
    "sources.optionalUnavailable": {
      id: "channelNavigation.sources.optionalUnavailable",
      defaultMessage:
        "This optional control is unavailable. Other settings and channel recovery remain available.",
    },
    "sources.retrySidebar": {
      id: "channelNavigation.sources.retrySidebar",
      defaultMessage: "Retry sidebar",
    },
    "sources.retryTitle": {
      id: "channelNavigation.sources.retryTitle",
      defaultMessage: "Retry {title}",
    },
    "workspace.newTaskIn": {
      id: "channelNavigation.workspace.newTaskIn",
      defaultMessage: "New task in {name}",
    },
    "workspace.toggle": {
      id: "channelNavigation.workspace.toggle",
      defaultMessage:
        "{open, select, yes {Hide} other {Show}} tasks and chats in {title}",
    },
    "workspace.unfiled": {
      id: "channelNavigation.workspace.unfiled",
      defaultMessage: "Unfiled",
    },
  }),
);

/** The message in the language of the UI now. */
export const t = (
  descriptor: MessageDescriptor,
  values?: Record<string, string | number | boolean | null | undefined | Date>,
): string => activeIntl().formatMessage(descriptor, values);
