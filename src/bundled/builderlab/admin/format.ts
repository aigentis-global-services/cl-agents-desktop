import {
  formatDate,
  formatNumber,
  formatUsd,
  formatList,
} from "../../../i18n/format";
import { managementTimestamp } from "../management-date";
import { defineMessages, type MessageDescriptor } from "react-intl";
import type {
  ConnectionKind,
  ConnectionStatus,
  MemberRole,
  AgentStatus,
  ChannelRole,
  LocalAccess,
  ModelStatus,
  OrganizationStatus,
  Person,
  RuntimeState,
  SuspendedReason,
  Verification,
  VolumeState,
  WorkspaceStatus,
} from "./schema";

import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const formatText = plain(
  defineMessages({
    harnessColmenisAgent: {
      id: "admin.format.harnessColmenisAgent",
      defaultMessage: "Colmenis agent",
    },
    kindCustomerBedrock: {
      id: "admin.format.kindCustomerBedrock",
      defaultMessage: "Your Amazon Bedrock",
    },
    kindCustomerAnthropic: {
      id: "admin.format.kindCustomerAnthropic",
      defaultMessage: "Anthropic API key",
    },
    kindCustomerOpenai: {
      id: "admin.format.kindCustomerOpenai",
      defaultMessage: "OpenAI-compatible endpoint",
    },
    kindOther: {
      id: "admin.format.kindOther",
      defaultMessage: "Other connection",
    },
    connectionPending: {
      id: "admin.format.connectionPending",
      defaultMessage: "Not verified yet",
    },
    connectionActive: {
      id: "admin.format.connectionActive",
      defaultMessage: "Verified",
    },
    connectionFailed: {
      id: "admin.format.connectionFailed",
      defaultMessage: "Verification failed",
    },
    statusUnknown: {
      id: "admin.format.statusUnknown",
      defaultMessage: "Status unknown",
    },
    orgActive: { id: "admin.format.orgActive", defaultMessage: "Active" },
    orgSuspended: {
      id: "admin.format.orgSuspended",
      defaultMessage: "Suspended",
    },
    orgOffboarding: {
      id: "admin.format.orgOffboarding",
      defaultMessage: "Being offboarded",
    },
    orgNotProvisioned: {
      id: "admin.format.orgNotProvisioned",
      defaultMessage: "Not set up yet",
    },
    workspaceActive: {
      id: "admin.format.workspaceActive",
      defaultMessage: "Active",
    },
    workspaceDeleting: {
      id: "admin.format.workspaceDeleting",
      defaultMessage: "Being deleted",
    },
    volumeProvisioning: {
      id: "admin.format.volumeProvisioning",
      defaultMessage: "Storage is being prepared",
    },
    volumeReady: {
      id: "admin.format.volumeReady",
      defaultMessage: "Storage ready",
    },
    volumeFailed: {
      id: "admin.format.volumeFailed",
      defaultMessage: "Storage setup failed",
    },
    volumePurged: {
      id: "admin.format.volumePurged",
      defaultMessage: "Storage removed",
    },
    volumeUnknown: {
      id: "admin.format.volumeUnknown",
      defaultMessage: "Storage status unknown",
    },
    roleMember: { id: "admin.format.roleMember", defaultMessage: "Member" },
    roleAdmin: { id: "admin.format.roleAdmin", defaultMessage: "Admin" },
    roleUnknown: {
      id: "admin.format.roleUnknown",
      defaultMessage: "Role unknown",
    },
    verifyAccessDenied: {
      id: "admin.format.verifyAccessDenied",
      defaultMessage:
        "Access was refused. Check the role’s trust policy and permissions.",
    },
    verifyNotFound: {
      id: "admin.format.verifyNotFound",
      defaultMessage: "The model or endpoint wasn’t found.",
    },
    verifyInvalidCredentials: {
      id: "admin.format.verifyInvalidCredentials",
      defaultMessage: "The credentials were rejected.",
    },
    verifyTimeout: {
      id: "admin.format.verifyTimeout",
      defaultMessage: "The check timed out.",
    },
    verifyUpstreamError: {
      id: "admin.format.verifyUpstreamError",
      defaultMessage: "The provider returned an error.",
    },
    verifyFailedGeneric: {
      id: "admin.format.verifyFailedGeneric",
      defaultMessage: "The check failed.",
    },
    verifyNone: {
      id: "admin.format.verifyNone",
      defaultMessage: "Not checked yet",
    },
    verifyWorkedOn: {
      id: "admin.format.verifyWorkedOn",
      defaultMessage: "Worked on {when}",
    },
    verifyWorked: { id: "admin.format.verifyWorked", defaultMessage: "Worked" },
    verifyFailedOn: {
      id: "admin.format.verifyFailedOn",
      defaultMessage: "{reason} ({when})",
    },
    verifyUnknown: {
      id: "admin.format.verifyUnknown",
      defaultMessage: "Check result unknown",
    },
    effortLow: { id: "admin.format.effortLow", defaultMessage: "Low" },
    effortMedium: { id: "admin.format.effortMedium", defaultMessage: "Medium" },
    effortHigh: { id: "admin.format.effortHigh", defaultMessage: "High" },
    agentUnattested: {
      id: "admin.format.agentUnattested",
      defaultMessage: "Not verified yet",
    },
    agentActive: { id: "admin.format.agentActive", defaultMessage: "Active" },
    agentSuspended: {
      id: "admin.format.agentSuspended",
      defaultMessage: "Suspended",
    },
    agentMoving: { id: "admin.format.agentMoving", defaultMessage: "Moving" },
    stateUnknown: {
      id: "admin.format.stateUnknown",
      defaultMessage: "State unknown",
    },
    runtimePending: {
      id: "admin.format.runtimePending",
      defaultMessage: "Starting",
    },
    runtimeRunning: {
      id: "admin.format.runtimeRunning",
      defaultMessage: "Running",
    },
    runtimeStopped: {
      id: "admin.format.runtimeStopped",
      defaultMessage: "Stopped",
    },
    runtimeFailed: {
      id: "admin.format.runtimeFailed",
      defaultMessage: "Failed",
    },
    suspendedAdmin: {
      id: "admin.format.suspendedAdmin",
      defaultMessage: "Suspended by an administrator.",
    },
    suspendedOwnerInactive: {
      id: "admin.format.suspendedOwnerInactive",
      defaultMessage:
        "Suspended because its owner left the organization or can no longer use remote agents.",
    },
    suspendedOrganization: {
      id: "admin.format.suspendedOrganization",
      defaultMessage: "Suspended because the organization is suspended.",
    },
    suspendedGeneric: {
      id: "admin.format.suspendedGeneric",
      defaultMessage: "Suspended.",
    },
    modelSetupRequired: {
      id: "admin.format.modelSetupRequired",
      defaultMessage: "Model setup is required.",
    },
    modelUnavailable: {
      id: "admin.format.modelUnavailable",
      defaultMessage: "Its model isn’t available in the community.",
    },
    modelEffortUnsupported: {
      id: "admin.format.modelEffortUnsupported",
      defaultMessage: "Its model doesn’t support the chosen effort.",
    },
    people: {
      id: "admin.format.people",
      defaultMessage: "{count, plural, one {# person} other {# people}}",
    },
    channels: {
      id: "admin.format.channels",
      defaultMessage: "{count, plural, one {# channel} other {# channels}}",
    },
    agents: {
      id: "admin.format.agents",
      defaultMessage: "{count, plural, one {# agent} other {# agents}}",
    },
    messages: {
      id: "admin.format.messages",
      defaultMessage: "{count, plural, one {# message} other {# messages}}",
    },
    onlyOwner: {
      id: "admin.format.onlyOwner",
      defaultMessage: "Only the owner",
    },
    sharingOffNote: {
      id: "admin.format.sharingOffNote",
      defaultMessage:
        "Sharing is turned off on this server. The saved {shared} have no effect.",
    },
    sharingOff: {
      id: "admin.format.sharingOff",
      defaultMessage: "Sharing is turned off on this server.",
    },
    ownerAnd: {
      id: "admin.format.ownerAnd",
      defaultMessage: "Owner, {shared}",
    },
    roleColmenisUser: {
      id: "admin.format.roleColmenisUser",
      defaultMessage: "Colmenis access",
    },
    roleColmenisAgents: {
      id: "admin.format.roleColmenisAgents",
      defaultMessage: "Agent enrollment",
    },
    roleRemoteAgents: {
      id: "admin.format.roleRemoteAgents",
      defaultMessage: "Remote agents",
    },
    roleDecisions: {
      id: "admin.format.roleDecisions",
      defaultMessage: "Decisions",
    },
    roleTranscription: {
      id: "admin.format.roleTranscription",
      defaultMessage: "Transcription",
    },
    roleCommunityAdmin: {
      id: "admin.format.roleCommunityAdmin",
      defaultMessage: "Community administrator",
    },
    roleOrgAdmin: {
      id: "admin.format.roleOrgAdmin",
      defaultMessage: "Organization admin role",
    },
    noAgents: { id: "admin.format.noAgents", defaultMessage: "No agents" },
    localActive: { id: "admin.format.localActive", defaultMessage: "Active" },
    localInactive: {
      id: "admin.format.localInactive",
      defaultMessage: "Inactive",
    },
    localRevoked: {
      id: "admin.format.localRevoked",
      defaultMessage: "Revoked",
    },
    localUnknown: {
      id: "admin.format.localUnknown",
      defaultMessage: "Unknown",
    },
    channelOwner: { id: "admin.format.channelOwner", defaultMessage: "Owner" },
    channelAdmin: { id: "admin.format.channelAdmin", defaultMessage: "Admin" },
    channelMember: {
      id: "admin.format.channelMember",
      defaultMessage: "Member",
    },
    channelGuest: { id: "admin.format.channelGuest", defaultMessage: "Guest" },
    channelBot: { id: "admin.format.channelBot", defaultMessage: "Bot" },
  }),
);

