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
  /** The form's values: the proposal with the resolver's saved edits applied. */
  name: string | undefined;
  purpose: string | undefined;
  instructions: string | undefined;
  modelId: string | undefined;
  reasoningEffort: string | undefined;
  /** The channels the proposed agent should join, as the form lists them. */
  channelIds: readonly string[];
  /** Who answers it: the person who asked for the agent, or else the owner of
   * the agent that proposed it. */
  resolver: "requester" | "owner";
  /** The person who asked the agent for this proposal, when known. */
  requestedByPubkey: string | undefined;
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

/** What a resolver changes in a create draft. A field left out stays; `null`
 * clears a purpose, the model or the channels. */
export type DraftChanges = Readonly<{
  name?: string;
  purpose?: string | null;
  instructions?: string;
  model?: Readonly<{ modelId: string; reasoningEffort: string }> | null;
  channelIds?: readonly string[] | null;
}>;

/** One model of a community's catalog. */
export type RemoteAgentModel = Readonly<{
  id: string;
  displayName: string;
  supportedReasoningEfforts: readonly string[];
  /** Served on low-latency inference hardware, such as Cerebras. */
  fast?: boolean;
  /** What it suits: `chat`, `code`, `analysis` or `fast`. */
  purposes?: readonly string[];
  costTier?: "low" | "medium" | "high";
  description?: string;
  /** False while a budget is reached; a catalog that says nothing offers it. */
  available?: boolean;
}>;

export type ModelRecommendation = Readonly<{
  modelId: string;
  reasoningEffort: string;
  explanation: string;
}>;

export type RemoteAgentModelCatalog = Readonly<{
  models: readonly RemoteAgentModel[];
  /** Builderlab's creation default; present only when the catalog offers it. */
  recommended?: Readonly<{ modelId: string; reasoningEffort: string }>;
  /** The best available model for the requested purpose. */
  recommendation?: ModelRecommendation;
  /** Why there is no recommendation: `none_allowed`, `none_available`,
   * `budget_reached`, or a reason a newer server added. */
  recommendationUnavailable?: string;
}>;

