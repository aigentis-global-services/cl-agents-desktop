import type { IntlShape } from "@formatjs/intl";
import { defineMessages } from "react-intl";
import { plain } from "./descriptors";

/** The text people see for a server error. The server's `error.code`,
 * and `error.reason` when present, are the stable API; the wording lives here.
 * Keys are `code` or `code.reason`; the catalog ids are `errors.<key>`. Add
 * an entry per code and reason the contract documents for people. */
const messages = plain(
  defineMessages({
    alias_taken: {
      id: "errors.alias_taken",
      defaultMessage: "That address is already taken. Choose another one.",
    },
    authorization_denied: {
      id: "errors.authorization_denied",
      defaultMessage: "You don’t have permission to do that.",
    },
    "authorization_denied.agent_creation": {
      id: "errors.authorization_denied.agent_creation",
      defaultMessage:
        "You don’t have permission to create agents in this community.",
    },
    backup_conflict: {
      id: "errors.backup_conflict",
      defaultMessage:
        "A backup is already in progress. Try again when it finishes.",
    },
    backup_unavailable: {
      id: "errors.backup_unavailable",
      defaultMessage: "This backup isn’t available.",
    },
    backups_unavailable: {
      id: "errors.backups_unavailable",
      defaultMessage:
        "Backups aren’t available right now. Try again in a few minutes.",
    },
    binding_mismatch: {
      id: "errors.binding_mismatch",
      defaultMessage: "This sign-in doesn’t match your account. Sign in again.",
    },
    challenge_expired: {
      id: "errors.challenge_expired",
      defaultMessage: "The sign-in request expired. Start again.",
    },
    channel_mismatch: {
      id: "errors.channel_mismatch",
      defaultMessage: "That channel doesn’t belong to this community.",
    },
    channel_not_linkable: {
      id: "errors.channel_not_linkable",
      defaultMessage: "This channel can’t be shared with another community.",
    },
    community_archived: {
      id: "errors.community_archived",
      defaultMessage: "This community is archived.",
    },
    community_mismatch: {
      id: "errors.community_mismatch",
      defaultMessage: "That doesn’t belong to this community.",
    },
    community_not_allowed: {
      id: "errors.community_not_allowed",
      defaultMessage: "You can’t use this community.",
    },
    community_not_empty: {
      id: "errors.community_not_empty",
      defaultMessage:
        "Remove everything in the community first, then try again.",
    },
    community_required: {
      id: "errors.community_required",
      defaultMessage: "Choose a community first.",
    },
    community_unavailable: {
      id: "errors.community_unavailable",
      defaultMessage:
        "The community isn’t available right now. Try again in a few minutes.",
    },
    confirmation_mismatch: {
      id: "errors.confirmation_mismatch",
      defaultMessage: "The confirmation doesn’t match. Check it and try again.",
    },
    deletion_conflict: {
      id: "errors.deletion_conflict",
      defaultMessage: "A deletion is already in progress.",
    },
    deletion_not_pending: {
      id: "errors.deletion_not_pending",
      defaultMessage: "There’s no deletion waiting to be confirmed.",
    },
    directory_unavailable: {
      id: "errors.directory_unavailable",
      defaultMessage:
        "The directory isn’t available right now. Try again in a few minutes.",
    },
    domain_taken: {
      id: "errors.domain_taken",
      defaultMessage: "That domain is already in use.",
    },
    draft_awaiting_admin: {
      id: "errors.draft_awaiting_admin",
      defaultMessage: "This proposal is waiting for an administrator.",
    },
    draft_expired: {
      id: "errors.draft_expired",
      defaultMessage: "This proposal expired. Create a new one.",
    },
    draft_resolved: {
      id: "errors.draft_resolved",
      defaultMessage: "This proposal was already resolved.",
    },
    effort_unsupported: {
      id: "errors.effort_unsupported",
      defaultMessage:
        "This model doesn’t support that effort level. Choose another one.",
    },
    email_domain_not_allowed: {
      id: "errors.email_domain_not_allowed",
      defaultMessage: "Your email domain isn’t allowed here.",
    },
    email_not_verified: {
      id: "errors.email_not_verified",
      defaultMessage: "Verify your email first, then try again.",
    },
    gateway_access_revoked: {
      id: "errors.gateway_access_revoked",
      defaultMessage: "Access to the gateway was revoked.",
    },
    harness_not_allowed: {
      id: "errors.harness_not_allowed",
      defaultMessage: "That agent type isn’t allowed in this community.",
    },
    hosted_sites_unavailable: {
      id: "errors.hosted_sites_unavailable",
      defaultMessage:
        "Hosted sites aren’t available right now. Try again in a few minutes.",
    },
    idempotency_key_reused: {
      id: "errors.idempotency_key_reused",
      defaultMessage:
        "That request was already sent with different details. Try again.",
    },
    identity_already_bound: {
      id: "errors.identity_already_bound",
      defaultMessage: "That identity is already linked to another account.",
    },
    integration_not_shared: {
      id: "errors.integration_not_shared",
      defaultMessage:
        "That account isn’t shared with this community. Share it first.",
    },
    integration_verification_failed: {
      id: "errors.integration_verification_failed",
      defaultMessage:
        "We couldn’t verify the integration. Check its details and try again.",
    },
    integrations_unavailable: {
      id: "errors.integrations_unavailable",
      defaultMessage:
        "Integrations aren’t available right now. Try again in a few minutes.",
    },
    invalid_challenge: {
      id: "errors.invalid_challenge",
      defaultMessage: "The sign-in request isn’t valid. Start again.",
    },
    invalid_envelope: {
      id: "errors.invalid_envelope",
      defaultMessage: "The request isn’t valid. Try again.",
    },
    invalid_grant: {
      id: "errors.invalid_grant",
      defaultMessage: "The sign-in isn’t valid anymore. Sign in again.",
    },
    invalid_name: {
      id: "errors.invalid_name",
      defaultMessage: "That name isn’t valid. Choose another one.",
    },
    invalid_origin: {
      id: "errors.invalid_origin",
      defaultMessage: "This request came from a place that isn’t allowed.",
    },
    invalid_proof: {
      id: "errors.invalid_proof",
      defaultMessage: "We couldn’t confirm it’s you. Sign in again.",
    },
    invalid_request: {
      id: "errors.invalid_request",
      defaultMessage:
        "Something in the request isn’t valid. Check it and try again.",
    },
    "invalid_request.address_not_public": {
      id: "errors.invalid_request.address_not_public",
      defaultMessage:
        "The address isn’t public; only public sites can be indexed.",
    },
    invalid_state: {
      id: "errors.invalid_state",
      defaultMessage: "This can’t be done in its current state.",
    },
    invalid_token: {
      id: "errors.invalid_token",
      defaultMessage: "Your session isn’t valid anymore. Sign in again.",
    },
    invitee_not_registered: {
      id: "errors.invitee_not_registered",
      defaultMessage: "The person you invited doesn’t have an account yet.",
    },
    issuance_unavailable: {
      id: "errors.issuance_unavailable",
      defaultMessage:
        "Sign-in isn’t available right now. Try again in a few minutes.",
    },
    knowledge_base_not_granted: {
      id: "errors.knowledge_base_not_granted",
      defaultMessage: "This agent doesn’t have access to that knowledge base.",
    },
    last_owner: {
      id: "errors.last_owner",
      defaultMessage:
        "There must be at least one owner. Make someone else an owner first.",
    },
    limit_reached: {
      id: "errors.limit_reached",
      defaultMessage: "You’ve reached a limit.",
    },
    "limit_reached.max_agents_per_member": {
      id: "errors.limit_reached.max_agents_per_member",
      defaultMessage:
        "You’ve reached the limit of {limit, plural, one {# agent} other {# agents}}.",
    },
    "limit_reached.links_per_channel": {
      id: "errors.limit_reached.links_per_channel",
      defaultMessage: "The channel already has the maximum of {limit} links.",
    },
    "limit_reached.links_per_community": {
      id: "errors.limit_reached.links_per_community",
      defaultMessage:
        "The community already has the maximum of {limit} channel links.",
    },
    link_exists: {
      id: "errors.link_exists",
      defaultMessage: "This channel already has a link with that community.",
    },
    member_owns_agents: {
      id: "errors.member_owns_agents",
      defaultMessage:
        "This member still owns agents. Transfer or remove them first.",
    },
    missing_mapping: {
      id: "errors.missing_mapping",
      defaultMessage:
        "Your organization hasn’t finished setting up sign-in. Ask your administrator.",
    },
    model_not_allowed: {
      id: "errors.model_not_allowed",
      defaultMessage:
        "That model isn’t allowed in this community. Choose another one.",
    },
    model_not_offered: {
      id: "errors.model_not_offered",
      defaultMessage: "That model isn’t available. Choose another one.",
    },
    must_archive: {
      id: "errors.must_archive",
      defaultMessage: "Archive it first, then try again.",
    },
    name_conflict: {
      id: "errors.name_conflict",
      defaultMessage: "That name is already in use. Choose another one.",
    },
    name_taken: {
      id: "errors.name_taken",
      defaultMessage: "That name is already taken. Choose another one.",
    },
    no_community: {
      id: "errors.no_community",
      defaultMessage: "You’re not in a community yet.",
    },
    no_models: {
      id: "errors.no_models",
      defaultMessage:
        "No models are available. Ask your administrator to connect one.",
    },
    no_workspace: {
      id: "errors.no_workspace",
      defaultMessage: "There’s no workspace to use. Create one first.",
    },
    not_community_member: {
      id: "errors.not_community_member",
      defaultMessage: "You’re not a member of this community.",
    },
    not_found: {
      id: "errors.not_found",
      defaultMessage: "We couldn’t find that. It may have been removed.",
    },
    not_organization_member: {
      id: "errors.not_organization_member",
      defaultMessage: "You’re not a member of this organization.",
    },
    not_owner: {
      id: "errors.not_owner",
      defaultMessage: "Only an owner can do that.",
    },
    operator_only: {
      id: "errors.operator_only",
      defaultMessage: "Only platform operators can do that.",
    },
    organization_inactive: {
      id: "errors.organization_inactive",
      defaultMessage: "This organization isn’t active.",
    },
    organization_not_found: {
      id: "errors.organization_not_found",
      defaultMessage: "We couldn’t find that organization.",
    },
    organization_offboarding: {
      id: "errors.organization_offboarding",
      defaultMessage:
        "This organization is being closed, so this isn’t available.",
    },
    organization_owned: {
      id: "errors.organization_owned",
      defaultMessage:
        "This belongs to an organization and can’t be changed here.",
    },
    organization_suspended: {
      id: "errors.organization_suspended",
      defaultMessage: "This organization is suspended. Ask your administrator.",
    },
    owner_inactive: {
      id: "errors.owner_inactive",
      defaultMessage: "The owner of this agent isn’t active anymore.",
    },
    owner_not_member: {
      id: "errors.owner_not_member",
      defaultMessage: "The owner isn’t a member of this community.",
    },
    owner_refused: {
      id: "errors.owner_refused",
      defaultMessage: "The owner declined this.",
    },
    pending_registration: {
      id: "errors.pending_registration",
      defaultMessage:
        "This agent is still being registered. Try again in a moment.",
    },
    platform_agent: {
      id: "errors.platform_agent",
      defaultMessage: "This agent is managed by Colmenis and can’t be changed.",
    },
    protected_account: {
      id: "errors.protected_account",
      defaultMessage: "This account is protected and can’t be changed.",
    },
    protected_target: {
      id: "errors.protected_target",
      defaultMessage: "This is protected and can’t be changed.",
    },
    provider_not_configured: {
      id: "errors.provider_not_configured",
      defaultMessage:
        "The model provider isn’t set up yet. Ask your administrator.",
    },
    provider_rejected: {
      id: "errors.provider_rejected",
      defaultMessage:
        "The model provider rejected the request. Check the connection and try again.",
    },
    provider_unavailable: {
      id: "errors.provider_unavailable",
      defaultMessage:
        "The model provider isn’t available right now. Try again in a few minutes.",
    },
    pubkey_already_bound: {
      id: "errors.pubkey_already_bound",
      defaultMessage: "That key is already linked to another account.",
    },
    quota_exceeded: {
      id: "errors.quota_exceeded",
      defaultMessage: "You’ve reached the maximum allowed.",
    },
    "quota_exceeded.bases_per_community": {
      id: "errors.quota_exceeded.bases_per_community",
      defaultMessage:
        "The community already has the maximum of its own knowledge bases (5).",
    },
    "quota_exceeded.bases_per_organization": {
      id: "errors.quota_exceeded.bases_per_organization",
      defaultMessage:
        "The organization already has the maximum of knowledge bases (20).",
    },
    "quota_exceeded.community_storage": {
      id: "errors.quota_exceeded.community_storage",
      defaultMessage:
        "The file would exceed the community’s knowledge storage.",
    },
    "quota_exceeded.files_per_base": {
      id: "errors.quota_exceeded.files_per_base",
      defaultMessage:
        "The knowledge base already has the maximum number of files.",
    },
    "quota_exceeded.sources_per_base": {
      id: "errors.quota_exceeded.sources_per_base",
      defaultMessage:
        "The knowledge base already has the maximum of sources (10).",
    },
    rate_limited: {
      id: "errors.rate_limited",
      defaultMessage: "Too many requests. Wait a moment and try again.",
    },
    relay_refused: {
      id: "errors.relay_refused",
      defaultMessage: "The relay refused the request. Try again later.",
    },
    relay_unavailable: {
      id: "errors.relay_unavailable",
      defaultMessage:
        "The relay isn’t available right now. Try again in a few minutes.",
    },
    request_too_large: {
      id: "errors.request_too_large",
      defaultMessage:
        "The request is too large. Reduce its size and try again.",
    },
    requester_not_admin: {
      id: "errors.requester_not_admin",
      defaultMessage: "Only an administrator can do that.",
    },
    requester_not_member: {
      id: "errors.requester_not_member",
      defaultMessage: "The person who asked isn’t a member of this community.",
    },
    requester_required: {
      id: "errors.requester_required",
      defaultMessage: "Say who is asking and try again.",
    },
    revision_conflict: {
      id: "errors.revision_conflict",
      defaultMessage: "Someone else changed this first. Reload and try again.",
    },
    route_removed: {
      id: "errors.route_removed",
      defaultMessage: "This feature has moved. Update the app.",
    },
    self_service_disabled: {
      id: "errors.self_service_disabled",
      defaultMessage:
        "This isn’t available for self-service. Ask your administrator.",
    },
    server_error: {
      id: "errors.server_error",
      defaultMessage: "Something went wrong. Try again in a few minutes.",
    },
    session_expired: {
      id: "errors.session_expired",
      defaultMessage: "Your session expired. Sign in again.",
    },
    session_required: {
      id: "errors.session_required",
      defaultMessage: "Sign in to continue.",
    },
    sharing_disabled: {
      id: "errors.sharing_disabled",
      defaultMessage: "Sharing is turned off for this agent.",
    },
    slug_reserved: {
      id: "errors.slug_reserved",
      defaultMessage: "That address is reserved. Choose another one.",
    },
    slug_taken: {
      id: "errors.slug_taken",
      defaultMessage: "That address is already taken. Choose another one.",
    },
    step_up_required: {
      id: "errors.step_up_required",
      defaultMessage: "Confirm your identity again to continue.",
    },
    sync_too_soon: {
      id: "errors.sync_too_soon",
      defaultMessage: "You synced a moment ago. Wait a bit and try again.",
    },
    taken: {
      id: "errors.taken",
      defaultMessage: "That’s already taken. Choose another one.",
    },
    temporarily_unavailable: {
      id: "errors.temporarily_unavailable",
      defaultMessage:
        "This isn’t available right now. Try again in a few minutes.",
    },
    too_large: {
      id: "errors.too_large",
      defaultMessage: "That’s too large. Reduce its size and try again.",
    },
    "too_large.file_size": {
      id: "errors.too_large.file_size",
      defaultMessage: "The file exceeds the maximum allowed size.",
    },
    too_many_attempts: {
      id: "errors.too_many_attempts",
      defaultMessage: "Too many attempts. Wait a moment and try again.",
    },
    too_many_pending_drafts: {
      id: "errors.too_many_pending_drafts",
      defaultMessage:
        "You have too many proposals waiting. Resolve some first.",
    },
    transferee_not_registered: {
      id: "errors.transferee_not_registered",
      defaultMessage:
        "The person you’re transferring to doesn’t have an account yet.",
    },
    unsupported: {
      id: "errors.unsupported",
      defaultMessage: "That isn’t supported.",
    },
    unsupported_acknowledgement_version: {
      id: "errors.unsupported_acknowledgement_version",
      defaultMessage:
        "This version of the terms isn’t supported. Update the app.",
    },
    unsupported_grant_type: {
      id: "errors.unsupported_grant_type",
      defaultMessage: "This sign-in method isn’t supported.",
    },
    upload_mismatch: {
      id: "errors.upload_mismatch",
      defaultMessage:
        "The uploaded file doesn’t match what was expected. Upload it again.",
    },
    upload_missing: {
      id: "errors.upload_missing",
      defaultMessage: "The file wasn’t uploaded. Upload it again.",
    },
    workspace_deleting: {
      id: "errors.workspace_deleting",
      defaultMessage: "This workspace is being deleted.",
    },
    workspace_not_empty: {
      id: "errors.workspace_not_empty",
      defaultMessage:
        "Remove everything in the workspace first, then try again.",
    },
    unknown: {
      id: "errors.unknown",
      defaultMessage: "Something went wrong. Try again in a few minutes.",
    },
  }),
);

