import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import type { LinkStatus } from "./client";

export const linkText = plain(
  defineMessages({
    title: { id: "links.view.title", defaultMessage: "Shared channels" },
    subtitle: {
      id: "links.view.subtitle",
      defaultMessage:
        "A shared channel stays in its host community; the members of one partner community join it as guests.",
    },
    limits: {
      id: "links.view.limits",
      defaultMessage:
        "Limits: {perChannel} links per channel, {perCommunity} per community and {guests} guests per link.",
    },
    used: {
      id: "links.view.used",
      defaultMessage:
        "This community hosts {count} of {perCommunity} channel links.",
    },
    loading: {
      id: "links.view.loading",
      defaultMessage: "Loading channel links",
    },
    request: { id: "links.view.request", defaultMessage: "Request a link" },
    emptyTitle: {
      id: "links.view.emptyTitle",
      defaultMessage: "No channel links",
    },
    emptyDescription: {
      id: "links.view.emptyDescription",
      defaultMessage: "Share a channel with another community to start one.",
    },
    outgoing: {
      id: "links.view.outgoing",
      defaultMessage: "Hosted here, shared with other communities",
    },
    incoming: {
      id: "links.view.incoming",
      defaultMessage: "Hosted by other communities",
    },
    partnerDetail: {
      id: "links.view.partnerDetail",
      defaultMessage: "With {community} · {organization}",
    },
    hostDetail: {
      id: "links.view.hostDetail",
      defaultMessage: "From {community} · {organization}",
    },
    guests: {
      id: "links.view.guests",
      defaultMessage: "{count} of {guests} guests",
    },
    capReached: {
      id: "links.view.capReached",
      defaultMessage:
        "Guest limit reached: the other people of the partner community have no access until someone leaves.",
    },
    waitingHost: {
      id: "links.view.waitingHost",
      defaultMessage: "Waiting for the host to approve",
    },
    waitingPartner: {
      id: "links.view.waitingPartner",
      defaultMessage: "Waiting for the partner to approve",
    },
    approve: { id: "links.view.approve", defaultMessage: "Approve link" },
    revoke: { id: "links.view.revoke", defaultMessage: "Revoke link" },
    cancelRequest: {
      id: "links.view.cancelRequest",
      defaultMessage: "Cancel request",
    },
    knowledge: {
      id: "links.view.knowledge",
      defaultMessage: "Let agents search community knowledge in this channel",
    },
    knowledgeTitle: {
      id: "links.view.knowledgeTitle",
      defaultMessage: "Search community knowledge here?",
    },
    knowledgeWarning: {
      id: "links.view.knowledgeWarning",
      defaultMessage:
        "Agents in this channel will search your community’s knowledge bases, and people of the partner community will be able to read passages from them.",
    },
    knowledgeConfirm: {
      id: "links.view.knowledgeConfirm",
      defaultMessage: "Allow community knowledge",
    },
    approveTitle: {
      id: "links.approve.title",
      defaultMessage: "Approve the link to #{channel}?",
    },
    approveDescription: {
      id: "links.approve.description",
      defaultMessage:
        "People of {partner} will take part in this channel of {host} as guests.",
    },
    ownership: {
      id: "links.approve.ownership",
      defaultMessage:
        "I understand that what partner people post becomes the host’s records, under the host’s retention, deletion and legal hold.",
    },
    revokeTitle: {
      id: "links.revoke.title",
      defaultMessage: "Revoke the link to #{channel}?",
    },
    revokeDescription: {
      id: "links.revoke.description",
      defaultMessage:
        "The partner people lose access to the channel. Its history stays in the host community.",
    },
    cancelTitle: {
      id: "links.revoke.cancelTitle",
      defaultMessage: "Cancel the request for #{channel}?",
    },
    cancelDescription: {
      id: "links.revoke.cancelDescription",
      defaultMessage: "Nobody gets access to the channel.",
    },
    keep: { id: "links.revoke.keep", defaultMessage: "Keep it" },
    requestTitle: {
      id: "links.request.title",
      defaultMessage: "Share a channel with another community",
    },
    requestDescription: {
      id: "links.request.description",
      defaultMessage:
        "The link starts once approvers of both communities accept it. Direct messages and the welcome channel can’t be shared.",
    },
    requestChannel: {
      id: "links.request.channel",
      defaultMessage: "Channel",
    },
    chooseChannel: {
      id: "links.request.chooseChannel",
      defaultMessage: "Choose a channel",
    },
    requestChannelId: {
      id: "links.request.channelId",
      defaultMessage: "Channel ID",
    },
    requestChannelIdHint: {
      id: "links.request.channelIdHint",
      defaultMessage:
        "Switch to {community} to pick its channel from a list, or share it from the channel’s own menu.",
    },
    partnerHost: {
      id: "links.request.partnerHost",
      defaultMessage: "Partner community address",
    },
    partnerHostHint: {
      id: "links.request.partnerHostHint",
      defaultMessage: "Ask the other community for its address.",
    },
    allowKnowledge: {
      id: "links.request.allowKnowledge",
      defaultMessage:
        "Also let agents search this community’s knowledge in the channel",
    },
    send: { id: "links.request.send", defaultMessage: "Send request" },
    notInCommunity: {
      id: "links.request.notInCommunity",
      defaultMessage: "Your account isn’t a member of this community.",
    },
  }),
);

