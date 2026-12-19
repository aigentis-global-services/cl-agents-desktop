// Organization agents run on the organization's AI gateway with their person's
// key, never on a personal key or subscription. Native code holds the key
// (`src-tauri/src/org_gateway.rs`) and gives it to the harness process of an
// organization agent that asks for the `org-gateway` secret; this module only
// decides which agents are organization agents and reads the key's status,
// which never carries the key.
import { invoke } from "@tauri-apps/api/core";
import { coversCommunity } from "../federated-identity/community-hosts";
import type { FederatedIdentity } from "../federated-identity/service";

/** The secret an organization agent's harness process asks native for. */
export const ORG_GATEWAY_SECRET = "org-gateway" as const;

/** What a harness that cannot use the gateway says to an organization agent. */
export const ORGANIZATION_HARNESS =
  "Organization agents run on Claude Code or goose through the organization's AI gateway.";

export type OrgGatewayStatus = Readonly<{
  state:
    | "ready"
    | "revoked"
    | "not_allowed"
    | "no_workspace"
    | "no_models"
    | "signed_out"
    | "unavailable";
  baseUrl?: string;
  models?: readonly string[];
  defaultModel?: string;
  /** Unix seconds. */
  expiresAt?: number;
  monthlyBudgetUsd?: number;
}>;

/** Whether an agent whose community is `relay` (a `wss://` or `https://`
 * origin) is an organization agent. */
export type OrganizationAgents = (relay: string | undefined) => boolean;

/** An agent is an organization agent when its community is one of the
 * organization's community hosts, in a build that signs in with one. That
 * holds while the session is not signed in too: the launch then fails and
 * says so, where a personal key would silently escape the organization. */
export function organizationAgents(
  identity: Pick<FederatedIdentity, "snapshot"> | undefined,
): OrganizationAgents {
  return (relay) => {
    if (!identity || !relay) return false;
    const { authority } = identity.snapshot();
    return !!authority && coversCommunity(authority.communityHosts, relay);
  };
}

/** The identity this build's agents are judged by, only in a build that signs
 * in with the organization's identity. */
export const organizationBuild = () =>
  import.meta.env.VITE_COLMENIS_FEDERATED_IDENTITY === "1";

/** The gateway as native reports it: never the key. */
export async function orgGatewayStatus(): Promise<OrgGatewayStatus> {
  try {
    return await invoke<OrgGatewayStatus>("org_gateway_status");
  } catch {
    return { state: "unavailable" };
  }
}

/** `requested` when the gateway offers it, else undefined: use its default. */
export function gatewayModel(
  status: OrgGatewayStatus | undefined,
  requested: string,
) {
  return requested && status?.models?.includes(requested)
    ? requested
    : undefined;
}

/** Why the gateway cannot run an agent, or undefined when it can. */
export function refusal(status: OrgGatewayStatus) {
  switch (status.state) {
    case "ready":
      return undefined;
    case "revoked":
      return "Your organization revoked your access to its AI gateway. Ask an administrator to restore it.";
    case "not_allowed":
      return "Your account may not use agents in your organization.";
    case "no_workspace":
      return "Your organization has no workspace for you yet. Ask an administrator.";
    case "no_models":
      return "Your organization's workspace allows no model yet. Ask an administrator.";
    case "signed_out":
      return "Sign in to your organization to run its agents.";
    case "unavailable":
      return "The organization's AI gateway is unavailable. Try again in a moment.";
  }
}