/** The fields of the §4 error envelope that decide the text. */
export type ServerError = {
  code?: string;
  reason?: string;
  /** The integer limit that comes with `limit_reached`. */
  limit?: number;
  /** The server's own text, shown for a code this client does not know. */
  message?: string;
};

const known = (key: string): key is keyof typeof messages =>
  Object.hasOwn(messages, key);

/** Whether the client has text for `key`, a `code` or `code.reason`. */
export const hasErrorText = (key: string) => known(key);

/** Codes whose server `message` carries details the client text cannot
 * (it is already in the person's language), so it wins over the code text. */
const verbatim = new Set([
  "invalid_request",
  "not_community_member",
  "invalid_state",
  "quota_exceeded",
  "route_removed",
  "integration_verification_failed",
]);

/** The message for `error`: the client text for `code.reason`, else for
 * `code`, else the server `message`, else a generic one. Parameters come from
 * the error's fields, never from parsing `message`. */
export function errorMessage(intl: IntlShape<string>, error: ServerError) {
  const { code, reason } = error;
  const keys = [code && reason && `${code}.${reason}`, code];
  const key = keys.find((value): value is string => !!value && known(value));
  if (key === code && code && verbatim.has(code) && error.message?.trim())
    return error.message.trim();
  if (key && known(key))
    return intl.formatMessage(messages[key], { limit: error.limit });
  return error.message?.trim() || intl.formatMessage(messages.unknown);
}
