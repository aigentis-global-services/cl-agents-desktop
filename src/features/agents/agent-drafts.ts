/** An agent change an agent in the cloud asked for, kept by the runtime until
 * its owner reviews it, so it survives an owner who is offline. */
export type AgentDraft = Readonly<{
  id: string;
  action: "create" | "update";
  /** `pending_admin_approval`: the person may not create agents in the
   * community, so its administrators answer it (D97). */
  status:
    | "pending"
    | "pending_admin_approval"
    | "approved"
    | "rejected"
    | "expired";
  community: string | undefined;
  requestId: string;
  requestedByName: string;
  requestedById: string;
  /** The agent an update changes. */
  targetId: string | undefined;
  targetName: string | undefined;
  name: string | undefined;
  instructions: string | undefined;
  modelId: string | undefined;
  reasoningEffort: string | undefined;
  createdAt: number | undefined;
  expiresAt: number | undefined;
}>;

/** What the runtime made when a create draft was approved. It starts
 * unattested, so the owner's device must attest it. */
export type ApprovedDraft = Readonly<{
  draft: AgentDraft;
  agent:
    | Readonly<{ id: string; name: string; pubkey: string; status: string }>
    | undefined;
}>;

/** A proposal the person sent to their community's administrators (D97),
 * with the agent an approval created for them. */
export type RequestedDraft = ApprovedDraft;

export type AgentDraftsState = Readonly<{
  status: "idle" | "loading" | "ready" | "error";
  drafts: readonly AgentDraft[];
  /** Sent to the administrators: waiting, or answered in the last 7 days. */
  requested?: readonly RequestedDraft[];
  error?: string;
}>;

/** A hosted provider's drafts for the signed-in owner. */
export type RemoteDrafts = Readonly<{
  list(
    input: Readonly<{ signal: AbortSignal }>,
  ): Promise<readonly AgentDraft[]>;
  approve(
    input: Readonly<{ draftId: string; signal: AbortSignal }>,
  ): Promise<ApprovedDraft>;
  reject(
    input: Readonly<{ draftId: string; signal: AbortSignal }>,
  ): Promise<AgentDraft>;
  /** The proposals the person sent to their administrators (D97). */
  requested?(
    input: Readonly<{ signal: AbortSignal }>,
  ): Promise<readonly RequestedDraft[]>;
}>;

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;
const time = (value: unknown) => {
  const parsed = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** Reads one draft as the runtime sends it; anything malformed is refused. */
export function parseAgentDraft(value: unknown): AgentDraft {
  const row = value as Record<string, unknown> | null;
  const payload = row?.payload as Record<string, unknown> | null | undefined;
  if (
    !row ||
    typeof row !== "object" ||
    !text(row.draft_id) ||
    (row.action !== "create" && row.action !== "update") ||
    ![
      "pending",
      "pending_admin_approval",
      "approved",
      "rejected",
      "expired",
    ].includes(String(row.status)) ||
    (payload !== undefined && (payload === null || typeof payload !== "object"))
  )
    throw new Error("Builderlab returned an invalid agent draft.");
  return {
    id: row.draft_id as string,
    action: row.action,
    status: row.status as AgentDraft["status"],
    community: text(row.community_url),
    requestId: text(row.request_id) ?? "",
    requestedByName: text(row.requested_by_agent_name) ?? "An agent",
    requestedById: text(row.requested_by_agent_id) ?? "",
    targetId: text(row.target_agent_id),
    targetName: text(payload?.target_agent_name),
    name: text(payload?.agent_name),
    instructions: text(payload?.agent_instructions),
    modelId: text(payload?.model_id),
    reasoningEffort: text(payload?.reasoning_effort),
    createdAt: time(row.created_at),
    expiresAt: time(row.expires_at),
  };
}

const DRAFT_ERRORS: Record<string, string> = {
  not_found: "This proposal no longer exists.",
  draft_resolved: "This proposal was already answered.",
  draft_expired: "This proposal expired. Ask the agent to propose it again.",
  limit_reached: "Your remote agent limit has been reached.",
  name_conflict: "Another agent already has this name.",
  model_not_offered: "This community does not offer the proposed model.",
  pending_registration:
    "Finish setup for an existing agent before approving another.",
  community_unavailable: "This community is not available right now.",
  draft_awaiting_admin:
    "This proposal is waiting for your community's administrators.",
  requester_not_member:
    "You are no longer a member of this community, so the agent can't be created for you.",
};

/** User-facing text for a runtime refusal of a draft route. */
export function draftErrorMessage(status: number, code: string | undefined) {
  return (
    (code && DRAFT_ERRORS[code]) ||
    (status === 404 ? DRAFT_ERRORS.not_found : undefined) ||
    `Builderlab request failed (HTTP ${status}).`
  );
}

/** Codes after which the draft can no longer be answered, so it leaves the list. */
export const DRAFT_GONE = new Set([
  "not_found",
  "draft_resolved",
  "draft_expired",
  "draft_awaiting_admin",
]);