export const statusText: Record<LinkStatus, MessageDescriptor> = plain(
  defineMessages({
    pending: { id: "links.status.pending", defaultMessage: "Pending approval" },
    active: { id: "links.status.active", defaultMessage: "Active" },
    suspended: { id: "links.status.suspended", defaultMessage: "Suspended" },
    revoked: { id: "links.status.revoked", defaultMessage: "Revoked" },
    expired: { id: "links.status.expired", defaultMessage: "Expired" },
    unknown: { id: "links.status.unknown", defaultMessage: "Unknown" },
  }),
);

/** Why a link is suspended, revoked or expired; an unknown reason says nothing. */
export const reasonText: Record<string, MessageDescriptor> = plain(
  defineMessages({
    host_revoked: {
      id: "links.reason.host_revoked",
      defaultMessage: "The host revoked it.",
    },
    partner_revoked: {
      id: "links.reason.partner_revoked",
      defaultMessage: "The partner revoked it.",
    },
    request_cancelled: {
      id: "links.reason.request_cancelled",
      defaultMessage: "The request was cancelled.",
    },
    expired: {
      id: "links.reason.expired",
      defaultMessage: "Nobody approved it in 14 days.",
    },
    host_organization_inactive: {
      id: "links.reason.host_organization_inactive",
      defaultMessage: "The host organization isn’t active.",
    },
    partner_organization_inactive: {
      id: "links.reason.partner_organization_inactive",
      defaultMessage: "The partner organization isn’t active.",
    },
    host_community_archived: {
      id: "links.reason.host_community_archived",
      defaultMessage: "The host community is archived.",
    },
    host_community_deleted: {
      id: "links.reason.host_community_deleted",
      defaultMessage: "The host community was deleted.",
    },
    partner_community_archived: {
      id: "links.reason.partner_community_archived",
      defaultMessage: "The partner community is archived.",
    },
    partner_community_deleted: {
      id: "links.reason.partner_community_deleted",
      defaultMessage: "The partner community was deleted.",
    },
    channel_deleted: {
      id: "links.reason.channel_deleted",
      defaultMessage: "The channel was deleted.",
    },
    channel_archived: {
      id: "links.reason.channel_archived",
      defaultMessage: "The channel is archived.",
    },
    organization_deleted: {
      id: "links.reason.organization_deleted",
      defaultMessage: "An organization of the link was deleted.",
    },
  }),
);
