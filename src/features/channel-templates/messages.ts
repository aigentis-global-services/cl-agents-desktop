import { type MessageDescriptor, defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

/** The text of this area (ids `channelTemplates.*`). */
export const m = plain(
  defineMessages({
    "agentsStatus.checking": {
      id: "channelTemplates.agentsStatus.checking",
      defaultMessage: "Checking this template’s agents…",
    },
    "agentsStatus.failed": {
      id: "channelTemplates.agentsStatus.failed",
      defaultMessage: "This template’s agents couldn’t be checked.",
    },
    "agentsStatus.retry": {
      id: "channelTemplates.agentsStatus.retry",
      defaultMessage: "Retry",
    },
    "canvas.conflict": {
      id: "channelTemplates.canvas.conflict",
      defaultMessage:
        "Canvas changed since you opened it. Your draft is kept; load the current document before replacing it.",
    },
    "capability.accessChanged": {
      id: "channelTemplates.capability.accessChanged",
      defaultMessage: "Channel access changed",
    },
    "capability.anotherSelected": {
      id: "channelTemplates.capability.anotherSelected",
      defaultMessage:
        "Another recipe save is selected. Your draft is kept; refresh and review before saving again.",
    },
    "capability.awaiting": {
      id: "channelTemplates.capability.awaiting",
      defaultMessage:
        "Save is awaiting exact relay confirmation; your draft is kept",
    },
    "capability.cannotReplace": {
      id: "channelTemplates.capability.cannotReplace",
      defaultMessage: "This connection cannot replace a failed save.",
    },
    "capability.canvasAccessChanged": {
      id: "channelTemplates.capability.canvasAccessChanged",
      defaultMessage: "Canvas is unavailable after channel access changed",
    },
    "capability.canvasWriteUnavailable": {
      id: "channelTemplates.capability.canvasWriteUnavailable",
      defaultMessage: "Canvas writing is unavailable in this channel",
    },
    "capability.catalogLimit": {
      id: "channelTemplates.capability.catalogLimit",
      defaultMessage:
        "Recipe catalog reached its read limit; no partial catalog will be used",
    },
    "capability.differentCanvas": {
      id: "channelTemplates.capability.differentCanvas",
      defaultMessage:
        "Your save was received, but a different Canvas is selected. Your draft is kept; load the current document.",
    },
    "capability.earlierSending": {
      id: "channelTemplates.capability.earlierSending",
      defaultMessage:
        "An earlier save is still sending. Try again in a moment.",
    },
    "capability.keepBelow": {
      id: "channelTemplates.capability.keepBelow",
      defaultMessage: "Keep Canvas below {limit}",
    },
    "capability.recipeBusy": {
      id: "channelTemplates.capability.recipeBusy",
      defaultMessage: "Recipe saving is unavailable or already in progress",
    },
    "capability.recipeChanged": {
      id: "channelTemplates.capability.recipeChanged",
      defaultMessage:
        "This saved recipe changed. Refresh the catalog and review your draft before replacing it.",
    },
    "capability.savingUnavailable": {
      id: "channelTemplates.capability.savingUnavailable",
      defaultMessage: "Saving is unavailable",
    },
    "capability.tooOld": {
      id: "channelTemplates.capability.tooOld",
      defaultMessage:
        "This operation could not be confirmed and is too old to replay. Keep your draft and inspect the current result before making a new save.",
    },
    "capability.waitCanvas": {
      id: "channelTemplates.capability.waitCanvas",
      defaultMessage: "Please wait a second before saving Canvas again",
    },
    "capability.waitRecipe": {
      id: "channelTemplates.capability.waitRecipe",
      defaultMessage: "Please wait a second before saving this recipe again",
    },
    "capability.windowOwnership": {
      id: "channelTemplates.capability.windowOwnership",
      defaultMessage: "Window ownership is unavailable.",
    },
    "capability.workspacesUnavailable": {
      id: "channelTemplates.capability.workspacesUnavailable",
      defaultMessage: "Saved chat workspaces are unavailable",
    },
    "capability.workspacesUnverified": {
      id: "channelTemplates.capability.workspacesUnverified",
      defaultMessage: "Saved chat workspaces could not be verified",
    },
    "setup.browser": {
      id: "channelTemplates.setup.browser",
      defaultMessage:
        "This browser cannot safely coordinate channel setup; use a current browser",
    },
    "setup.canvasChangedAfter": {
      id: "channelTemplates.setup.canvasChangedAfter",
      defaultMessage:
        "Canvas changed after seeding; no more agents were added by this attempt.",
    },
    "setup.canvasChangedBefore": {
      id: "channelTemplates.setup.canvasChangedBefore",
      defaultMessage:
        "Canvas changed before the seed was saved; no agents were added by this attempt.",
    },
    "setup.canvasDifferent": {
      id: "channelTemplates.setup.canvasDifferent",
      defaultMessage:
        "Canvas has a different saved document; no agents were added by this attempt.",
    },
    "setup.confirmedNotContinued": {
      id: "channelTemplates.setup.confirmedNotContinued",
      defaultMessage:
        "Channel confirmed. Template setup was not continued; check its sidebar placement, Canvas and members before finishing them manually.",
    },
    "setup.evidence": {
      id: "channelTemplates.setup.evidence",
      defaultMessage: "Channel setup delivery evidence could not be retired",
    },
    "setup.notSaved": {
      id: "channelTemplates.setup.notSaved",
      defaultMessage:
        "Channel creation was not saved. Reconnect before checking it.",
    },
    "setup.otherUnconfirmed": {
      id: "channelTemplates.setup.otherUnconfirmed",
      defaultMessage:
        "Another channel's creation is unconfirmed; try again shortly",
    },
    "setup.receiptBudget": {
      id: "channelTemplates.setup.receiptBudget",
      defaultMessage: "Channel setup exceeds its local receipt budget",
    },
    "setup.seedNotSelected": {
      id: "channelTemplates.setup.seedNotSelected",
      defaultMessage:
        "The seed Canvas is not the selected document; no agents were added by this attempt.",
    },
    "setup.tooMany": {
      id: "channelTemplates.setup.tooMany",
      defaultMessage:
        "Too many unfinished channel setups on this device. No new setup write was sent.",
    },
    "template.canvasTooLarge": {
      id: "channelTemplates.template.canvasTooLarge",
      defaultMessage: "Canvas is too large ({size} KiB maximum)",
    },
    "template.name": {
      id: "channelTemplates.template.name",
      defaultMessage: "Name the template",
    },
    "template.none": {
      id: "channelTemplates.template.none",
      defaultMessage: "No such template",
    },
  }),
);

/** The message in the language of the UI now. */
export const t = (
  descriptor: MessageDescriptor,
  values?: Record<string, string | number | boolean | null | undefined | Date>,
): string => activeIntl().formatMessage(descriptor, values);
