import { managementDate } from "../management-date";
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

const HARNESS_LABELS: Record<string, string> = {
  "colmenis-agent": "Colmenis agent",
  goose: "Goose",
  "claude-code": "Claude Code",
};
/** A harness this client has no name for is shown as the server sent it. */
export const harnessLabel = (id: string) => HARNESS_LABELS[id] ?? id;

const KIND_LABELS: Record<Exclude<ConnectionKind, "unknown">, string> = {
  aigentis_bedrock: "aiGentis Bedrock",
  customer_bedrock: "Your Amazon Bedrock",
  customer_anthropic: "Anthropic API key",
  customer_openai_compatible: "OpenAI-compatible endpoint",
};
export const kindLabel = (kind: ConnectionKind) =>
  kind === "unknown" ? "Other connection" : KIND_LABELS[kind];

export const connectionStatusLabel = (status: ConnectionStatus) =>
  ({
    pending_verification: "Not verified yet",
    active: "Verified",
    failed: "Verification failed",
    unknown: "Status unknown",
  })[status];

export const organizationStatusLabel = (status: OrganizationStatus) =>
  ({
    active: "Active",
    suspended: "Suspended",
    offboarding: "Being offboarded",
    not_provisioned: "Not set up yet",
    unknown: "Status unknown",
  })[status];

export const workspaceStatusLabel = (status: WorkspaceStatus) =>
  ({ active: "Active", deleting: "Being deleted", unknown: "Status unknown" })[
    status
  ];

export const volumeLabel = (state: VolumeState) =>
  ({
    provisioning: "Storage is being prepared",
    ready: "Storage ready",
    failed: "Storage setup failed",
    purged: "Storage removed",
    unknown: "Storage status unknown",
  })[state];

export const roleLabel = (role: MemberRole) =>
  ({ member: "Member", admin: "Admin", unknown: "Role unknown" })[role];

const VERIFICATION_REASONS: Record<string, string> = {
  access_denied:
    "Access was refused. Check the role’s trust policy and permissions.",
  not_found: "The model or endpoint wasn’t found.",
  invalid_credentials: "The credentials were rejected.",
  timeout: "The check timed out.",
  upstream_error: "The provider returned an error.",
};
export function verificationText(verification: Verification | null): string {
  if (!verification) return "Not checked yet";
  const when = managementDate(verification.at);
  if (verification.result === "succeeded")
    return when ? `Worked on ${when}` : "Worked";
  if (verification.result === "failed")
    return `${
      (verification.errorCode &&
        VERIFICATION_REASONS[verification.errorCode]) ||
      "The check failed."
    }${when ? ` (${when})` : ""}`;
  return "Check result unknown";
}

export const effortLabel = (effort: string) =>
  effort ? effort.charAt(0).toUpperCase() + effort.slice(1) : effort;

/** Who someone is: their name and email when the directory gave them, else the subject. */
export const personLabel = (person: Person) =>
  person.name && person.email
    ? `${person.name} (${person.email})`
    : (person.name ?? person.email ?? person.subject);

const usd = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});
export const money = (value: number) => usd.format(value);
export const amount = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value);

export const date = (value: string | null) =>
  (value && managementDate(value)) || "";

/** Usage amounts are shown to the cent, or to the fourth decimal for fractions of one. */
const spendFormat = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
export const spendMoney = (value: number) => spendFormat.format(value);
export const count = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);

export const dateTime = (value: string | null) => {
  const time = value ? Date.parse(value) : NaN;
  return Number.isFinite(time)
    ? new Date(time).toLocaleString(undefined, {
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
    unattested: "Not verified yet",
    active: "Active",
    suspended: "Suspended",
    moving: "Moving",
    unknown: "Status unknown",
  })[status];

export const runtimeStateLabel = (state: RuntimeState) =>
  ({
    pending: "Starting",
    running: "Running",
    stopped: "Stopped",
    failed: "Failed",
    unknown: "State unknown",
  })[state];

export const suspendedReasonText = (reason: SuspendedReason | null) =>
  reason === "admin"
    ? "Suspended by an administrator."
    : reason === "owner_inactive"
      ? "Suspended because its owner left the organization or can no longer use remote agents."
      : reason === "organization_suspended"
        ? "Suspended because the organization is suspended."
        : "Suspended.";

export const modelStatusText = (status: ModelStatus | null) =>
  status === null
    ? undefined
    : {
        valid: undefined,
        setup_required: "Model setup is required.",
        model_unavailable: "Its model isn’t available in the community.",
        effort_unsupported: "Its model doesn’t support the chosen effort.",
        unknown: undefined,
      }[status];

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;
/** Who can instruct an agent besides its owner. */
export function accessText(access: {
  sharing: boolean;
  people: number;
  channels: number;
}) {
  const shared = [
    access.people ? plural(access.people, "person", "people") : "",
    access.channels ? plural(access.channels, "channel", "channels") : "",
  ].filter(Boolean);
  if (!access.sharing)
    return {
      summary: "Only the owner",
      note: shared.length
        ? `Sharing is turned off on this server. The saved ${shared.join(" and ")} have no effect.`
        : "Sharing is turned off on this server.",
    };
  return {
    summary: shared.length ? `Owner, ${shared.join(", ")}` : "Only the owner",
    note: undefined,
  };
}

const ROLE_LABELS: Record<string, string> = {
  "colmenis-user": "Colmenis access",
  "colmenis-agents": "Agent enrollment",
  "colmenis-remote-agents": "Remote agents",
  "colmenis-decisions": "Decisions",
  "colmenis-transcription": "Transcription",
  "colmenis-community-admin": "Community administrator",
  "colmenis-org-admin": "Organization admin role",
};
/** A Keycloak role this client has no name for is shown as the server sent it.
 * TODO(rename-cleanup): realms not yet migrated still send the `buzz-` names
 * from before the Colmenis rename. */
export const keycloakRoleLabel = (role: string) =>
  ROLE_LABELS[role.replace(/^buzz-/, "colmenis-")] ?? role;

export const agentCount = (n: number) =>
  n === 0 ? "No agents" : plural(n, "agent", "agents");

export const localAccessLabel = (access: LocalAccess) =>
  ({
    active: "Active",
    inactive: "Inactive",
    revoked: "Revoked",
    unknown: "Unknown",
  })[access];

export const channelRoleLabel = (role: ChannelRole) =>
  ({
    owner: "Owner",
    admin: "Admin",
    member: "Member",
    guest: "Guest",
    bot: "Bot",
    unknown: "Role unknown",
  })[role];

export const channelCount = (n: number) => plural(n, "channel", "channels");
export const messageCount = (n: number) => plural(n, "message", "messages");

/** A size in bytes, as the largest unit that keeps it above one. */
export const fileSize = (bytes: number) => {
  const units = ["B", "KiB", "MiB", "GiB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const shown = new Intl.NumberFormat(undefined, {
    maximumFractionDigits: unit === 0 ? 0 : 1,
  }).format(value);
  return `${shown} ${units[unit]}`;
};