const t = (
  message: MessageDescriptor,
  values?: Record<string, string | number>,
) => activeIntl().formatMessage(message, values);

const HARNESS_LABELS: Record<string, () => string> = {
  "colmenis-agent": () => t(formatText.harnessColmenisAgent),
  goose: () => "Goose",
  "claude-code": () => "Claude Code",
};
/** A harness this client has no name for is shown as the server sent it. */
export const harnessLabel = (id: string) => HARNESS_LABELS[id]?.() ?? id;

export const kindLabel = (kind: ConnectionKind) =>
  ({
    aigentis_bedrock: "aiGentis Bedrock",
    customer_bedrock: t(formatText.kindCustomerBedrock),
    customer_anthropic: t(formatText.kindCustomerAnthropic),
    customer_openai_compatible: t(formatText.kindCustomerOpenai),
    unknown: t(formatText.kindOther),
  })[kind];

export const connectionStatusLabel = (status: ConnectionStatus) =>
  ({
    pending_verification: t(formatText.connectionPending),
    active: t(formatText.connectionActive),
    failed: t(formatText.connectionFailed),
    unknown: t(formatText.statusUnknown),
  })[status];

export const organizationStatusLabel = (status: OrganizationStatus) =>
  ({
    active: t(formatText.orgActive),
    suspended: t(formatText.orgSuspended),
    offboarding: t(formatText.orgOffboarding),
    not_provisioned: t(formatText.orgNotProvisioned),
    unknown: t(formatText.statusUnknown),
  })[status];

