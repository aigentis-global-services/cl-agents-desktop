import { type MessageDescriptor, defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

/** The text of this area (ids `channels.*`). */
export const m = plain(
  defineMessages({
    "access.anyoneCommunity": {
      id: "channels.access.anyoneCommunity",
      defaultMessage: "Anyone in the community",
    },
    "access.change": {
      id: "channels.access.change",
      defaultMessage: "Change access",
    },
    "access.changeTitle": {
      id: "channels.access.changeTitle",
      defaultMessage: "Change general access?",
    },
    "access.channel": {
      id: "channels.access.channel",
      defaultMessage: "Channel access",
    },
    "access.channelFor": {
      id: "channels.access.channelFor",
      defaultMessage: "Channel access for {name}",
    },
    "access.chat": {
      id: "channels.access.chat",
      defaultMessage: "Chat access",
    },
    "access.chatFor": {
      id: "channels.access.chatFor",
      defaultMessage: "Chat access for {name}",
    },
    "access.chatKeepAccess": {
      id: "channels.access.chatKeepAccess",
      defaultMessage: "People already in the chat keep their access.",
    },
    "access.chatMembersOnly": {
      id: "channels.access.chatMembersOnly",
      defaultMessage: "Only chat members will have access.",
    },
    "access.checkingCurrent": {
      id: "channels.access.checkingCurrent",
      defaultMessage: "Checking current access…",
    },
    "access.checkingStatus": {
      id: "channels.access.checkingStatus",
      defaultMessage: "Checking save status…",
    },
    "access.currentUnconfirmed": {
      id: "channels.access.currentUnconfirmed",
      defaultMessage: "Current access could not be confirmed.",
    },
    "access.existingKeep": {
      id: "channels.access.existingKeep",
      defaultMessage: "Existing members keep their access.",
    },
    "access.general": {
      id: "channels.access.general",
      defaultMessage: "General access",
    },
    "access.generalHeading": {
      id: "channels.access.generalHeading",
      defaultMessage: "General",
    },
    "access.loading": {
      id: "channels.access.loading",
      defaultMessage: "Loading access…",
    },
    "access.manage": {
      id: "channels.access.manage",
      defaultMessage: "Manage members",
    },
    "access.manageOf": {
      id: "channels.access.manageOf",
      defaultMessage: "Manage members of {name}",
    },
    "access.newCanParticipate": {
      id: "channels.access.newCanParticipate",
      defaultMessage:
        "New people can participate. People already in the {place} keep their access.",
    },
    "access.newCanParticipateShort": {
      id: "channels.access.newCanParticipateShort",
      defaultMessage: "New people can participate.",
    },
    "access.newCanView": {
      id: "channels.access.newCanView",
      defaultMessage: "New people can only view.",
    },
    "access.newUnconfirmed": {
      id: "channels.access.newUnconfirmed",
      defaultMessage: "New people’s access could not be confirmed.",
    },
    "access.newWillBe": {
      id: "channels.access.newWillBe",
      defaultMessage:
        "New people will {mode, select, view {only be able to view} other {be able to participate}}. People already in the {place} keep their access.",
    },
    "access.noSwitchBack": {
      id: "channels.access.noSwitchBack",
      defaultMessage: "You won’t be able to switch back to Public here.",
    },
    "access.onlyAdded": {
      id: "channels.access.onlyAdded",
      defaultMessage: "Only people you add",
    },
    "access.public": {
      id: "channels.access.public",
      defaultMessage: "Public",
    },
    "access.readCommunity": {
      id: "channels.access.readCommunity",
      defaultMessage: "Anyone in the community can read.",
    },
    "access.readPrivate": {
      id: "channels.access.readPrivate",
      defaultMessage: "Only {place} members can read.",
    },
    "access.readUnconfirmed": {
      id: "channels.access.readUnconfirmed",
      defaultMessage: "Reading access could not be confirmed.",
    },
    "access.recovery": {
      id: "channels.access.recovery",
      defaultMessage: "General access recovery",
    },
    "access.reload": {
      id: "channels.access.reload",
      defaultMessage: "Reload access",
    },
    "access.savingAccess": {
      id: "channels.access.savingAccess",
      defaultMessage: "Saving access…",
    },
    "access.share": {
      id: "channels.access.share",
      defaultMessage: "Share access",
    },
    "access.shareTo": {
      id: "channels.access.shareTo",
      defaultMessage: "Share access to {name}",
    },
    "access.starterWarning": {
      id: "channels.access.starterWarning",
      defaultMessage:
        "It’s a starter channel, so new members will be added to it again if it’s made public. To stop that, turn off Starter channel for new members in Settings first.",
    },
    "access.unavailable": {
      id: "channels.access.unavailable",
      defaultMessage: "Access unavailable",
    },
    "access.unconfirmed": {
      id: "channels.access.unconfirmed",
      defaultMessage:
        "The change may have been saved. Check its status before trying again. Checking never resends it.",
    },
    "access.updated": {
      id: "channels.access.updated",
      defaultMessage: "Access updated",
    },
    "access.viewingOnly": {
      id: "channels.access.viewingOnly",
      defaultMessage: "Viewing only. Ask an owner or admin to participate.",
    },
    "activeDialog.saving": {
      id: "channels.activeDialog.saving",
      defaultMessage: "Saving filter and waiting for confirmation…",
    },
    "activeDialog.timeFrame": {
      id: "channels.activeDialog.timeFrame",
      defaultMessage: "Time frame",
    },
    "activeDialog.title": {
      id: "channels.activeDialog.title",
      defaultMessage: "Active in the last",
    },
    "activeWindow.days": {
      id: "channels.activeWindow.days",
      defaultMessage: "{days, plural, one {{days} day} other {{days} days}}",
    },
    "activity.agent": {
      id: "channels.activity.agent",
      defaultMessage: "Agent",
    },
    "activity.agentsWorking": {
      id: "channels.activity.agentsWorking",
      defaultMessage: "Agents working now",
    },
    "activity.hourMinSec": {
      id: "channels.activity.hourMinSec",
      defaultMessage: "{h}h {m}m {s}s",
    },
    "activity.in": {
      id: "channels.activity.in",
      defaultMessage: "Activity in {channelName}",
    },
    "activity.markFailed": {
      id: "channels.activity.markFailed",
      defaultMessage:
        "{noun, select, thread {Could not mark this thread as read. Try again.} other {Could not mark this mention as read. Try again.}}",
    },
    "activity.markNounRead": {
      id: "channels.activity.markNounRead",
      defaultMessage:
        "{noun, select, thread {Mark thread from {name} as read} other {Mark mention from {name} as read}}",
    },
    "activity.markRead": {
      id: "channels.activity.markRead",
      defaultMessage: "Mark as read",
    },
    "activity.mentions": {
      id: "channels.activity.mentions",
      defaultMessage: "Mentions",
    },
    "activity.minSec": {
      id: "channels.activity.minSec",
      defaultMessage: "{m}m {s}s",
    },
    "activity.openFor": {
      id: "channels.activity.openFor",
      defaultMessage:
        "{kind, select, thread {Open thread for {name} in {channelName}} other {Open conversation for {name} in {channelName}}}",
    },
    "activity.openUnread": {
      id: "channels.activity.openUnread",
      defaultMessage:
        "{noun, select, thread {Open unread thread from {name}: {preview}} other {Open unread mention from {name}: {preview}}}",
    },
    "activity.sec": {
      id: "channels.activity.sec",
      defaultMessage: "{s}s",
    },
    "activity.stale": {
      id: "channels.activity.stale",
      defaultMessage: "May be out of date",
    },
    "activity.unreadThreads": {
      id: "channels.activity.unreadThreads",
      defaultMessage: "Unread threads",
    },
    "activity.workflow": {
      id: "channels.activity.workflow",
      defaultMessage: "Workflow",
    },
    "activity.working": {
      id: "channels.activity.working",
      defaultMessage: "Working",
    },
    "activity.workingNow": {
      id: "channels.activity.workingNow",
      defaultMessage: "Working now",
    },
    "avatars.agents": {
      id: "channels.avatars.agents",
      defaultMessage: "Agents",
    },
    "avatars.member": {
      id: "channels.avatars.member",
      defaultMessage: "Member",
    },
    "avatars.members": {
      id: "channels.avatars.members",
      defaultMessage: "Members",
    },
    "body.retryMessages": {
      id: "channels.body.retryMessages",
      defaultMessage: "Retry messages",
    },
    "canvasPanel.unavailable": {
      id: "channels.canvasPanel.unavailable",
      defaultMessage: "Canvas is unavailable while the connection recovers.",
    },
    "canvasPanel.view": {
      id: "channels.canvasPanel.view",
      defaultMessage: "View canvas",
    },
    "chatName.cancel": {
      id: "channels.chatName.cancel",
      defaultMessage: "Cancel rename",
    },
    "chatName.finishPending": {
      id: "channels.chatName.finishPending",
      defaultMessage: "Finish the pending change in Chat settings first.",
    },
    "chatName.label": {
      id: "channels.chatName.label",
      defaultMessage: "Chat name",
    },
    "chatName.notRenamable": {
      id: "channels.chatName.notRenamable",
      defaultMessage: "This chat can’t be renamed.",
    },
    "chatName.reload": {
      id: "channels.chatName.reload",
      defaultMessage: "Reload chat details",
    },
    "chatName.rename": {
      id: "channels.chatName.rename",
      defaultMessage: "Rename {title}",
    },
    "common.access": {
      id: "channels.common.access",
      defaultMessage: "Access",
    },
    "common.apply": {
      id: "channels.common.apply",
      defaultMessage: "Apply",
    },
    "common.archived": {
      id: "channels.common.archived",
      defaultMessage: "Archived",
    },
    "common.cancel": {
      id: "channels.common.cancel",
      defaultMessage: "Cancel",
    },
    "common.canvas": {
      id: "channels.common.canvas",
      defaultMessage: "Canvas",
    },
    "common.channels": {
      id: "channels.common.channels",
      defaultMessage: "Channels",
    },
    "common.checkSaveStatus": {
      id: "channels.common.checkSaveStatus",
      defaultMessage: "Check save status",
    },
    "common.close": {
      id: "channels.common.close",
      defaultMessage: "Close",
    },
    "common.copyLink": {
      id: "channels.common.copyLink",
      defaultMessage: "Copy link",
    },
    "common.createChannel": {
      id: "channels.common.createChannel",
      defaultMessage: "Create channel",
    },
    "common.delete": {
      id: "channels.common.delete",
      defaultMessage: "Delete",
    },
    "common.discardChanges": {
      id: "channels.common.discardChanges",
      defaultMessage: "Discard changes",
    },
    "common.dismiss": {
      id: "channels.common.dismiss",
      defaultMessage: "Dismiss",
    },
    "common.done": {
      id: "channels.common.done",
      defaultMessage: "Done",
    },
    "common.files": {
      id: "channels.common.files",
      defaultMessage: "Files",
    },
    "common.keepEditing": {
      id: "channels.common.keepEditing",
      defaultMessage: "Keep editing",
    },
    "common.leave": {
      id: "channels.common.leave",
      defaultMessage: "Leave",
    },
    "common.moveDown": {
      id: "channels.common.moveDown",
      defaultMessage: "Move down",
    },
    "common.moveUp": {
      id: "channels.common.moveUp",
      defaultMessage: "Move up",
    },
    "common.newChat": {
      id: "channels.common.newChat",
      defaultMessage: "New chat",
    },
    "common.newMessage": {
      id: "channels.common.newMessage",
      defaultMessage: "New message",
    },
    "common.newWorkspace": {
      id: "channels.common.newWorkspace",
      defaultMessage: "New workspace",
    },
    "common.private": {
      id: "channels.common.private",
      defaultMessage: "Private",
    },
    "common.rename": {
      id: "channels.common.rename",
      defaultMessage: "Rename",
    },
    "common.retry": {
      id: "channels.common.retry",
      defaultMessage: "Retry",
    },
    "common.retryMove": {
      id: "channels.common.retryMove",
      defaultMessage: "Retry move",
    },
    "common.saving": {
      id: "channels.common.saving",
      defaultMessage: "Saving…",
    },
    "common.shareAccess": {
      id: "channels.common.shareAccess",
      defaultMessage: "Share access",
    },
    "common.shared": {
      id: "channels.common.shared",
      defaultMessage: "Shared",
    },
    "common.showFewer": {
      id: "channels.common.showFewer",
      defaultMessage: "Show fewer",
    },
    "common.showMore": {
      id: "channels.common.showMore",
      defaultMessage: "Show more",
    },
    "common.sidebar": {
      id: "channels.common.sidebar",
      defaultMessage: "Sidebar",
    },
    "common.teams": {
      id: "channels.common.teams",
      defaultMessage: "Teams",
    },
    "common.toggleTabPane": {
      id: "channels.common.toggleTabPane",
      defaultMessage: "Toggle tab pane",
    },
    "common.tryAgain": {
      id: "channels.common.tryAgain",
      defaultMessage: "Try again",
    },
    "common.unarchive": {
      id: "channels.common.unarchive",
      defaultMessage: "Unarchive",
    },
    "common.undo": {
      id: "channels.common.undo",
      defaultMessage: "Undo",
    },
    "common.workspaceSettings": {
      id: "channels.common.workspaceSettings",
      defaultMessage: "Workspace settings",
    },
    "completion.loading": {
      id: "channels.completion.loading",
      defaultMessage: "Loading channels…",
    },
    "completion.narrow": {
      id: "channels.completion.narrow",
      defaultMessage: "Keep typing to narrow the list.",
    },
    "completion.newest": {
      id: "channels.completion.newest",
      defaultMessage: "Only the newest open channels were searched.",
    },
    "completion.notJoined": {
      id: "channels.completion.notJoined",
      defaultMessage: "Not joined",
    },
    "completion.private": {
      id: "channels.completion.private",
      defaultMessage: "Private channel",
    },
    "completion.refreshFailed": {
      id: "channels.completion.refreshFailed",
      defaultMessage: "Could not refresh channels.",
    },
    "completion.searchFailed": {
      id: "channels.completion.searchFailed",
      defaultMessage: "Could not search open channels.",
    },
    "completion.searching": {
      id: "channels.completion.searching",
      defaultMessage: "Searching open channels…",
    },
    "completion.workspace": {
      id: "channels.completion.workspace",
      defaultMessage: "Workspace",
    },
    "convTabs.dm": {
      id: "channels.convTabs.dm",
      defaultMessage: "DM · {name}",
    },
    "convTabs.movedPane": {
      id: "channels.convTabs.movedPane",
      defaultMessage:
        "Moved to the {pane, select, main {main} other {side}} pane.",
    },
    "convTabs.movedPosition": {
      id: "channels.convTabs.movedPosition",
      defaultMessage: "Moved to position {position} of {total}.",
    },
    "convTabs.movedPositionIn": {
      id: "channels.convTabs.movedPositionIn",
      defaultMessage:
        "Moved to position {position} in the {pane, select, main {main} other {side}} pane.",
    },
    "convTabs.openInChannel": {
      id: "channels.convTabs.openInChannel",
      defaultMessage: "Open in channel",
    },
    "convTabs.thread": {
      id: "channels.convTabs.thread",
      defaultMessage: "Thread",
    },
    "convTabs.threadIn": {
      id: "channels.convTabs.threadIn",
      defaultMessage: "Thread · {name}",
    },
    "convTabs.unavailable": {
      id: "channels.convTabs.unavailable",
      defaultMessage: "Unavailable conversation",
    },
    "conversationTab.in": {
      id: "channels.conversationTab.in",
      defaultMessage: "Conversation in {name}",
    },
    "copyLink.copied": {
      id: "channels.copyLink.copied",
      defaultMessage: "Link copied.",
    },
    "copyLink.failed": {
      id: "channels.copyLink.failed",
      defaultMessage: "Couldn’t copy the link.",
    },
    "create.adds": {
      id: "channels.create.adds",
      defaultMessage: "Adds {agents}",
    },
    "create.agentsUnchecked": {
      id: "channels.create.agentsUnchecked",
      defaultMessage:
        "Its agents can’t be checked right now, so they can’t be added. Retry, or choose None to create the channel without them.",
    },
    "create.back": {
      id: "channels.create.back",
      defaultMessage: "Back to channel creation",
    },
    "create.checkingAgents": {
      id: "channels.create.checkingAgents",
      defaultMessage: "Checking which of its agents are in this community…",
    },
    "create.close": {
      id: "channels.create.close",
      defaultMessage: "Close channel creation",
    },
    "create.continue": {
      id: "channels.create.continue",
      defaultMessage: "Continue",
    },
    "create.copyInstructions": {
      id: "channels.create.copyInstructions",
      defaultMessage: "Copy workspace instructions to the shared Canvas",
    },
    "create.defaultsFailed": {
      id: "channels.create.defaultsFailed",
      defaultMessage: "Workspace defaults could not load.",
    },
    "create.defaultsName": {
      id: "channels.create.defaultsName",
      defaultMessage: "Workspace defaults",
    },
    "create.destination": {
      id: "channels.create.destination",
      defaultMessage: "Destination workspace",
    },
    "create.draftUnsaved": {
      id: "channels.create.draftUnsaved",
      defaultMessage: "Your channel draft has unsaved changes.",
    },
    "create.failed": {
      id: "channels.create.failed",
      defaultMessage: "The channel could not be created.",
    },
    "create.loadingDefaults": {
      id: "channels.create.loadingDefaults",
      defaultMessage: "Loading workspace defaults…",
    },
    "create.makePrivate": {
      id: "channels.create.makePrivate",
      defaultMessage: "Make channel private?",
    },
    "create.makePublic": {
      id: "channels.create.makePublic",
      defaultMessage: "Make channel public?",
    },
    "create.none": {
      id: "channels.create.none",
      defaultMessage: "None",
    },
    "create.noneAvailable": {
      id: "channels.create.noneAvailable",
      defaultMessage:
        "None of its agents are in this community, and it has no Canvas.",
    },
    "create.savedWorkspace": {
      id: "channels.create.savedWorkspace",
      defaultMessage: "saved workspace",
    },
    "create.savedWorkspaceOption": {
      id: "channels.create.savedWorkspaceOption",
      defaultMessage: "Saved workspace",
    },
    "create.startsCanvas": {
      id: "channels.create.startsCanvas",
      defaultMessage: "Starts the Canvas",
    },
    "create.teamOption": {
      id: "channels.create.teamOption",
      defaultMessage: "Team",
    },
    "create.template": {
      id: "channels.create.template",
      defaultMessage: "Template",
    },
    "create.title": {
      id: "channels.create.title",
      defaultMessage: "Create a channel",
    },
    "create.titleIn": {
      id: "channels.create.titleIn",
      defaultMessage: "Create a channel in {destination}",
    },
    "create.useNoTemplate": {
      id: "channels.create.useNoTemplate",
      defaultMessage: "Use no template",
    },
    "create.waitWorkspaces": {
      id: "channels.create.waitWorkspaces",
      defaultMessage: "Wait for saved workspaces to load, then try again.",
    },
    "create.workspaceGone": {
      id: "channels.create.workspaceGone",
      defaultMessage:
        "This workspace is no longer available. Choose another workspace or Team.",
    },
    "details.backToEdit": {
      id: "channels.details.backToEdit",
      defaultMessage: "Back to edit channel details",
    },
    "details.closeEdit": {
      id: "channels.details.closeEdit",
      defaultMessage: "Close edit channel details",
    },
    "details.discardTitle": {
      id: "channels.details.discardTitle",
      defaultMessage: "Discard changes?",
    },
    "details.edit": {
      id: "channels.details.edit",
      defaultMessage: "Edit channel details",
    },
    "details.editAction": {
      id: "channels.details.editAction",
      defaultMessage: "Edit details",
    },
    "details.reload": {
      id: "channels.details.reload",
      defaultMessage: "Reload details",
    },
    "details.saveChanges": {
      id: "channels.details.saveChanges",
      defaultMessage: "Save changes",
    },
    "details.unconfirmed": {
      id: "channels.details.unconfirmed",
      defaultMessage:
        "The change may have been saved. Check its status before trying again. Checking never resends it. Closing this dialog does not undo the change.",
    },
    "details.unsaved": {
      id: "channels.details.unsaved",
      defaultMessage: "Your channel details have unsaved changes.",
    },
    "diff.added": {
      id: "channels.diff.added",
      defaultMessage: "Added",
    },
    "diff.changes": {
      id: "channels.diff.changes",
      defaultMessage: "Changes from current version",
    },
    "diff.removed": {
      id: "channels.diff.removed",
      defaultMessage: "Removed",
    },
    "diff.rowName": {
      id: "channels.diff.rowName",
      defaultMessage: "{name}: ",
    },
    "diff.skipped": {
      id: "channels.diff.skipped",
      defaultMessage:
        "⋯ {count} unchanged {count, plural, one {line} other {lines}}",
    },
    "diff.tooLarge": {
      id: "channels.diff.tooLarge",
      defaultMessage: "Comparison too large; showing full content.",
    },
    "diff.unchanged": {
      id: "channels.diff.unchanged",
      defaultMessage: "Unchanged",
    },
    "duration.archivesAfter": {
      id: "channels.duration.archivesAfter",
      defaultMessage: "Archives after {label} without activity.",
    },
    "duration.archivesNoActivity": {
      id: "channels.duration.archivesNoActivity",
      defaultMessage: "Archives without activity.",
    },
    "duration.archivesVisual": {
      id: "channels.duration.archivesVisual",
      defaultMessage:
        "Archives <reveal>after {label}</reveal>without activity.",
    },
    "duration.decrease": {
      id: "channels.duration.decrease",
      defaultMessage: "Decrease duration",
    },
    "duration.field": {
      id: "channels.duration.field",
      defaultMessage: "Duration",
    },
    "duration.increase": {
      id: "channels.duration.increase",
      defaultMessage: "Increase duration",
    },
    "duration.label": {
      id: "channels.duration.label",
      defaultMessage:
        "{amount} {unit, select, week {{amount, plural, one {week} other {weeks}}} day {{amount, plural, one {day} other {days}}} hour {{amount, plural, one {hour} other {hours}}} minute {{amount, plural, one {minute} other {minutes}}} other {{amount, plural, one {second} other {seconds}}}}",
    },
    "duration.noArchive": {
      id: "channels.duration.noArchive",
      defaultMessage: "No automatic archive.",
    },
    "duration.ongoing": {
      id: "channels.duration.ongoing",
      defaultMessage: "Ongoing",
    },
    "duration.temporary": {
      id: "channels.duration.temporary",
      defaultMessage: "Temporary",
    },
    "editor.changedSince": {
      id: "channels.editor.changedSince",
      defaultMessage:
        "Canvas changed since this draft began. Your draft is kept. Copy any edits you want to keep before reloading the saved Canvas.",
    },
    "editor.channelCanvas": {
      id: "channels.editor.channelCanvas",
      defaultMessage: "Channel Canvas",
    },
    "editor.discardQuestion": {
      id: "channels.editor.discardQuestion",
      defaultMessage: "Discard your draft and reload the saved Canvas?",
    },
    "editor.discardReload": {
      id: "channels.editor.discardReload",
      defaultMessage: "Discard and reload",
    },
    "editor.edit": {
      id: "channels.editor.edit",
      defaultMessage: "Edit",
    },
    "editor.history": {
      id: "channels.editor.history",
      defaultMessage: "History",
    },
    "editor.localDraft": {
      id: "channels.editor.localDraft",
      defaultMessage:
        "Showing your unsaved local draft. Open History to view saved versions.",
    },
    "editor.markdown": {
      id: "channels.editor.markdown",
      defaultMessage: "Canvas Markdown",
    },
    "editor.readOnly": {
      id: "channels.editor.readOnly",
      defaultMessage: "Canvas is read-only.",
    },
    "editor.reloadSaved": {
      id: "channels.editor.reloadSaved",
      defaultMessage: "Reload saved Canvas",
    },
    "editor.reloadTitle": {
      id: "channels.editor.reloadTitle",
      defaultMessage: "Reload saved Canvas?",
    },
    "editor.retryLoading": {
      id: "channels.editor.retryLoading",
      defaultMessage: "Retry loading",
    },
    "editor.save": {
      id: "channels.editor.save",
      defaultMessage: "Save Canvas",
    },
    "editor.shared": {
      id: "channels.editor.shared",
      defaultMessage:
        "Shared Markdown for this channel. Saves and restores check the loaded revision on supporting relays.",
    },
    "editor.view": {
      id: "channels.editor.view",
      defaultMessage: "View",
    },
    "editor.views": {
      id: "channels.editor.views",
      defaultMessage: "Canvas views",
    },
    "editor.wasRestored": {
      id: "channels.editor.wasRestored",
      defaultMessage:
        "Canvas was restored. Your unsaved draft is kept. Copy any edits you want to keep before reloading the saved Canvas.",
    },
    "emoji.change": {
      id: "channels.emoji.change",
      defaultMessage: "Change section emoji, currently {emoji}",
    },
    "emoji.choose": {
      id: "channels.emoji.choose",
      defaultMessage: "Choose section emoji",
    },
    "files.knowledgeActive": {
      id: "channels.files.knowledgeActive",
      defaultMessage: "Knowledge active",
    },
    "files.unavailable": {
      id: "channels.files.unavailable",
      defaultMessage: "Files are unavailable while the connection recovers.",
    },
    "headerMenu.actions": {
      id: "channels.headerMenu.actions",
      defaultMessage: "Channel actions",
    },
    "headerMenu.details": {
      id: "channels.headerMenu.details",
      defaultMessage: "View channel details",
    },
    "headerMenu.finishConversion": {
      id: "channels.headerMenu.finishConversion",
      defaultMessage: "Finish conversion",
    },
    "history.current": {
      id: "channels.history.current",
      defaultMessage: " · Current",
    },
    "history.currentUnreadable": {
      id: "channels.history.currentUnreadable",
      defaultMessage:
        "The current Canvas could not be read, so this version cannot be compared with it.",
    },
    "history.draftKept": {
      id: "channels.history.draftKept",
      defaultMessage:
        "Your unsaved draft will be kept separately. Copy any edits you want to keep before reloading the restored Canvas.",
    },
    "history.empty": {
      id: "channels.history.empty",
      defaultMessage: "This version is empty.",
    },
    "history.loadOlder": {
      id: "channels.history.loadOlder",
      defaultMessage: "Load older",
    },
    "history.loaded": {
      id: "channels.history.loaded",
      defaultMessage: "{count} revisions loaded.",
    },
    "history.loading": {
      id: "channels.history.loading",
      defaultMessage: "Loading history…",
    },
    "history.noMore": {
      id: "channels.history.noMore",
      defaultMessage: "No more revisions.",
    },
    "history.none": {
      id: "channels.history.none",
      defaultMessage: "No saved revisions.",
    },
    "history.readingCurrent": {
      id: "channels.history.readingCurrent",
      defaultMessage: "Reading the current Canvas…",
    },
    "history.refresh": {
      id: "channels.history.refresh",
      defaultMessage: "Refresh history",
    },
    "history.refreshFailed": {
      id: "channels.history.refreshFailed",
      defaultMessage: "History refresh failed: {reason}",
    },
    "history.restore": {
      id: "channels.history.restore",
      defaultMessage: "Restore this version",
    },
    "history.restoreDescription": {
      id: "channels.history.restoreDescription",
      defaultMessage:
        "This publishes the selected version as a new Canvas revision. Existing history is kept.",
    },
    "history.restoreTitle": {
      id: "channels.history.restoreTitle",
      defaultMessage: "Restore this version?",
    },
    "history.restoreVersion": {
      id: "channels.history.restoreVersion",
      defaultMessage: "Restore version",
    },
    "history.restored": {
      id: "channels.history.restored",
      defaultMessage: "Version restored as a new revision.",
    },
    "history.revisionMarkdown": {
      id: "channels.history.revisionMarkdown",
      defaultMessage: "Revision Markdown",
    },
    "history.same": {
      id: "channels.history.same",
      defaultMessage: "Same as current version.",
    },
    "history.saved": {
      id: "channels.history.saved",
      defaultMessage: "Saved revisions",
    },
    "history.showFull": {
      id: "channels.history.showFull",
      defaultMessage: "Show full content",
    },
    "history.tooLarge": {
      id: "channels.history.tooLarge",
      defaultMessage:
        "This version exceeds the {limit} Canvas limit and cannot be restored here.",
    },
    "index.archiveChat": {
      id: "channels.index.archiveChat",
      defaultMessage: "Archive chat",
    },
    "index.channel": {
      id: "channels.index.channel",
      defaultMessage: "Channel",
    },
    "index.markRead": {
      id: "channels.index.markRead",
      defaultMessage: "Mark conversation as read",
    },
    "index.nextConversation": {
      id: "channels.index.nextConversation",
      defaultMessage: "Next conversation",
    },
    "index.nextUnread": {
      id: "channels.index.nextUnread",
      defaultMessage: "Next unread conversation",
    },
    "index.previousConversation": {
      id: "channels.index.previousConversation",
      defaultMessage: "Previous conversation",
    },
    "index.previousUnread": {
      id: "channels.index.previousUnread",
      defaultMessage: "Previous unread conversation",
    },
    "index.startSolo": {
      id: "channels.index.startSolo",
      defaultMessage: "Start Solo chat",
    },
    "index.templates": {
      id: "channels.index.templates",
      defaultMessage: "Channel templates",
    },
    "inventory.actionsFor": {
      id: "channels.inventory.actionsFor",
      defaultMessage: "Actions for {name}",
    },
    "inventory.activityFailedDescription": {
      id: "channels.inventory.activityFailedDescription",
      defaultMessage: "Activity filters and Recent sorting may be out of date.",
    },
    "inventory.activityFailedTitle": {
      id: "channels.inventory.activityFailedTitle",
      defaultMessage: "Couldn’t refresh recent activity",
    },
    "inventory.closeConversation": {
      id: "channels.inventory.closeConversation",
      defaultMessage: "Close conversation",
    },
    "inventory.createNew": {
      id: "channels.inventory.createNew",
      defaultMessage: "Create new…",
    },
    "inventory.filterFailed": {
      id: "channels.inventory.filterFailed",
      defaultMessage: "Couldn’t save the filter for {name}. {error}",
    },
    "inventory.hiddenFailed": {
      id: "channels.inventory.hiddenFailed",
      defaultMessage: "Hidden conversations could not be refreshed.",
    },
    "inventory.loading": {
      id: "channels.inventory.loading",
      defaultMessage: "Loading your sidebar…",
    },
    "inventory.moveFailed": {
      id: "channels.inventory.moveFailed",
      defaultMessage: "Couldn’t save the move for {name}. {error}",
    },
    "inventory.moveTo": {
      id: "channels.inventory.moveTo",
      defaultMessage: "Move to…",
    },
    "inventory.moveToWorkspace": {
      id: "channels.inventory.moveToWorkspace",
      defaultMessage: "Move {name} to workspace",
    },
    "inventory.mute": {
      id: "channels.inventory.mute",
      defaultMessage: "Mute",
    },
    "inventory.newSoloChat": {
      id: "channels.inventory.newSoloChat",
      defaultMessage: "New Solo chat",
    },
    "inventory.noChannels": {
      id: "channels.inventory.noChannels",
      defaultMessage: "No channels yet.",
    },
    "inventory.offline": {
      id: "channels.inventory.offline",
      defaultMessage: "Offline · Showing saved conversations.",
    },
    "inventory.prefsFailedDescription": {
      id: "channels.inventory.prefsFailedDescription",
      defaultMessage: "Your conversations are still available.",
    },
    "inventory.prefsFailedTitle": {
      id: "channels.inventory.prefsFailedTitle",
      defaultMessage: "Saved sidebar preferences couldn’t refresh",
    },
    "inventory.previousPlacement": {
      id: "channels.inventory.previousPlacement",
      defaultMessage:
        "The previous placement is shown. A partial save may already exist on the relay.",
    },
    "inventory.refreshPrefs": {
      id: "channels.inventory.refreshPrefs",
      defaultMessage:
        "Refresh saved sidebar preferences before retrying this move.",
    },
    "inventory.removeFrom": {
      id: "channels.inventory.removeFrom",
      defaultMessage: "Remove from {name}",
    },
    "inventory.retryConnection": {
      id: "channels.inventory.retryConnection",
      defaultMessage: "Retry connection",
    },
    "inventory.retryFilter": {
      id: "channels.inventory.retryFilter",
      defaultMessage: "Retry filter",
    },
    "inventory.retryHidden": {
      id: "channels.inventory.retryHidden",
      defaultMessage: "Retry hidden conversations",
    },
    "inventory.retrySort": {
      id: "channels.inventory.retrySort",
      defaultMessage: "Retry sort",
    },
    "inventory.retryTemplates": {
      id: "channels.inventory.retryTemplates",
      defaultMessage: "Retry templates",
    },
    "inventory.setupFailed": {
      id: "channels.inventory.setupFailed",
      defaultMessage: "Channel setup couldn’t finish: {name}",
    },
    "inventory.sortFailed": {
      id: "channels.inventory.sortFailed",
      defaultMessage: "Couldn’t save the sort order for {name}. {error}",
    },
    "inventory.thisChannel": {
      id: "channels.inventory.thisChannel",
      defaultMessage: "this channel",
    },
    "inventory.thisSection": {
      id: "channels.inventory.thisSection",
      defaultMessage: "this section",
    },
    "inventory.unfiled": {
      id: "channels.inventory.unfiled",
      defaultMessage: "Unfiled",
    },
    "inventory.unmute": {
      id: "channels.inventory.unmute",
      defaultMessage: "Unmute",
    },
    "inventory.unsentDraft": {
      id: "channels.inventory.unsentDraft",
      defaultMessage: "Unsent draft",
    },
    "inventory.unsupported": {
      id: "channels.inventory.unsupported",
      defaultMessage:
        "Saved groups and stars aren’t supported by this host yet.",
    },
    "inventory.workspacesFailedDescription": {
      id: "channels.inventory.workspacesFailedDescription",
      defaultMessage:
        "Retry to load your previous workspaces and edit the layout.",
    },
    "inventory.workspacesFailedTitle": {
      id: "channels.inventory.workspacesFailedTitle",
      defaultMessage: "Some workspaces couldn’t load",
    },
    "labels.notes": {
      id: "channels.labels.notes",
      defaultMessage: "Notes to self",
    },
    "lifecycle.deleteTitle": {
      id: "channels.lifecycle.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    "lifecycle.detail.channel.archive": {
      id: "channels.lifecycle.detail.channel.archive",
      defaultMessage:
        "Archive this channel for everyone and remove it from the sidebar. Messages are kept. Find it in search to unarchive it later.",
    },
    "lifecycle.detail.channel.delete": {
      id: "channels.lifecycle.detail.channel.delete",
      defaultMessage:
        "This deletes the channel for everyone. You can’t undo this.",
    },
    "lifecycle.detail.channel.leave": {
      id: "channels.lifecycle.detail.channel.leave",
      defaultMessage:
        "Leave this channel and remove it from your sidebar. You may need an invitation to rejoin a private channel.",
    },
    "lifecycle.detail.channel.unarchive": {
      id: "channels.lifecycle.detail.channel.unarchive",
      defaultMessage:
        "Unarchive this channel for everyone and return it to the sidebar. Members can send messages again.",
    },
    "lifecycle.detail.chat.archive": {
      id: "channels.lifecycle.detail.chat.archive",
      defaultMessage:
        "Archive this chat for everyone in it and remove it from the sidebar. Messages are kept. Find it in search to unarchive it later.",
    },
    "lifecycle.detail.chat.delete": {
      id: "channels.lifecycle.detail.chat.delete",
      defaultMessage:
        "This deletes the chat for everyone in it. You can’t undo this.",
    },
    "lifecycle.detail.chat.leave": {
      id: "channels.lifecycle.detail.chat.leave",
      defaultMessage:
        "Leave this chat and remove it from your sidebar. You may need an invitation to rejoin.",
    },
    "lifecycle.detail.chat.unarchive": {
      id: "channels.lifecycle.detail.chat.unarchive",
      defaultMessage:
        "Unarchive this chat and return it to the sidebar. Messages can be sent again.",
    },
    "lifecycle.detail.hide": {
      id: "channels.lifecycle.detail.hide",
      defaultMessage:
        "Hide this conversation from your sidebar only. Messages and membership are kept; other participants are not removed.",
    },
    "lifecycle.done.archive": {
      id: "channels.lifecycle.done.archive",
      defaultMessage: "{noun, select, chat {Chat} other {Channel}} archived",
    },
    "lifecycle.done.delete": {
      id: "channels.lifecycle.done.delete",
      defaultMessage: "{noun, select, chat {Chat} other {Channel}} deleted",
    },
    "lifecycle.done.hide": {
      id: "channels.lifecycle.done.hide",
      defaultMessage: "Conversation hidden",
    },
    "lifecycle.done.leave": {
      id: "channels.lifecycle.done.leave",
      defaultMessage: "{noun, select, chat {Chat} other {Channel}} left",
    },
    "lifecycle.done.unarchive": {
      id: "channels.lifecycle.done.unarchive",
      defaultMessage: "{noun, select, chat {Chat} other {Channel}} unarchived",
    },
    "lifecycle.failedTitle": {
      id: "channels.lifecycle.failedTitle",
      defaultMessage: "{title} failed",
    },
    "lifecycle.paused": {
      id: "channels.lifecycle.paused",
      defaultMessage:
        "{description} Relay requests {cooldown, select, active {are paused, so nothing was deleted. You can retry in {wait}.} other {were paused, so nothing was deleted. You can retry now.}}",
    },
    "lifecycle.pending.archive": {
      id: "channels.lifecycle.pending.archive",
      defaultMessage: "Archiving {noun, select, chat {chat} other {channel}}…",
    },
    "lifecycle.pending.delete": {
      id: "channels.lifecycle.pending.delete",
      defaultMessage: "Deleting {noun, select, chat {chat} other {channel}}…",
    },
    "lifecycle.pending.hide": {
      id: "channels.lifecycle.pending.hide",
      defaultMessage: "Hiding conversation…",
    },
    "lifecycle.pending.leave": {
      id: "channels.lifecycle.pending.leave",
      defaultMessage: "Leaving {noun, select, chat {chat} other {channel}}…",
    },
    "lifecycle.pending.unarchive": {
      id: "channels.lifecycle.pending.unarchive",
      defaultMessage:
        "Unarchiving {noun, select, chat {chat} other {channel}}…",
    },
    "lifecycle.starterDetail": {
      id: "channels.lifecycle.starterDetail",
      defaultMessage:
        "{detail} It’s a starter channel, so new members will be added to it again once it’s unarchived. To stop that, turn off Starter channel for new members in Settings first.",
    },
    "lifecycle.title.archive": {
      id: "channels.lifecycle.title.archive",
      defaultMessage: "Archive {noun, select, chat {chat} other {channel}}",
    },
    "lifecycle.title.delete": {
      id: "channels.lifecycle.title.delete",
      defaultMessage: "Delete {noun, select, chat {chat} other {channel}}",
    },
    "lifecycle.title.hide": {
      id: "channels.lifecycle.title.hide",
      defaultMessage: "Hide conversation",
    },
    "lifecycle.title.leave": {
      id: "channels.lifecycle.title.leave",
      defaultMessage: "Leave {noun, select, chat {chat} other {channel}}",
    },
    "lifecycle.title.unarchive": {
      id: "channels.lifecycle.title.unarchive",
      defaultMessage: "Unarchive {noun, select, chat {chat} other {channel}}",
    },
    "lifecycle.titleWithName": {
      id: "channels.lifecycle.titleWithName",
      defaultMessage: "{title}: {name}",
    },
    "lifecycle.unavailable": {
      id: "channels.lifecycle.unavailable",
      defaultMessage: "Channel actions unavailable on this connection",
    },
    "lifecycle.waitMinutes": {
      id: "channels.lifecycle.waitMinutes",
      defaultMessage:
        "{count, plural, one {{count} minute} other {{count} minutes}}",
    },
    "lifecycle.waitSeconds": {
      id: "channels.lifecycle.waitSeconds",
      defaultMessage:
        "{count, plural, one {{count} second} other {{count} seconds}}",
    },
    "linkedChat.draftFailed": {
      id: "channels.linkedChat.draftFailed",
      defaultMessage:
        "Your new chat draft couldn’t be saved. Nothing was created.",
    },
    "linkedChat.openFailed": {
      id: "channels.linkedChat.openFailed",
      defaultMessage: "The Solo chat couldn’t open. Try again.",
    },
    "linkedChat.unavailable": {
      id: "channels.linkedChat.unavailable",
      defaultMessage: "This source is unavailable. Reopen it and try again.",
    },
    "live.connecting": {
      id: "channels.live.connecting",
      defaultMessage: "connecting",
    },
    "live.established": {
      id: "channels.live.established",
      defaultMessage: "stream established",
    },
    "live.lastRejection": {
      id: "channels.live.lastRejection",
      defaultMessage: "Last rejection: {error}",
    },
    "live.limited": {
      id: "channels.live.limited",
      defaultMessage: "Live updates limited",
    },
    "live.limitedNote": {
      id: "channels.live.limitedNote",
      defaultMessage:
        "{reason} Only currently accessible messages remain readable.",
    },
    "live.rateLimited": {
      id: "channels.live.rateLimited",
      defaultMessage:
        "A relay request was rate-limited; recovery needs attention.",
    },
    "live.recovering": {
      id: "channels.live.recovering",
      defaultMessage:
        "recovering automatically after rate limiting; awaiting confirmation",
    },
    "live.refreshList": {
      id: "channels.live.refreshList",
      defaultMessage: "Channel list needs refreshing.",
    },
    "live.retry": {
      id: "channels.live.retry",
      defaultMessage: "Retry live updates",
    },
    "live.rosterMissing": {
      id: "channels.live.rosterMissing",
      defaultMessage: "Some channels are missing from the current roster.",
    },
    "live.status": {
      id: "channels.live.status",
      defaultMessage: "Live updates: {status}",
    },
    "live.unavailable": {
      id: "channels.live.unavailable",
      defaultMessage: "Live updates are unavailable.",
    },
    "members.aboutOtherAgents": {
      id: "channels.members.aboutOtherAgents",
      defaultMessage: "About your other agents",
    },
    "members.access.admin": {
      id: "channels.members.access.admin",
      defaultMessage: "Admin",
    },
    "members.access.none": {
      id: "channels.members.access.none",
      defaultMessage: "No access",
    },
    "members.access.owner": {
      id: "channels.members.access.owner",
      defaultMessage: "Owner",
    },
    "members.access.participating": {
      id: "channels.members.access.participating",
      defaultMessage: "Participating",
    },
    "members.access.unconfirmed": {
      id: "channels.members.access.unconfirmed",
      defaultMessage: "Unconfirmed access",
    },
    "members.access.viewing": {
      id: "channels.members.access.viewing",
      defaultMessage: "Viewing only",
    },
    "members.add": {
      id: "channels.members.add",
      defaultMessage: "Add",
    },
    "members.addAgentFailed": {
      id: "channels.members.addAgentFailed",
      defaultMessage: "Could not add this agent. Try again.",
    },
    "members.addAgents": {
      id: "channels.members.addAgents",
      defaultMessage: "Add agents",
    },
    "members.addAs": {
      id: "channels.members.addAs",
      defaultMessage: "Add as",
    },
    "members.addMember": {
      id: "channels.members.addMember",
      defaultMessage: "Add member?",
    },
    "members.addNameKey": {
      id: "channels.members.addNameKey",
      defaultMessage: "Add {name} ({key})",
    },
    "members.addNameKeyAs": {
      id: "channels.members.addNameKeyAs",
      defaultMessage: "Add {name} ({key}) as",
    },
    "members.addNameTitle": {
      id: "channels.members.addNameTitle",
      defaultMessage: "Add {name}?",
    },
    "members.addPeopleAgents": {
      id: "channels.members.addPeopleAgents",
      defaultMessage: "Add people and agents",
    },
    "members.addPeopleAgentsChannel": {
      id: "channels.members.addPeopleAgentsChannel",
      defaultMessage: "Add people, agents or a channel",
    },
    "members.addPeopleOrShare": {
      id: "channels.members.addPeopleOrShare",
      defaultMessage: "Add people or share to a channel",
    },
    "members.addTeam": {
      id: "channels.members.addTeam",
      defaultMessage: "Add team {name}",
    },
    "members.addTeamButton": {
      id: "channels.members.addTeamButton",
      defaultMessage: "Add team",
    },
    "members.addThemFailed": {
      id: "channels.members.addThemFailed",
      defaultMessage: "Could not add them. Try again.",
    },
    "members.addUnavailable": {
      id: "channels.members.addUnavailable",
      defaultMessage: "Adding members is unavailable in this connection.",
    },
    "members.added": {
      id: "channels.members.added",
      defaultMessage: "{name} added.",
    },
    "members.adding": {
      id: "channels.members.adding",
      defaultMessage: "Adding…",
    },
    "members.admin": {
      id: "channels.members.admin",
      defaultMessage: "Admin",
    },
    "members.admin.action": {
      id: "channels.members.admin.action",
      defaultMessage: "Add as admin",
    },
    "members.admin.description": {
      id: "channels.members.admin.description",
      defaultMessage: "Manage this channel and its members.",
    },
    "members.agentsFailed": {
      id: "channels.members.agentsFailed",
      defaultMessage: "Some agents could not load.",
    },
    "members.anyAccess": {
      id: "channels.members.anyAccess",
      defaultMessage: "Any access · {count}",
    },
    "members.archived": {
      id: "channels.members.archived",
      defaultMessage: "Archived",
    },
    "members.archivedNoAdd": {
      id: "channels.members.archivedNoAdd",
      defaultMessage:
        "Archived {place, select, chat {chats} channel {channels} other {DMs}} cannot add members.",
    },
    "members.archivesFailed": {
      id: "channels.members.archivesFailed",
      defaultMessage: "Archived identities could not be checked.",
    },
    "members.areIn": {
      id: "channels.members.areIn",
      defaultMessage:
        "{names} are in the {place, select, chat {chat} channel {channel} other {DM}}.",
    },
    "members.backToMembers": {
      id: "channels.members.backToMembers",
      defaultMessage: "Back to members",
    },
    "members.cannotShare": {
      id: "channels.members.cannotShare",
      defaultMessage: "You cannot share this chat.",
    },
    "members.changeAccessBody": {
      id: "channels.members.changeAccessBody",
      defaultMessage:
        "Change access from {from} to {to}. {admin, select, yes {Admins can manage this {place, select, chat {chat} channel {channel} other {DM}} and its members.} other {This changes what they can do in this {place, select, chat {chat} channel {channel} other {DM}}.}}",
    },
    "members.changeAccessTitle": {
      id: "channels.members.changeAccessTitle",
      defaultMessage: "Change access to {access}?",
    },
    "members.checkAndShare": {
      id: "channels.members.checkAndShare",
      defaultMessage: "Check access and share",
    },
    "members.copyFailed": {
      id: "channels.members.copyFailed",
      defaultMessage: "Couldn’t copy the link.",
    },
    "members.copyLink": {
      id: "channels.members.copyLink",
      defaultMessage: "Copy link",
    },
    "members.copyNoAccess": {
      id: "channels.members.copyNoAccess",
      defaultMessage: "Copying a link does not grant access.",
    },
    "members.filterSummary": {
      id: "channels.members.filterSummary",
      defaultMessage: "Filter members: {summary}",
    },
    "members.group.agents": {
      id: "channels.members.group.agents",
      defaultMessage: "Agents",
    },
    "members.group.all": {
      id: "channels.members.group.all",
      defaultMessage: "All",
    },
    "members.group.archived": {
      id: "channels.members.group.archived",
      defaultMessage: "Archived",
    },
    "members.group.otherAgents": {
      id: "channels.members.group.otherAgents",
      defaultMessage: "Other agents",
    },
    "members.group.people": {
      id: "channels.members.group.people",
      defaultMessage: "People",
    },
    "members.group.yourAgents": {
      id: "channels.members.group.yourAgents",
      defaultMessage: "Your agents",
    },
    "members.group.yourOtherAgents": {
      id: "channels.members.group.yourOtherAgents",
      defaultMessage: "Your other agents",
    },
    "members.groupCount": {
      id: "channels.members.groupCount",
      defaultMessage: "{name} · {count}",
    },
    "members.includeHistory": {
      id: "channels.members.includeHistory",
      defaultMessage: "Include history",
    },
    "members.includeHistoryNote": {
      id: "channels.members.includeHistoryNote",
      defaultMessage:
        "Include history to add them to this DM with its earlier messages.",
    },
    "members.joinToAdd": {
      id: "channels.members.joinToAdd",
      defaultMessage: "Join this channel to add people and agents.",
    },
    "members.linkCopied": {
      id: "channels.members.linkCopied",
      defaultMessage: "Link copied",
    },
    "members.listFailed": {
      id: "channels.members.listFailed",
      defaultMessage: "The member list could not load. Try again.",
    },
    "members.listLabel": {
      id: "channels.members.listLabel",
      defaultMessage: "Member list",
    },
    "members.listUnconfirmed": {
      id: "channels.members.listUnconfirmed",
      defaultMessage: "The member list could not be confirmed. Try again.",
    },
    "members.loadingAgents": {
      id: "channels.members.loadingAgents",
      defaultMessage: "Loading agents…",
    },
    "members.loadingMembers": {
      id: "channels.members.loadingMembers",
      defaultMessage: "Loading members",
    },
    "members.loadingMembersText": {
      id: "channels.members.loadingMembersText",
      defaultMessage: "Loading members…",
    },
    "members.managedBy": {
      id: "channels.members.managedBy",
      defaultMessage: "Managed by ",
    },
    "members.managersFailed": {
      id: "channels.members.managersFailed",
      defaultMessage:
        "Some agent managers or their names could not load. Try again.",
    },
    "members.mentionAgent": {
      id: "channels.members.mentionAgent",
      defaultMessage: "To add an agent, mention it in the chat.",
    },
    "members.more": {
      id: "channels.members.more",
      defaultMessage: "{count} more",
    },
    "members.namesFailed": {
      id: "channels.members.namesFailed",
      defaultMessage:
        "Some names could not load. Public keys still identify members. Try again.",
    },
    "members.next": {
      id: "channels.members.next",
      defaultMessage: "Next",
    },
    "members.noAddDm": {
      id: "channels.members.noAddDm",
      defaultMessage: "People can’t be added to this DM.",
    },
    "members.noAddDmConnection": {
      id: "channels.members.noAddDmConnection",
      defaultMessage:
        "Adding people to this DM is unavailable in this connection.",
    },
    "members.noMatchFilter": {
      id: "channels.members.noMatchFilter",
      defaultMessage: "No members match this filter.",
    },
    "members.noMatchSearch": {
      id: "channels.members.noMatchSearch",
      defaultMessage: "No members match your search.",
    },
    "members.noMembers": {
      id: "channels.members.noMembers",
      defaultMessage: "No members to show.",
    },
    "members.noOtherPeople": {
      id: "channels.members.noOtherPeople",
      defaultMessage: "No other matching people.",
    },
    "members.noOtherPeopleAgents": {
      id: "channels.members.noOtherPeopleAgents",
      defaultMessage: "No other matching people or agents.",
    },
    "members.notIn": {
      id: "channels.members.notIn",
      defaultMessage:
        "{place, select, chat {Not in this chat} channel {Not in this channel} other {Not in this DM}}",
    },
    "members.notYetAdded": {
      id: "channels.members.notYetAdded",
      defaultMessage: "Not yet added",
    },
    "members.openFailed": {
      id: "channels.members.openFailed",
      defaultMessage:
        "Could not open the conversation. Try Send message again.",
    },
    "members.openOwnerProfile": {
      id: "channels.members.openOwnerProfile",
      defaultMessage: "Open owner profile: {name}",
    },
    "members.openProfile": {
      id: "channels.members.openProfile",
      defaultMessage:
        "Open profile for {name} ({key}){agent, select, yes {, agent} other {}}{state, select, notIn {, not in this {place, select, chat {chat} channel {channel} other {DM}}} role {, {role}} other {}}{archived, select, yes {, archived} other {}}",
    },
    "members.opening": {
      id: "channels.members.opening",
      defaultMessage: "Opening conversation…",
    },
    "members.otherAgentsNote": {
      id: "channels.members.otherAgentsNote",
      defaultMessage: "Your agents from other devices or earlier setups.",
    },
    "members.outcome": {
      id: "channels.members.outcome",
      defaultMessage:
        "{name}{outcome, select, otherDm { is in another DM.} added { added.} other { is in the {place, select, chat {chat} channel {channel} other {DM}}.}}",
    },
    "members.pageOf": {
      id: "channels.members.pageOf",
      defaultMessage: "{page} of {total}",
    },
    "members.pageWord": {
      id: "channels.members.pageWord",
      defaultMessage: "Page ",
    },
    "members.pagesLabel": {
      id: "channels.members.pagesLabel",
      defaultMessage: "{name} member pages",
    },
    "members.participate": {
      id: "channels.members.participate",
      defaultMessage: "Participate",
    },
    "members.participate.action": {
      id: "channels.members.participate.action",
      defaultMessage: "Add to participate",
    },
    "members.participate.description": {
      id: "channels.members.participate.description",
      defaultMessage: "Send messages, reply, and react.",
    },
    "members.peopleAndAgents": {
      id: "channels.members.peopleAndAgents",
      defaultMessage: "People and agents",
    },
    "members.peopleNotIn": {
      id: "channels.members.peopleNotIn",
      defaultMessage:
        "People not in this {place, select, chat {chat} channel {channel} other {DM}}",
    },
    "members.presence": {
      id: "channels.members.presence",
      defaultMessage: "Presence: {presence}",
    },
    "members.pressEnter": {
      id: "channels.members.pressEnter",
      defaultMessage: "{name}. Press Enter to add.",
    },
    "members.previous": {
      id: "channels.members.previous",
      defaultMessage: "Previous",
    },
    "members.refreshRoles": {
      id: "channels.members.refreshRoles",
      defaultMessage: "Refresh members and roles before trying again.",
    },
    "members.removeFromPlace": {
      id: "channels.members.removeFromPlace",
      defaultMessage:
        "{place, select, chat {Remove from chat} channel {Remove from channel} other {Remove from DM}}",
    },
    "members.removeTarget": {
      id: "channels.members.removeTarget",
      defaultMessage: "Remove {target, select, agent {agent} other {member}}",
    },
    "members.removeTitle": {
      id: "channels.members.removeTitle",
      defaultMessage:
        "Remove {target, select, agent {agent} other {member}} from {place, select, chat {chat} channel {channel} other {DM}}",
    },
    "members.retryAdding": {
      id: "channels.members.retryAdding",
      defaultMessage: "Retry adding {names}",
    },
    "members.retryData": {
      id: "channels.members.retryData",
      defaultMessage: "Retry member data",
    },
    "members.retryShare": {
      id: "channels.members.retryShare",
      defaultMessage: "Retry share",
    },
    "members.role.admin": {
      id: "channels.members.role.admin",
      defaultMessage: "admin",
    },
    "members.role.guest": {
      id: "channels.members.role.guest",
      defaultMessage: "guest",
    },
    "members.role.member": {
      id: "channels.members.role.member",
      defaultMessage: "member",
    },
    "members.role.owner": {
      id: "channels.members.role.owner",
      defaultMessage: "owner",
    },
    "members.role.unverified": {
      id: "channels.members.role.unverified",
      defaultMessage: "Role unverified",
    },
    "members.searchAll": {
      id: "channels.members.searchAll",
      defaultMessage: "Search people, agents and channels",
    },
    "members.searchMembers": {
      id: "channels.members.searchMembers",
      defaultMessage: "Search members",
    },
    "members.searchPeopleAgents": {
      id: "channels.members.searchPeopleAgents",
      defaultMessage: "Search people and agents",
    },
    "members.searchPeopleChannels": {
      id: "channels.members.searchPeopleChannels",
      defaultMessage: "Search people and channels",
    },
    "members.sendMessage": {
      id: "channels.members.sendMessage",
      defaultMessage: "Send message",
    },
    "members.setAsAdmin": {
      id: "channels.members.setAsAdmin",
      defaultMessage: "Set as admin",
    },
    "members.setTo": {
      id: "channels.members.setTo",
      defaultMessage: "Set to {access}",
    },
    "members.share": {
      id: "channels.members.share",
      defaultMessage: "Share",
    },
    "members.shareAlreadyView": {
      id: "channels.members.shareAlreadyView",
      defaultMessage:
        "This chat is already View only. Its link will be posted in {where}. ",
    },
    "members.sharePrivate": {
      id: "channels.members.sharePrivate",
      defaultMessage:
        "This changes the chat from Private to View only and posts its link in {where}. ",
    },
    "members.shareTitle": {
      id: "channels.members.shareTitle",
      defaultMessage: "Share this chat?",
    },
    "members.startNewDm": {
      id: "channels.members.startNewDm",
      defaultMessage: "Start a new DM",
    },
    "members.teamIn": {
      id: "channels.members.teamIn",
      defaultMessage: "{name} is in the channel.",
    },
    "members.transferBody": {
      id: "channels.members.transferBody",
      defaultMessage:
        "{name} becomes the owner of this {place, select, chat {chat} channel {channel} other {DM}} and you'll become an admin. They can change your role, remove you or delete the {place, select, chat {chat} channel {channel} other {DM}}. Only an owner can make you an owner again.",
    },
    "members.transferOwnership": {
      id: "channels.members.transferOwnership",
      defaultMessage: "Transfer ownership",
    },
    "members.transferTitle": {
      id: "channels.members.transferTitle",
      defaultMessage: "Transfer ownership to {name}?",
    },
    "members.typeMore": {
      id: "channels.members.typeMore",
      defaultMessage: "Type at least {min} characters to search people.",
    },
    "members.unknown": {
      id: "channels.members.unknown",
      defaultMessage: "Unknown member",
    },
    "members.viewOnly": {
      id: "channels.members.viewOnly",
      defaultMessage: "View only",
    },
    "members.viewOnly.action": {
      id: "channels.members.viewOnly.action",
      defaultMessage: "Add with view-only access",
    },
    "members.viewOnly.description": {
      id: "channels.members.viewOnly.description",
      defaultMessage: "Read messages and threads.",
    },
    "members.viewOwnerProfile": {
      id: "channels.members.viewOwnerProfile",
      defaultMessage: "View owner profile",
    },
    "members.viewProfile": {
      id: "channels.members.viewProfile",
      defaultMessage: "View profile",
    },
    "members.you": {
      id: "channels.members.you",
      defaultMessage: " (you)",
    },
    "newMenu.channel": {
      id: "channels.newMenu.channel",
      defaultMessage: "New channel",
    },
    "newMenu.chat": {
      id: "channels.newMenu.chat",
      defaultMessage: "New chat",
    },
    "newMenu.dm": {
      id: "channels.newMenu.dm",
      defaultMessage: "New DM",
    },
    "newMenu.in": {
      id: "channels.newMenu.in",
      defaultMessage:
        "{action, select, chat {New chat in {name}} channel {New channel in {name}} other {New DM in {name}}}",
    },
    "newMenu.options": {
      id: "channels.newMenu.options",
      defaultMessage: "New options in {name}",
    },
    "outbox.addAgent": {
      id: "channels.outbox.addAgent",
      defaultMessage: "Add agent {id}",
    },
    "outbox.addPeople": {
      id: "channels.outbox.addPeople",
      defaultMessage: "Add {count} people",
    },
    "outbox.notSent": {
      id: "channels.outbox.notSent",
      defaultMessage: "Not sent",
    },
    "outbox.openingSetup": {
      id: "channels.outbox.openingSetup",
      defaultMessage: "Opening agent admin setup",
    },
    "outbox.remove": {
      id: "channels.outbox.remove",
      defaultMessage: "Remove from outbox",
    },
    "outbox.removeNote": {
      id: "channels.outbox.removeNote",
      defaultMessage:
        "Removing an item from the outbox does not delete a sent message.",
    },
    "outbox.reopenMembers": {
      id: "channels.outbox.reopenMembers",
      defaultMessage: "Reopen Members to check this addition.",
    },
    "outbox.retryFromProfile": {
      id: "channels.outbox.retryFromProfile",
      defaultMessage:
        "Retry from the channel or agent profile after checking membership.",
    },
    "outbox.sending": {
      id: "channels.outbox.sending",
      defaultMessage: "Sending",
    },
    "outbox.sent": {
      id: "channels.outbox.sent",
      defaultMessage: "Sent",
    },
    "outbox.summary": {
      id: "channels.outbox.summary",
      defaultMessage: "Outbox · {count} items",
    },
    "outbox.unconfirmed": {
      id: "channels.outbox.unconfirmed",
      defaultMessage: "Unconfirmed",
    },
    "page.archivedHidden": {
      id: "channels.page.archivedHidden",
      defaultMessage:
        "This channel is archived. It's read-only and hidden from your sidebar.",
    },
    "page.archivedReadOnly": {
      id: "channels.page.archivedReadOnly",
      defaultMessage: "This channel is archived and read-only.",
    },
    "page.backToChannels": {
      id: "channels.page.backToChannels",
      defaultMessage: "Back to channels",
    },
    "page.cantConnect": {
      id: "channels.page.cantConnect",
      defaultMessage: "Can’t connect",
    },
    "page.cantLeave": {
      id: "channels.page.cantLeave",
      defaultMessage:
        "You can’t leave this channel with your current permissions.",
    },
    "page.cantMute": {
      id: "channels.page.cantMute",
      defaultMessage: "You can’t mute this conversation here.",
    },
    "page.channelHistory": {
      id: "channels.page.channelHistory",
      defaultMessage: "Channel history",
    },
    "page.channelTabs": {
      id: "channels.page.channelTabs",
      defaultMessage: "Channel tabs",
    },
    "page.chatName": {
      id: "channels.page.chatName",
      defaultMessage: "Chat {name}",
    },
    "page.checkThenRetry": {
      id: "channels.page.checkThenRetry",
      defaultMessage: "Check your connection, then try again.",
    },
    "page.checkingAccess": {
      id: "channels.page.checkingAccess",
      defaultMessage: "Checking conversation access…",
    },
    "page.chooseCommunity": {
      id: "channels.page.chooseCommunity",
      defaultMessage: "Choose a community",
    },
    "page.chooseIntro": {
      id: "channels.page.chooseIntro",
      defaultMessage:
        "Choose a community to see its channels, or join one. Your profile and settings work without a community.",
    },
    "page.connecting": {
      id: "channels.page.connecting",
      defaultMessage: "Connecting…",
    },
    "page.conversation": {
      id: "channels.page.conversation",
      defaultMessage: "Conversation",
    },
    "page.draftUnavailable": {
      id: "channels.page.draftUnavailable",
      defaultMessage:
        "This linked chat draft is unavailable. Start again from its source.",
    },
    "page.draftUnavailableTitle": {
      id: "channels.page.draftUnavailableTitle",
      defaultMessage: "Draft unavailable",
    },
    "page.heading": {
      id: "channels.page.heading",
      defaultMessage: "Your channels, one conversation.",
    },
    "page.keepTrying": {
      id: "channels.page.keepTrying",
      defaultMessage: "Check your connection. We’ll keep trying.",
    },
    "page.markReadFailed": {
      id: "channels.page.markReadFailed",
      defaultMessage: "Couldn’t mark as read.",
    },
    "page.muteNotLoaded": {
      id: "channels.page.muteNotLoaded",
      defaultMessage: "Mute settings aren’t loaded yet. Try /mute again.",
    },
    "page.muteToggled": {
      id: "channels.page.muteToggled",
      defaultMessage: "{muted, select, yes {Unmuted} other {Muted}} {name}",
    },
    "page.noLongerMember": {
      id: "channels.page.noLongerMember",
      defaultMessage: "You’re no longer a member of {label}",
    },
    "page.refreshChannels": {
      id: "channels.page.refreshChannels",
      defaultMessage: "Refresh channels",
    },
    "page.refreshGroups": {
      id: "channels.page.refreshGroups",
      defaultMessage: "Refresh groups and stars",
    },
    "page.refreshMessages": {
      id: "channels.page.refreshMessages",
      defaultMessage: "Refresh messages",
    },
    "page.retryRestoring": {
      id: "channels.page.retryRestoring",
      defaultMessage: "Retry restoring message",
    },
    "page.roster": {
      id: "channels.page.roster",
      defaultMessage:
        "{coverage, select, partial {Partial roster} other {Roster}} · {count} channels",
    },
    "page.savedGroups": {
      id: "channels.page.savedGroups",
      defaultMessage: "Saved groups and stars: {error}",
    },
    "page.selectChannel": {
      id: "channels.page.selectChannel",
      defaultMessage: "Select a channel to read it.",
    },
    "panels.drawer": {
      id: "channels.panels.drawer",
      defaultMessage: "{title} drawer",
    },
    "panels.panel": {
      id: "channels.panels.panel",
      defaultMessage: "{title} panel",
    },
    "pins.attachments": {
      id: "channels.pins.attachments",
      defaultMessage:
        "{count, plural, one {1 attachment} other {{count} attachments}}",
    },
    "pins.close": {
      id: "channels.pins.close",
      defaultMessage: "Close pinned messages",
    },
    "pins.goTo": {
      id: "channels.pins.goTo",
      defaultMessage: "Go to message",
    },
    "pins.goToFrom": {
      id: "channels.pins.goToFrom",
      defaultMessage: "Go to message from {name}",
    },
    "pins.hint": {
      id: "channels.pins.hint",
      defaultMessage: "Pin a message from its More menu to keep it here.",
    },
    "pins.loadFailed": {
      id: "channels.pins.loadFailed",
      defaultMessage: "Couldn’t load pinned messages",
    },
    "pins.loading": {
      id: "channels.pins.loading",
      defaultMessage: "Loading pinned messages…",
    },
    "pins.none": {
      id: "channels.pins.none",
      defaultMessage: "No pinned messages",
    },
    "pins.pinned": {
      id: "channels.pins.pinned",
      defaultMessage: "Pinned",
    },
    "pins.showFull": {
      id: "channels.pins.showFull",
      defaultMessage: "Show full message",
    },
    "pins.showLess": {
      id: "channels.pins.showLess",
      defaultMessage: "Show less",
    },
    "pins.title": {
      id: "channels.pins.title",
      defaultMessage: "Pinned messages",
    },
    "pins.unavailable": {
      id: "channels.pins.unavailable",
      defaultMessage:
        "Pinned messages are unavailable while the connection recovers.",
    },
    "pins.unpinChannel": {
      id: "channels.pins.unpinChannel",
      defaultMessage: "Unpin from channel",
    },
    "pins.unpinDm": {
      id: "channels.pins.unpinDm",
      defaultMessage: "Unpin from DM",
    },
    "pins.unpinFailed": {
      id: "channels.pins.unpinFailed",
      defaultMessage: "Could not unpin. Try again.",
    },
    "pins.unpinFrom": {
      id: "channels.pins.unpinFrom",
      defaultMessage: "Unpin message from {name}",
    },
    "privacy.dontShow": {
      id: "channels.privacy.dontShow",
      defaultMessage: "Don’t show me this again",
    },
    "privacy.open": {
      id: "channels.privacy.open",
      defaultMessage:
        "Everyone in this community will be able to view this channel’s full history.",
    },
    "privacy.private": {
      id: "channels.privacy.private",
      defaultMessage: "Only channel members will have access.",
    },
    "readMenu.markRead": {
      id: "channels.readMenu.markRead",
      defaultMessage: "Mark as read",
    },
    "regions.actionFailed": {
      id: "channels.regions.actionFailed",
      defaultMessage: "The action could not run.",
    },
    "regions.failed": {
      id: "channels.regions.failed",
      defaultMessage: "{title} could not load",
    },
    "regions.loading": {
      id: "channels.regions.loading",
      defaultMessage: "Loading {title}…",
    },
    "regions.notInstalled": {
      id: "channels.regions.notInstalled",
      defaultMessage: "The plugin for these chats is not installed.",
    },
    "regions.off": {
      id: "channels.regions.off",
      defaultMessage: "The plugin for these chats is off.",
    },
    "regions.openSettings": {
      id: "channels.regions.openSettings",
      defaultMessage: "Open plugin settings",
    },
    "renameSection.name": {
      id: "channels.renameSection.name",
      defaultMessage: "Section name",
    },
    "renameSection.saving": {
      id: "channels.renameSection.saving",
      defaultMessage: "Renaming section and waiting for confirmation…",
    },
    "renameSection.title": {
      id: "channels.renameSection.title",
      defaultMessage: "Rename section",
    },
    "rows.listLabel": {
      id: "channels.rows.listLabel",
      defaultMessage: "Subscribed channels",
    },
    "search.failed": {
      id: "channels.search.failed",
      defaultMessage: "Search could not load. Try again.",
    },
    "search.findMore": {
      id: "channels.search.findMore",
      defaultMessage: "Find more matches",
    },
    "search.searching": {
      id: "channels.search.searching",
      defaultMessage: "Searching…",
    },
    "section.active": {
      id: "channels.section.active",
      defaultMessage: "Active",
    },
    "section.all": {
      id: "channels.section.all",
      defaultMessage: "All",
    },
    "section.alphabetical": {
      id: "channels.section.alphabetical",
      defaultMessage: "A–Z",
    },
    "section.createUnavailable": {
      id: "channels.section.createUnavailable",
      defaultMessage: "Channel creation unavailable",
    },
    "section.createWorkspace": {
      id: "channels.section.createWorkspace",
      defaultMessage: "Create workspace",
    },
    "section.filter": {
      id: "channels.section.filter",
      defaultMessage: "Filter",
    },
    "section.filterTitle": {
      id: "channels.section.filterTitle",
      defaultMessage: "Filter {title}",
    },
    "section.moreActions": {
      id: "channels.section.moreActions",
      defaultMessage: "More actions for {title}",
    },
    "section.noActivity": {
      id: "channels.section.noActivity",
      defaultMessage: "No activity in the last {window}",
    },
    "section.noUnread": {
      id: "channels.section.noUnread",
      defaultMessage: "No unread messages",
    },
    "section.recent": {
      id: "channels.section.recent",
      defaultMessage: "Recent",
    },
    "section.removeDescription": {
      id: "channels.section.removeDescription",
      defaultMessage:
        "{known, select, yes {{count, plural, one {{count} conversation} other {{count} conversations}}} other {Assigned conversations}} will return to their default sections.",
    },
    "section.removeTitle": {
      id: "channels.section.removeTitle",
      defaultMessage: "Remove {title}?",
    },
    "section.removeWorkspace": {
      id: "channels.section.removeWorkspace",
      defaultMessage: "Remove workspace",
    },
    "section.removing": {
      id: "channels.section.removing",
      defaultMessage: "Removing section and waiting for confirmation…",
    },
    "section.sort": {
      id: "channels.section.sort",
      defaultMessage: "Sort",
    },
    "section.sortTitle": {
      id: "channels.section.sortTitle",
      defaultMessage: "Sort {title}",
    },
    "section.unreads": {
      id: "channels.section.unreads",
      defaultMessage: "Unreads",
    },
    "sectionShowMore.fewerIn": {
      id: "channels.sectionShowMore.fewerIn",
      defaultMessage: "Show fewer in {title}",
    },
    "sectionShowMore.moreIn": {
      id: "channels.sectionShowMore.moreIn",
      defaultMessage: "Show more in {title}",
    },
    "sections.dms": {
      id: "channels.sections.dms",
      defaultMessage: "Direct messages",
    },
    "sections.solo": {
      id: "channels.sections.solo",
      defaultMessage: "Solo",
    },
    "sections.starred": {
      id: "channels.sections.starred",
      defaultMessage: "Starred",
    },
    "sections.team": {
      id: "channels.sections.team",
      defaultMessage: "Team",
    },
    "settings.access": {
      id: "channels.settings.access",
      defaultMessage: "Access",
    },
    "settings.adminsOnly": {
      id: "channels.settings.adminsOnly",
      defaultMessage: "Only community owners and admins can change this.",
    },
    "settings.changeAccess": {
      id: "channels.settings.changeAccess",
      defaultMessage: "Change access",
    },
    "settings.channel": {
      id: "channels.settings.channel",
      defaultMessage: "Channel settings",
    },
    "settings.channelId": {
      id: "channels.settings.channelId",
      defaultMessage: "Channel ID",
    },
    "settings.copyChannelId": {
      id: "channels.settings.copyChannelId",
      defaultMessage: "Copy channel id",
    },
    "settings.copyFailed": {
      id: "channels.settings.copyFailed",
      defaultMessage: "Couldn’t copy channel ID. Try again.",
    },
    "settings.description": {
      id: "channels.settings.description",
      defaultMessage: "Description",
    },
    "settings.diagnostics": {
      id: "channels.settings.diagnostics",
      defaultMessage: "Diagnostics",
    },
    "settings.editDescription": {
      id: "channels.settings.editDescription",
      defaultMessage: "Edit description",
    },
    "settings.editName": {
      id: "channels.settings.editName",
      defaultMessage: "Edit channel name",
    },
    "settings.editUnavailable": {
      id: "channels.settings.editUnavailable",
      defaultMessage: "Editing is unavailable on this connection.",
    },
    "settings.idCopied": {
      id: "channels.settings.idCopied",
      defaultMessage: "Channel ID copied",
    },
    "settings.members": {
      id: "channels.settings.members",
      defaultMessage: "Members",
    },
    "settings.notSent": {
      id: "channels.settings.notSent",
      defaultMessage: "Not sent. Try again.",
    },
    "settings.panelTabs": {
      id: "channels.settings.panelTabs",
      defaultMessage: "Panel tabs",
    },
    "settings.starter": {
      id: "channels.settings.starter",
      defaultMessage: "Starter channel for new members",
    },
    "settings.starterNote": {
      id: "channels.settings.starterNote",
      defaultMessage:
        "New community members are added to this channel automatically.",
    },
    "settings.unconfirmed": {
      id: "channels.settings.unconfirmed",
      defaultMessage: "Saved, but not confirmed yet. Try again to check.",
    },
    "settings.viewDetail": {
      id: "channels.settings.viewDetail",
      defaultMessage: "View {label}",
    },
    "share.cancelled": {
      id: "channels.share.cancelled",
      defaultMessage: "Share cancelled",
    },
    "share.changed": {
      id: "channels.share.changed",
      defaultMessage:
        "Chat access changed. Close and reopen to check current access before retrying.",
    },
    "share.checking": {
      id: "channels.share.checking",
      defaultMessage: "Checking chat access…",
    },
    "share.couldNot": {
      id: "channels.share.couldNot",
      defaultMessage: "Couldn’t share this chat.",
    },
    "share.done": {
      id: "channels.share.done",
      defaultMessage:
        "{changed, select, yes {Chat changed to View only. } other {}}{where, select, none {Shared} other {Shared in {where}}}",
    },
    "share.failed": {
      id: "channels.share.failed",
      defaultMessage:
        "{reason} The link was not posted. Any access change already saved is kept.",
    },
    "share.posting": {
      id: "channels.share.posting",
      defaultMessage: "Posting chat link…",
    },
    "share.unavailable": {
      id: "channels.share.unavailable",
      defaultMessage: "Current access is unavailable on this connection.",
    },
    "share.unconfirmed": {
      id: "channels.share.unconfirmed",
      defaultMessage: "Current access could not be confirmed.",
    },
    "share.view": {
      id: "channels.share.view",
      defaultMessage: "View",
    },
    "shared.ownerChat": {
      id: "channels.shared.ownerChat",
      defaultMessage: "{name}’s chat",
    },
    "sidebar.chooseCommunity": {
      id: "channels.sidebar.chooseCommunity",
      defaultMessage: "Choose a community to see channels.",
    },
    "sidebar.connecting": {
      id: "channels.sidebar.connecting",
      defaultMessage: "Connecting…",
    },
    "sidebar.loadFailed": {
      id: "channels.sidebar.loadFailed",
      defaultMessage: "Couldn’t load channels.",
    },
    "sidebarItem.otherParticipants": {
      id: "channels.sidebarItem.otherParticipants",
      defaultMessage: "{count} other participants",
    },
    "sidebarItem.temporary": {
      id: "channels.sidebarItem.temporary",
      defaultMessage:
        "Temporary channel. Cleans up after {duration} without activity.",
    },
    "sidebarRow.muted": {
      id: "channels.sidebarRow.muted",
      defaultMessage: "Muted",
    },
    "sidebarRow.removeDm": {
      id: "channels.sidebarRow.removeDm",
      defaultMessage: "Remove {name} from DMs",
    },
    "soloHeading.chatActions": {
      id: "channels.soloHeading.chatActions",
      defaultMessage: "Chat actions",
    },
    "soloHeading.in": {
      id: "channels.soloHeading.in",
      defaultMessage: "In {title}",
    },
    "soloHeading.notMoved": {
      id: "channels.soloHeading.notMoved",
      defaultMessage: "Chat wasn’t moved",
    },
    "soloHeading.openMain": {
      id: "channels.soloHeading.openMain",
      defaultMessage: "Open in main view",
    },
    "soloHeading.readFailed": {
      id: "channels.soloHeading.readFailed",
      defaultMessage: "Read state couldn’t be saved",
    },
    "soloHeading.workspacesUnavailable": {
      id: "channels.soloHeading.workspacesUnavailable",
      defaultMessage: "Workspaces are unavailable. Try again.",
    },
    "soloInventory.conversations": {
      id: "channels.soloInventory.conversations",
      defaultMessage: "{title} conversations",
    },
    "soloInventory.loading": {
      id: "channels.soloInventory.loading",
      defaultMessage: "Loading conversations…",
    },
    "soloInventory.newChatOrWorkspace": {
      id: "channels.soloInventory.newChatOrWorkspace",
      defaultMessage: "New chat or workspace",
    },
    "soloInventory.unsentDraft": {
      id: "channels.soloInventory.unsentDraft",
      defaultMessage: "Unsent draft",
    },
    "soloInventory.workspaceActions": {
      id: "channels.soloInventory.workspaceActions",
      defaultMessage: "Workspace actions",
    },
    "soloMenu.chats": {
      id: "channels.soloMenu.chats",
      defaultMessage: "Chats",
    },
    "soloMenu.moveTo": {
      id: "channels.soloMenu.moveTo",
      defaultMessage: "Move to",
    },
    "soloMenu.readFailed": {
      id: "channels.soloMenu.readFailed",
      defaultMessage: "Read state couldn’t be saved. Try again.",
    },
    "soloMenu.settings": {
      id: "channels.soloMenu.settings",
      defaultMessage: "Chat settings",
    },
    "soloMenu.workspace": {
      id: "channels.soloMenu.workspace",
      defaultMessage: "Workspace",
    },
    "tabState.ownerThreads": {
      id: "channels.tabState.ownerThreads",
      defaultMessage: "Your owner cannot open threads in this channel.",
    },
    "tabs.closePane": {
      id: "channels.tabs.closePane",
      defaultMessage: "Close tab pane",
    },
    "tabs.conversationActions": {
      id: "channels.tabs.conversationActions",
      defaultMessage: "Conversation actions",
    },
    "tabs.conversationGone": {
      id: "channels.tabs.conversationGone",
      defaultMessage: "This conversation is no longer available.",
    },
    "tabs.label": {
      id: "channels.tabs.label",
      defaultMessage: "{label} tabs",
    },
    "tabs.openPane": {
      id: "channels.tabs.openPane",
      defaultMessage: "Open tab pane",
    },
    "templateSettings.agents": {
      id: "channels.templateSettings.agents",
      defaultMessage: "Agents",
    },
    "templateSettings.back": {
      id: "channels.templateSettings.back",
      defaultMessage: "Back to template",
    },
    "templateSettings.canvas": {
      id: "channels.templateSettings.canvas",
      defaultMessage: "Canvas",
    },
    "templateSettings.canvasHelp": {
      id: "channels.templateSettings.canvasHelp",
      defaultMessage:
        "Markdown, copied into each new channel made from this template.",
    },
    "templateSettings.canvasPlaceholder": {
      id: "channels.templateSettings.canvasPlaceholder",
      defaultMessage: "# Goal\n\n# Scope\n\n# Success criteria",
    },
    "templateSettings.closeTemplate": {
      id: "channels.templateSettings.closeTemplate",
      defaultMessage: "Close template",
    },
    "templateSettings.edit": {
      id: "channels.templateSettings.edit",
      defaultMessage: "Edit",
    },
    "templateSettings.editItem": {
      id: "channels.templateSettings.editItem",
      defaultMessage: "Edit {name}",
    },
    "templateSettings.editTemplate": {
      id: "channels.templateSettings.editTemplate",
      defaultMessage: "Edit template",
    },
    "templateSettings.empty": {
      id: "channels.templateSettings.empty",
      defaultMessage: "Empty",
    },
    "templateSettings.emptyDescription": {
      id: "channels.templateSettings.emptyDescription",
      defaultMessage:
        "Start new channels with your agents, teams and a Canvas already in place.",
    },
    "templateSettings.emptyTitle": {
      id: "channels.templateSettings.emptyTitle",
      defaultMessage: "No channel templates yet",
    },
    "templateSettings.makeTeams": {
      id: "channels.templateSettings.makeTeams",
      defaultMessage: "Make teams on the Agents page.",
    },
    "templateSettings.name": {
      id: "channels.templateSettings.name",
      defaultMessage: "Name",
    },
    "templateSettings.new": {
      id: "channels.templateSettings.new",
      defaultMessage: "New template",
    },
    "templateSettings.noAgents": {
      id: "channels.templateSettings.noAgents",
      defaultMessage: "No agents yet.",
    },
    "templateSettings.save": {
      id: "channels.templateSettings.save",
      defaultMessage: "Save template",
    },
    "templateSettings.section": {
      id: "channels.templateSettings.section",
      defaultMessage: "Channel templates settings",
    },
    "templateSettings.startingCanvas": {
      id: "channels.templateSettings.startingCanvas",
      defaultMessage: "Starting Canvas",
    },
    "templateSettings.title": {
      id: "channels.templateSettings.title",
      defaultMessage: "Channel templates",
    },
    "templateSettings.unsaved": {
      id: "channels.templateSettings.unsaved",
      defaultMessage: "Your template has unsaved changes.",
    },
    "textField.count": {
      id: "channels.textField.count",
      defaultMessage: "{count} of {limit} characters",
    },
    "textField.description": {
      id: "channels.textField.description",
      defaultMessage: "Description",
    },
    "textField.descriptionPlaceholder": {
      id: "channels.textField.descriptionPlaceholder",
      defaultMessage: "What this channel is for",
    },
    "textField.name": {
      id: "channels.textField.name",
      defaultMessage: "Name",
    },
    "textField.namePlaceholder": {
      id: "channels.textField.namePlaceholder",
      defaultMessage: "release-notes",
    },
    "thread.reply": {
      id: "channels.thread.reply",
      defaultMessage: "Reply in thread",
    },
    "thread.replyTo": {
      id: "channels.thread.replyTo",
      defaultMessage: "Reply in thread to {author}",
    },
    "thread.title": {
      id: "channels.thread.title",
      defaultMessage: "Thread",
    },
    "timings.capture": {
      id: "channels.timings.capture",
      defaultMessage: "Capture timings",
    },
    "timings.export": {
      id: "channels.timings.export",
      defaultMessage: "Export timings",
    },
    "timings.title": {
      id: "channels.timings.title",
      defaultMessage: "Relay timings",
    },
    "typing.label": {
      id: "channels.typing.label",
      defaultMessage:
        "{count, plural, =1 {{first} is typing...} =2 {{first} and {second} are typing...} =3 {{first}, {second}, and {third} are typing...} other {{first}, {second}, and {others} others are typing...}}",
    },
    "unread.activity": {
      id: "channels.unread.activity",
      defaultMessage:
        "{hasMentions, select, yes {{mentionCount} unread {mentionCount, plural, one {mention} other {mentions}}, } other {}}{threadCount} unread {threadCount, plural, one {thread} other {threads}}{stale, select, stale {; may be out of date} other {}}",
    },
    "unread.mentions": {
      id: "channels.unread.mentions",
      defaultMessage:
        "{mentionCount} unread {mentionCount, plural, one {mention} other {mentions}}{stale, select, stale {; may be out of date} other {}}",
    },
    "unread.loadVerified": {
      id: "channels.unread.loadVerified",
      defaultMessage: "Load a verified message before marking through it.",
    },
    "unread.manual": {
      id: "channels.unread.manual",
      defaultMessage:
        "Marked unread{scope, select, local { on this device only} other {}}",
    },
    "unread.markAsUnread": {
      id: "channels.unread.markAsUnread",
      defaultMessage: "Mark as unread",
    },
    "unread.markThroughLoaded": {
      id: "channels.unread.markThroughLoaded",
      defaultMessage: "Mark as read through loaded messages",
    },
    "unread.observed": {
      id: "channels.unread.observed",
      defaultMessage:
        "{count} observed unread messages{stale, select, stale {; may be out of date} other {}}. Not an exact total.",
    },
    "unread.operationFailed": {
      id: "channels.unread.operationFailed",
      defaultMessage: "Read-state operation failed",
    },
    "unread.readSync": {
      id: "channels.unread.readSync",
      defaultMessage: "Read sync: {capability} · {status}",
    },
    "unread.refresh": {
      id: "channels.unread.refresh",
      defaultMessage: "Refresh unread observations",
    },
    "unread.retrySync": {
      id: "channels.unread.retrySync",
      defaultMessage: "Retry read sync",
    },
    "unread.statusNote": {
      id: "channels.unread.statusNote",
      defaultMessage:
        "Observed messages only—not exact totals. Marking a whole channel unread syncs to your other devices when this relay supports it; otherwise it stays on this device. Older read hints can expire; this is not an everlasting read receipt log.",
    },
    "unread.statusSummary": {
      id: "channels.unread.statusSummary",
      defaultMessage: "Unread status",
    },
    "unreadEdge.label": {
      id: "channels.unreadEdge.label",
      defaultMessage:
        "{count} unread {count, plural, one {conversation} other {conversations}} {edge, select, above {above} other {below}}",
    },
    "unreadEdge.suffix": {
      id: "channels.unreadEdge.suffix",
      defaultMessage: " unread",
    },
    "view.empty": {
      id: "channels.view.empty",
      defaultMessage: "This Canvas is empty.",
    },
    "view.loading": {
      id: "channels.view.loading",
      defaultMessage: "Loading Canvas…",
    },
    "view.saved": {
      id: "channels.view.saved",
      defaultMessage: "Saved Canvas",
    },
    "view.tooLarge": {
      id: "channels.view.tooLarge",
      defaultMessage:
        "This Canvas is too large or too complex to render, so it is shown as Markdown source.",
    },
    "working.label": {
      id: "channels.working.label",
      defaultMessage:
        "{agents} {waiting, select, yes {waiting} other {working}} in {channelName}",
    },
    "workspaces.actionsFor": {
      id: "channels.workspaces.actionsFor",
      defaultMessage: "Actions for {title}",
    },
    "workspaces.deleteFailed": {
      id: "channels.workspaces.deleteFailed",
      defaultMessage: "Workspace could not be deleted. Try again.",
    },
    "workspaces.deleteWorkspace": {
      id: "channels.workspaces.deleteWorkspace",
      defaultMessage: "Delete workspace",
    },
    "workspaces.loadFailed": {
      id: "channels.workspaces.loadFailed",
      defaultMessage: "Workspaces couldn’t load.",
    },
    "workspaces.loading": {
      id: "channels.workspaces.loading",
      defaultMessage: "Loading workspaces…",
    },
    "workspaces.moveFailed": {
      id: "channels.workspaces.moveFailed",
      defaultMessage: "Couldn’t save the move for {name}. {error}",
    },
    "workspaces.newChatIn": {
      id: "channels.workspaces.newChatIn",
      defaultMessage: "New chat in {name}",
    },
    "workspaces.noChats": {
      id: "channels.workspaces.noChats",
      defaultMessage: "No chats in this workspace.",
    },
    "workspaces.previousOrder": {
      id: "channels.workspaces.previousOrder",
      defaultMessage:
        "The previous order is shown. A partial save may already exist on the relay.",
    },
    "workspaces.refreshBeforeRetry": {
      id: "channels.workspaces.refreshBeforeRetry",
      defaultMessage:
        "Refresh saved workspace preferences before retrying this move.",
    },
    "workspaces.retry": {
      id: "channels.workspaces.retry",
      defaultMessage: "Retry workspaces",
    },
    "workspaces.saving": {
      id: "channels.workspaces.saving",
      defaultMessage: "Saving workspace…",
    },
    "workspaces.settings": {
      id: "channels.workspaces.settings",
      defaultMessage: "Workspace settings",
    },
    "workspaces.showFewerIn": {
      id: "channels.workspaces.showFewerIn",
      defaultMessage: "Show fewer chats in {name}",
    },
    "workspaces.showMoreIn": {
      id: "channels.workspaces.showMoreIn",
      defaultMessage: "Show more chats in {name}",
    },
    "workspaces.thisWorkspace": {
      id: "channels.workspaces.thisWorkspace",
      defaultMessage: "this workspace",
    },
    "workspaces.unavailable": {
      id: "channels.workspaces.unavailable",
      defaultMessage: "Workspaces are unavailable. Try again.",
    },
  }),
);

/** The message in the language of the UI now. */
export const t = (
  descriptor: MessageDescriptor,
  values?: Record<string, string | number | boolean | null | undefined | Date>,
): string => activeIntl().formatMessage(descriptor, values);