/** A hosted provider's drafts for the signed-in owner. */
export type RemoteDrafts = Readonly<{
  list(
    input: Readonly<{ signal: AbortSignal }>,
  ): Promise<readonly AgentDraft[]>;
  update(
    input: Readonly<{
      draftId: string;
      changes: DraftChanges;
      signal: AbortSignal;
    }>,
  ): Promise<AgentDraft>;
  /** The models the draft's community offers, with a recommendation. */
  catalog(
    input: Readonly<{
      community: string;
      purpose?: string;
      locale?: string;
      signal: AbortSignal;
    }>,
  ): Promise<RemoteAgentModelCatalog>;
  approve(
    input: Readonly<{
      draftId: string;
      changes?: DraftChanges;
      signal: AbortSignal;
    }>,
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
const record = (value: unknown) =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && !!item)
    : undefined;
const time = (value: unknown) => {
  const parsed = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** Reads one draft as the runtime sends it; anything malformed is refused. */
export function parseAgentDraft(value: unknown): AgentDraft {
  const row = value as Record<string, unknown> | null;
  const payload = row?.payload as Record<string, unknown> | null | undefined;
  // Runtimes from before guided creation send no `form`: the proposal is it.
  const form = record(row?.form);
  const source = form ?? payload;
  const single = text(payload?.channel_id);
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
    name: text(source?.agent_name),
    purpose: text(source?.purpose),
    instructions: text(source?.agent_instructions),
    modelId: text(source?.model_id),
    reasoningEffort: text(source?.reasoning_effort),
    channelIds:
      strings(source?.channel_ids) ?? (!form && single ? [single] : []),
    resolver: row.resolver === "requester" ? "requester" : "owner",
    requestedByPubkey: /^[0-9a-f]{64}$/.test(String(row.requested_by_pubkey))
      ? (row.requested_by_pubkey as string)
      : undefined,
    createdAt: time(row.created_at),
    expiresAt: time(row.expires_at),
  };
}

export const AGENT_CREATION_DENIED =
  "You can't create agents in this community; ask a community admin.";

const DRAFT_ERRORS: Record<string, string> = {
  not_found: "This proposal no longer exists.",
  draft_resolved: "This proposal was already answered.",
  draft_expired: "This proposal expired. Ask the agent to propose it again.",
  limit_reached: "Your remote agent limit has been reached.",
  name_conflict: "Another agent already has this name.",
  model_not_offered: "This community does not offer the chosen model.",
  pending_registration:
    "Finish setup for an existing agent before approving another.",
  community_unavailable: "This community is not available right now.",
  draft_awaiting_admin:
    "This proposal is waiting for your community's administrators.",
  requester_not_member:
    "You are no longer a member of this community, so the agent can't be created for you.",
};

/** User-facing text for a runtime refusal of a draft route. */
export function draftErrorMessage(
  status: number,
  code: string | undefined,
  reason?: string,
) {
  return (
    (code === "authorization_denied" && reason === "agent_creation"
      ? AGENT_CREATION_DENIED
      : undefined) ||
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

export const MAX_DRAFT_INSTRUCTIONS = 20_000;
export const MAX_DRAFT_PURPOSE = 200;
export const MAX_DRAFT_CHANNELS = 10;
const AGENT_NAME = /^[\w .-]{1,64}$/;

/** The create-draft form as its fields hold it. */
export type DraftForm = Readonly<{
  name: string;
  purpose: string;
  instructions: string;
  channelIds: readonly string[];
  modelId: string;
  reasoningEffort: string;
}>;
export type DraftFormErrors = Partial<
  Record<"name" | "purpose" | "instructions" | "channels" | "model", string>
>;

export const draftFormOf = (draft: AgentDraft): DraftForm => ({
  name: draft.name ?? "",
  purpose: draft.purpose ?? "",
  instructions: draft.instructions ?? "",
  channelIds: draft.channelIds,
  modelId: draft.modelId ?? "",
  reasoningEffort: draft.reasoningEffort ?? "",
});

/** Why the catalog recommends no model, in words for the person. */
export function recommendationUnavailableText(code: string) {
  switch (code) {
    case "none_allowed":
      return "This community allows no model your organization offers.";
    case "budget_reached":
      return "The monthly budget for models is reached.";
    case "none_available":
      return "No model is available right now.";
    default:
      return "No model is available for this community right now.";
  }
}

/** The register-agent and update-agent rules, applied before anything is sent.
 * `catalog` is absent while it loads or could not be read: the model is not
 * judged then. */
export function validateDraftForm(
  form: DraftForm,
  catalog?: RemoteAgentModelCatalog,
): DraftFormErrors {
  const errors: DraftFormErrors = {};
  if (!AGENT_NAME.test(form.name.trim()))
    errors.name =
      "Use 1–64 letters, numbers, spaces, dots, hyphens or underscores.";
  const purpose = form.purpose.trim();
  if (purpose.length > MAX_DRAFT_PURPOSE)
    errors.purpose = `Use at most ${MAX_DRAFT_PURPOSE} characters.`;
  else if (/\p{Cc}/u.test(purpose))
    errors.purpose = "Keep the purpose to one line.";
  if (!form.instructions.trim())
    errors.instructions = "Write the instructions the agent follows.";
  else if (form.instructions.length > MAX_DRAFT_INSTRUCTIONS)
    errors.instructions = `Use at most ${MAX_DRAFT_INSTRUCTIONS} characters.`;
  if (
    form.channelIds.length > MAX_DRAFT_CHANNELS ||
    new Set(form.channelIds).size !== form.channelIds.length
  )
    errors.channels = `Choose at most ${MAX_DRAFT_CHANNELS} different channels.`;
  if (form.modelId && catalog) {
    const model = catalog.models.find((item) => item.id === form.modelId);
    if (!model) errors.model = "This community does not offer that model.";
    else if (model.available === false)
      errors.model = "That model is not available right now.";
    else if (!model.supportedReasoningEfforts.includes(form.reasoningEffort))
      errors.model = "Choose a reasoning effort the model supports.";
  }
  return errors;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, index) => item === b[index]);

/** What the form changes in `draft`; nothing for a form that matches it. */
export function draftChanges(form: DraftForm, draft: AgentDraft): DraftChanges {
  const purpose = form.purpose.trim();
  const base = draftFormOf(draft);
  return {
    ...(form.name.trim() !== base.name ? { name: form.name.trim() } : {}),
    ...(purpose !== base.purpose ? { purpose: purpose || null } : {}),
    ...(form.instructions !== base.instructions
      ? { instructions: form.instructions }
      : {}),
    ...(form.modelId !== base.modelId ||
    form.reasoningEffort !== base.reasoningEffort
      ? {
          model: form.modelId
            ? { modelId: form.modelId, reasoningEffort: form.reasoningEffort }
            : null,
        }
      : {}),
    ...(!sameList(form.channelIds, base.channelIds)
      ? { channelIds: form.channelIds.length ? form.channelIds : null }
      : {}),
  };
}

/** What happened after the runtime approved a creation. */
export type DraftApproval = Readonly<{
  /** Channels the agent could not be added to, each with the reason. */
  channelFailures: readonly string[];
  /** The person may not create agents in the community, so its
   * administrators answer the proposal (D97). */
  sentToAdmins?: true;
}>;

/** A channel of the draft's community the form may list. */
export type DraftChannel = Readonly<{
  id: string;
  name: string;
  /** Whether the person may add agents to it. */
  canAdd: boolean;
}>;