export const workspaceStatusLabel = (status: WorkspaceStatus) =>
  ({
    active: t(formatText.workspaceActive),
    deleting: t(formatText.workspaceDeleting),
    unknown: t(formatText.statusUnknown),
  })[status];

export const volumeLabel = (state: VolumeState) =>
  ({
    provisioning: t(formatText.volumeProvisioning),
    ready: t(formatText.volumeReady),
    failed: t(formatText.volumeFailed),
    purged: t(formatText.volumePurged),
    unknown: t(formatText.volumeUnknown),
  })[state];

export const roleLabel = (role: MemberRole) =>
  ({
    member: t(formatText.roleMember),
    admin: t(formatText.roleAdmin),
    unknown: t(formatText.roleUnknown),
  })[role];

const VERIFICATION_REASONS: Record<string, MessageDescriptor> = {
  access_denied: formatText.verifyAccessDenied,
  not_found: formatText.verifyNotFound,
  invalid_credentials: formatText.verifyInvalidCredentials,
  timeout: formatText.verifyTimeout,
  upstream_error: formatText.verifyUpstreamError,
};
/** A date for people, in the device's time zone and the UI language. */
const shortDate = (value: unknown) => {
  const timestamp = managementTimestamp(value);
  return timestamp === undefined
    ? undefined
    : formatDate(timestamp, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
};
export function verificationText(verification: Verification | null): string {
  if (!verification) return t(formatText.verifyNone);
  const when = shortDate(verification.at);
  if (verification.result === "succeeded")
    return when
      ? t(formatText.verifyWorkedOn, { when })
      : t(formatText.verifyWorked);
  if (verification.result === "failed") {
    const known = verification.errorCode
      ? VERIFICATION_REASONS[verification.errorCode]
      : undefined;
    const reason = known ? t(known) : t(formatText.verifyFailedGeneric);
    return when ? t(formatText.verifyFailedOn, { reason, when }) : reason;
  }
  return t(formatText.verifyUnknown);
}

const EFFORTS: Record<string, MessageDescriptor> = {
  low: formatText.effortLow,
  medium: formatText.effortMedium,
  high: formatText.effortHigh,
};
export const effortLabel = (effort: string) => {
  const known = EFFORTS[effort];
  return known
    ? t(known)
    : effort
      ? effort.charAt(0).toUpperCase() + effort.slice(1)
      : effort;
};

/** Who someone is: their name and email when the directory gave them, else the subject. */
export const personLabel = (person: Person) =>
  person.name && person.email
    ? `${person.name} (${person.email})`
    : (person.name ?? person.email ?? person.subject);

export const money = (value: number) =>
  formatUsd(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const amount = (value: number) =>
  formatNumber(value, { maximumFractionDigits: 1 });

export const date = (value: string | null) => (value && shortDate(value)) || "";

/** Usage amounts are shown to the cent, or to the fourth decimal for fractions of one. */
export const spendMoney = (value: number) =>
  formatUsd(value, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
export const count = (value: number) =>
  formatNumber(value, { maximumFractionDigits: 0 });

export const dateTime = (value: string | null) => {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time)
    ? formatDate(time, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
};

export const agentStatusLabel = (status: AgentStatus) =>
  ({
    unattested: t(formatText.agentUnattested),
    active: t(formatText.agentActive),
    suspended: t(formatText.agentSuspended),
    moving: t(formatText.agentMoving),
    unknown: t(formatText.statusUnknown),
  })[status];

export const runtimeStateLabel = (state: RuntimeState) =>
  ({
    pending: t(formatText.runtimePending),
    running: t(formatText.runtimeRunning),
    stopped: t(formatText.runtimeStopped),
    failed: t(formatText.runtimeFailed),
    unknown: t(formatText.stateUnknown),
  })[state];

export const suspendedReasonText = (reason: SuspendedReason | null) =>
  reason === "admin"
    ? t(formatText.suspendedAdmin)
    : reason === "owner_inactive"
      ? t(formatText.suspendedOwnerInactive)
      : reason === "organization_suspended"
        ? t(formatText.suspendedOrganization)
        : t(formatText.suspendedGeneric);

export const modelStatusText = (status: ModelStatus | null) =>
  status === null
    ? undefined
    : {
        valid: undefined,
        setup_required: t(formatText.modelSetupRequired),
        model_unavailable: t(formatText.modelUnavailable),
        effort_unsupported: t(formatText.modelEffortUnsupported),
        unknown: undefined,
      }[status];

/** Who can instruct an agent besides its owner. */
export function accessText(access: {
  sharing: boolean;
  people: number;
  channels: number;
}) {
  const shared = [
    access.people ? t(formatText.people, { count: access.people }) : "",
    access.channels ? t(formatText.channels, { count: access.channels }) : "",
  ].filter(Boolean);
  if (!access.sharing)
    return {
      summary: t(formatText.onlyOwner),
      note: shared.length
        ? t(formatText.sharingOffNote, { shared: formatList(shared) })
        : t(formatText.sharingOff),
    };
  return {
    summary: shared.length
      ? t(formatText.ownerAnd, { shared: shared.join(", ") })
      : t(formatText.onlyOwner),
    note: undefined,
  };
}

const ROLE_LABELS: Record<string, MessageDescriptor> = {
  "colmenis-user": formatText.roleColmenisUser,
  "colmenis-agents": formatText.roleColmenisAgents,
  "colmenis-remote-agents": formatText.roleRemoteAgents,
  "colmenis-decisions": formatText.roleDecisions,
  "colmenis-transcription": formatText.roleTranscription,
  "colmenis-community-admin": formatText.roleCommunityAdmin,
  "colmenis-org-admin": formatText.roleOrgAdmin,
};
/** A Keycloak role this client has no name for is shown as the server sent it.
 * TODO(rename-cleanup): realms not yet migrated still send the `buzz-` names
 * from before the Colmenis rename. */
export const keycloakRoleLabel = (role: string) => {
  const known = ROLE_LABELS[role.replace(/^buzz-/, "colmenis-")];
  return known ? t(known) : role;
};

export const agentCount = (n: number) =>
  n === 0 ? t(formatText.noAgents) : t(formatText.agents, { count: n });

export const localAccessLabel = (access: LocalAccess) =>
  ({
    active: t(formatText.localActive),
    inactive: t(formatText.localInactive),
    revoked: t(formatText.localRevoked),
    unknown: t(formatText.localUnknown),
  })[access];

export const channelRoleLabel = (role: ChannelRole) =>
  ({
    owner: t(formatText.channelOwner),
    admin: t(formatText.channelAdmin),
    member: t(formatText.channelMember),
    guest: t(formatText.channelGuest),
    bot: t(formatText.channelBot),
    unknown: t(formatText.roleUnknown),
  })[role];

export const channelCount = (n: number) => t(formatText.channels, { count: n });
export const messageCount = (n: number) => t(formatText.messages, { count: n });

/** A size in bytes, as the largest unit that keeps it above one. */
export const fileSize = (bytes: number) => {
  const units = ["B", "KiB", "MiB", "GiB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const shown = formatNumber(value, {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  });
  return `${shown} ${units[unit]}`;
};
