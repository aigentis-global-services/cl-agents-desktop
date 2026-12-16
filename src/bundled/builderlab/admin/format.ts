import { managementDate } from "../management-date";
import type {
  ConnectionKind,
  ConnectionStatus,
  MemberRole,
  OrganizationStatus,
  Person,
  Verification,
  VolumeState,
  WorkspaceStatus,
} from "./schema";

const HARNESS_LABELS: Record<string, string> = {
  "buzz-agent": "Colmenis agent",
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
