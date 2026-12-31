import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";
import { MAX_HOSTED_CHANNELS } from "../../../features/agents/access-policy";
import { transientStatus } from "../../../features/relay/errors";
import { terminalOutcome } from "../../../features/agents/observer";
import { retryRead } from "../../../features/relay/read-retry";
import { invoke } from "@tauri-apps/api/core";
import { nativeIdentityEnabled } from "../../../features/identity/service";
import type {
  HostResponse,
  NipOaAuthorization,
} from "../../../features/host/service";
import { managementTimestamp } from "../management-date";
import {
  draftErrorMessage,
  parseAgentDraft,
  type AgentDraft,
  type ApprovedDraft,
  type DraftChanges,
  type RemoteAgentModel,
  type RemoteAgentModelCatalog,
} from "../../../features/agents/agent-drafts";
import {
  sessionTarget,
  UNAUTHORIZED,
  type BuilderlabSession,
  type Credential,
} from "../session";
import {
  clearRegistration,
  registrationIntent,
  type RegistrationIntent,
} from "./registration";

const messages = plain(
  defineMessages({
    unavailableAccount: {
      id: "builderlabAgents.client.unavailableAccount",
      defaultMessage:
        "Builderlab remote agents are unavailable for this account.",
    },
    unreachable: {
      id: "builderlabAgents.client.unreachable",
      defaultMessage: "Could not reach Builderlab. Try again.",
    },
    communityUnavailable: {
      id: "builderlabAgents.client.communityUnavailable",
      defaultMessage: "This community is not available to your account.",
    },
    organizationSuspended: {
      id: "builderlabAgents.client.organizationSuspended",
      defaultMessage: "This community's organization is suspended.",
    },
    guestsCannot: {
      id: "builderlabAgents.client.guestsCannot",
      defaultMessage:
        "Guests cannot create agents in this community, and your account may lack remote agent access.",
    },
    cannotManage: {
      id: "builderlabAgents.client.cannotManage",
      defaultMessage: "This Builderlab account cannot manage remote agents.",
    },
    invalidResponse: {
      id: "builderlabAgents.client.invalidResponse",
      defaultMessage: "Builderlab returned an invalid response.",
    },
    setUpIdentity: {
      id: "builderlabAgents.client.setUpIdentity",
      defaultMessage: "Set up your Colmenis identity before creating an agent.",
    },
    challengeOtherSite: {
      id: "builderlabAgents.client.challengeOtherSite",
      defaultMessage: "Builderlab returned a challenge for another site.",
    },
    linkNotConfirmed: {
      id: "builderlabAgents.client.linkNotConfirmed",
      defaultMessage: "Builderlab did not confirm your Colmenis identity link.",
    },
    invalidTurnStatus: {
      id: "builderlabAgents.client.invalidTurnStatus",
      defaultMessage: "Builderlab returned invalid turn status.",
    },
    invalidSessionList: {
      id: "builderlabAgents.client.invalidSessionList",
      defaultMessage: "Builderlab returned an invalid session list.",
    },
    invalidDraftList: {
      id: "builderlabAgents.client.invalidDraftList",
      defaultMessage: "Builderlab returned an invalid agent draft list.",
    },
    invalidCatalog: {
      id: "builderlabAgents.client.invalidCatalog",
      defaultMessage: "Builderlab returned an invalid model catalog.",
    },
    chooseModelEffort: {
      id: "builderlabAgents.client.chooseModelEffort",
      defaultMessage: "Choose a model and reasoning effort.",
    },
    chooseModelEffortInstructions: {
      id: "builderlabAgents.client.chooseModelEffortInstructions",
      defaultMessage:
        "Choose a model and reasoning effort and check the instructions.",
    },
    activeModelOnly: {
      id: "builderlabAgents.client.activeModelOnly",
      defaultMessage: "Only Active agents can have their model edited.",
    },
    activeInstructionsOnly: {
      id: "builderlabAgents.client.activeInstructionsOnly",
      defaultMessage: "Only Active agents can have their instructions edited.",
    },
    activeAccessOnly: {
      id: "builderlabAgents.client.activeAccessOnly",
      defaultMessage: "Only Active agents can have their access edited.",
    },
    nothingToChange: {
      id: "builderlabAgents.client.nothingToChange",
      defaultMessage: "Nothing to change in who can instruct this agent.",
    },
    idUnavailable: {
      id: "builderlabAgents.client.idUnavailable",
      defaultMessage: "Agent ID is unavailable.",
    },
    deletionDisabled: {
      id: "builderlabAgents.client.deletionDisabled",
      defaultMessage:
        "This agent is suspended. Ask your organization administrator to delete it.",
    },
    deletionNotConfirmed: {
      id: "builderlabAgents.client.deletionNotConfirmed",
      defaultMessage: "Agent deletion was not confirmed. Retry Delete.",
    },
    notStopped: {
      id: "builderlabAgents.client.notStopped",
      defaultMessage: "Builderlab did not stop the agent. Try again.",
    },
    creationDisabled: {
      id: "builderlabAgents.client.creationDisabled",
      defaultMessage:
        "Agents can't be created in this community right now. Check that the right community is selected, or ask your administrator.",
    },
    finishSetupFirst: {
      id: "builderlabAgents.client.finishSetupFirst",
      defaultMessage:
        "Finish setup for an existing agent before creating another.",
    },
    limitReached: {
      id: "builderlabAgents.client.limitReached",
      defaultMessage:
        "Your organization's or community's agent limit has been reached.",
    },
    nameConflict: {
      id: "builderlabAgents.client.nameConflict",
      defaultMessage:
        "You already have an agent with that name in this community. Choose another name.",
    },
    creationNotConfirmed: {
      id: "builderlabAgents.client.creationNotConfirmed",
      defaultMessage:
        "Creation was not confirmed. Retry the same name to recover the original request.",
    },
    noAgentList: {
      id: "builderlabAgents.client.noAgentList",
      defaultMessage: "Builderlab did not return an agent list.",
    },
    invalidAgentList: {
      id: "builderlabAgents.client.invalidAgentList",
      defaultMessage: "Builderlab returned an invalid agent list.",
    },
    invalidName: {
      id: "builderlabAgents.client.invalidName",
      defaultMessage:
        "Use 1–64 letters, numbers, spaces, dots, hyphens or underscores for the agent name.",
    },
    identityAlreadyBound: {
      id: "builderlabAgents.client.identityAlreadyBound",
      defaultMessage:
        "This Builderlab account is linked to a different Colmenis identity.",
    },
    pubkeyAlreadyBound: {
      id: "builderlabAgents.client.pubkeyAlreadyBound",
      defaultMessage:
        "This Colmenis identity is linked to a different Builderlab account.",
    },
    refusedBindingMismatch: {
      id: "builderlabAgents.client.refusedBindingMismatch",
      defaultMessage:
        "Your Colmenis identity isn't the one linked to your Builderlab account.",
    },
    refusedCommunityMismatch: {
      id: "builderlabAgents.client.refusedCommunityMismatch",
      defaultMessage: "This agent is set up in another community.",
    },
    refusedInvalidProof: {
      id: "builderlabAgents.client.refusedInvalidProof",
      defaultMessage:
        "Builderlab couldn't verify your authorization for this agent. Retry setup.",
    },
    refusedInvalidRequest: {
      id: "builderlabAgents.client.refusedInvalidRequest",
      defaultMessage:
        "Builderlab didn't accept the request. Check the values and try again.",
    },
    refusedInvalidState: {
      id: "builderlabAgents.client.refusedInvalidState",
      defaultMessage:
        "This can't be done while the agent is in its current state.",
    },
    refusedNotFound: {
      id: "builderlabAgents.client.refusedNotFound",
      defaultMessage: "This agent no longer exists in your Builderlab account.",
    },
    refusedOwner: {
      id: "builderlabAgents.client.refusedOwner",
      defaultMessage:
        "Builderlab refused to give this agent access on your behalf. Ask your administrator, then retry setup.",
    },
    refusedRequestReused: {
      id: "builderlabAgents.client.refusedRequestReused",
      defaultMessage:
        "This creation request was already used with other details. Try again.",
    },
    refusedSharingDisabled: {
      id: "builderlabAgents.client.refusedSharingDisabled",
      defaultMessage:
        "Sharing agents with others is turned off on this server.",
    },
    requestFailed: {
      id: "builderlabAgents.client.requestFailed",
      defaultMessage: "Builderlab request failed (HTTP {status}).",
    },
    linkFailed: {
      id: "builderlabAgents.client.linkFailed",
      defaultMessage:
        "Could not link your Colmenis identity to Builderlab ({detail}).",
    },
    setupNotConfirmed: {
      id: "builderlabAgents.client.setupNotConfirmed",
      defaultMessage:
        "Agent setup was not confirmed ({status}). Retry setup in Agents.",
    },
    retrySame: {
      id: "builderlabAgents.client.retrySame",
      defaultMessage:
        "{message} Retry the same name to recover the original request.",
    },
    instructionsLimit: {
      id: "builderlabAgents.client.instructionsLimit",
      defaultMessage:
        "Instructions must be empty or contain up to {max} characters of nonblank text.",
    },
    channelsLimit: {
      id: "builderlabAgents.client.channelsLimit",
      defaultMessage: "Choose at most {max} valid channels.",
    },
  }),
);

export type RemoteAgent = Readonly<{
  id: string;
  name: string;
  pubkey: string;
  status: "Active" | "Unattested" | "Revoked" | "Unknown";
  createdAt?: number;
  instructions?: string;
  modelId?: string;
  reasoningEffort?: string;
  modelSelectionStatus?:
    | "valid"
    | "setup-required"
    | "model-unavailable"
    | "effort-unsupported"
    | "unknown";
  /** Who besides the owner may instruct it. Absent when the server doesn't
   * let owners choose people. */
  allowedPubkeys?: readonly string[];
  /** Ids of channels whose members may instruct it, each only inside that
   * channel. Absent when the server doesn't let owners choose channels. */
  allowedChannels?: readonly string[];
}>;

/** One of a remote agent's conversations, as Builderlab stores it. */
export type AgentSession = Readonly<{
  sessionId: string;
  channelId: string;
  /** Absent when the whole channel shares one session. */
  threadRootId?: string;
  updatedAt: number;
}>;
/** Sessions read at most, the most the server returns in one page. */
const SESSION_LIMIT = 50;
const communityHost = (community: string) => {
  try {
    return new URL(community).host;
  } catch {
    throw new Error(`The agent's community is not a URL: ${community}`);
  }
};

export type { RemoteAgentModel, RemoteAgentModelCatalog };

function modelSelectionStatus(
  value: unknown,
): NonNullable<RemoteAgent["modelSelectionStatus"]> {
  switch (value) {
    case 1:
    case "MODEL_SELECTION_STATUS_VALID":
      return "valid";
    case 2:
    case "MODEL_SELECTION_STATUS_SETUP_REQUIRED":
      return "setup-required";
    case 3:
    case "MODEL_SELECTION_STATUS_MODEL_UNAVAILABLE":
      return "model-unavailable";
    case 4:
    case "MODEL_SELECTION_STATUS_EFFORT_UNSUPPORTED":
      return "effort-unsupported";
    default:
      return "unknown";
  }
}

export const MAX_INSTRUCTIONS_LENGTH = 20_000;
const PUBLIC_KEY = /^[0-9a-f]{64}$/;
/** The agent a draft's approval created, as the runtime sends it. */
const draftAgent = (value: unknown): ApprovedDraft["agent"] => {
  const agent = value as Record<string, unknown> | null | undefined;
  return agent &&
    typeof agent.agent_id === "string" &&
    typeof agent.agent_name === "string" &&
    typeof agent.agent_pubkey === "string" &&
    PUBLIC_KEY.test(agent.agent_pubkey)
    ? {
        id: agent.agent_id,
        name: agent.agent_name,
        pubkey: agent.agent_pubkey,
        status: String(agent.status ?? ""),
      }
    : undefined;
};
const CHANNEL_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const validChannels = (value: unknown): value is readonly string[] =>
  Array.isArray(value) &&
  value.length <= MAX_HOSTED_CHANNELS &&
  value.every((id) => typeof id === "string" && CHANNEL_ID.test(id));
const AGENT_NAME = /^[\w .-]{1,64}$/;
const invalidName = () => activeIntl().formatMessage(messages.invalidName);

export function validInstructions(value: unknown): value is string {
  return (
    typeof value === "string" &&
    (value === "" || !!value.trim()) &&
    value.length <= MAX_INSTRUCTIONS_LENGTH
  );
}

function resultStatus(value: unknown) {
  return typeof value === "string"
    ? (value.split("_").at(-1) ?? "")
    : typeof value === "number"
      ? value
      : "";
}

function agentStatus(value: unknown): RemoteAgent["status"] {
  const status = String(value ?? "")
    .split("_")
    .at(-1);
  if (status === "2" || status === "ACTIVE") return "Active";
  if (status === "1" || status === "UNATTESTED") return "Unattested";
  if (status === "3" || status === "REVOKED") return "Revoked";
  return "Unknown";
}

/** Native owner identity: the viewer key and the Builderlab-binding-only signer. */
export type OwnerIdentity = Readonly<{
  key(): Promise<string | null>;
  signBinding(challenge: Record<string, unknown>): Promise<object>;
}>;
const nativeOwner: OwnerIdentity = {
  key: () => invoke("identity_restore"),
  signBinding: (challenge) =>
    invoke("identity_sign_builderlab_binding", { challenge }),
};

class BuilderlabUnavailable extends Error {}

const DRAFT_PATHS = new Set([
  "list-agent-drafts",
  "update-agent-draft",
  "approve-agent-draft",
  "reject-agent-draft",
]);

export function isRetryableAgentRead(error: unknown): boolean {
  return (
    error instanceof BuilderlabUnavailable ||
    (error instanceof Error &&
      "status" in error &&
      typeof error.status === "number" &&
      transientStatus(error.status))
  );
}

type CostTier = NonNullable<RemoteAgentModel["costTier"]>;
const COST_TIERS: readonly CostTier[] = ["low", "medium", "high"];
type ModelDetailKey = "purposes" | "costTier" | "description" | "available";
type ModelDetails = Partial<Pick<RemoteAgentModel, ModelDetailKey>>;

/** The optional fields of a catalog model; a missing or unknown value is no
 * claim, never an error. */
function modelDetails(model: Record<string, unknown>): ModelDetails {
  const purposes = Array.isArray(model.purposes)
    ? model.purposes.filter(
        (item): item is string => typeof item === "string" && !!item,
      )
    : [];
  const costTier = COST_TIERS.find((tier) => tier === model.cost_tier);
  return {
    ...(purposes.length ? { purposes } : {}),
    ...(costTier ? { costTier } : {}),
    ...(typeof model.description === "string" && model.description.trim()
      ? { description: model.description.trim() }
      : {}),
    ...(typeof model.available === "boolean"
      ? { available: model.available }
      : {}),
  };
}

/** A draft's changes as the runtime names them. */
function wireChanges(changes: DraftChanges) {
  return {
    ...(changes.name !== undefined ? { agent_name: changes.name } : {}),
    ...(changes.purpose !== undefined ? { purpose: changes.purpose } : {}),
    ...(changes.instructions !== undefined
      ? { agent_instructions: changes.instructions }
      : {}),
    ...(changes.model === undefined
      ? {}
      : changes.model === null
        ? { model_id: null, reasoning_effort: null }
        : {
            model_id: changes.model.modelId,
            reasoning_effort: changes.model.reasoningEffort,
          }),
    ...(changes.channelIds !== undefined
      ? { channel_ids: changes.channelIds }
      : {}),
  };
}

const linkError = (code: string): string | undefined => {
  const intl = activeIntl();
  if (code === "identity_already_bound")
    return intl.formatMessage(messages.identityAlreadyBound);
  if (code === "pubkey_already_bound")
    return intl.formatMessage(messages.pubkeyAlreadyBound);
  return undefined;
};

/** Why the runtime refused a remote agent request (400, 404 or 409), by
 * `error.code`. The server's own text is never shown: it may name internals. */
const agentError = (code: string): string | undefined => {
  const intl = activeIntl();
  switch (code) {
    case "invalid_request":
      return intl.formatMessage(messages.refusedInvalidRequest);
    case "invalid_proof":
      return intl.formatMessage(messages.refusedInvalidProof);
    case "not_found":
      return intl.formatMessage(messages.refusedNotFound);
    case "idempotency_key_reused":
      return intl.formatMessage(messages.refusedRequestReused);
    case "binding_mismatch":
      return intl.formatMessage(messages.refusedBindingMismatch);
    case "owner_refused":
      return intl.formatMessage(messages.refusedOwner);
    case "community_mismatch":
      return intl.formatMessage(messages.refusedCommunityMismatch);
    case "invalid_state":
      return intl.formatMessage(messages.refusedInvalidState);
    case "sharing_disabled":
      return intl.formatMessage(messages.refusedSharingDisabled);
    case "model_not_offered":
    case "name_conflict":
      return draftErrorMessage(409, code);
    default:
      return undefined;
  }
};

// Sign-in and the activation guard can overlap, also through different clients
// of one sign-in; they share one binding attempt.
const linking = new WeakMap<Credential, Promise<void>>();

export function createAgentClient(
  session: BuilderlabSession,
  // Without native identity (the dev viewer), owner proofs come from the
  // dev broker, which has no binding signer, so linking is skipped.
  owner: OwnerIdentity | null = nativeIdentityEnabled() ? nativeOwner : null,
) {
  /** The sign-in's credential, once its permissions are fresh and allow
   * remote agents. Stop is urgent: it acts on the permissions already known. */
  async function remoteCredential(signal: AbortSignal, urgent = false) {
    const credential = urgent
      ? session.credential()
      : await session.freshCredential(signal);
    if (!credential.account.canUseRemoteAgents)
      throw new Error(activeIntl().formatMessage(messages.unavailableAccount));
    return credential;
  }
  function check(credential: Credential, signal: AbortSignal) {
    signal.throwIfAborted();
    if (
      session.snapshot().status !== "signed-in" ||
      session.credential() !== credential
    )
      throw new DOMException("Builderlab session changed.", "AbortError");
  }
  function refuseUnauthorized(response: HostResponse) {
    if (response.status !== 401) return;
    throw Object.assign(new Error(UNAUTHORIZED), { status: 401 });
  }
  function errorCode(text: string): string | undefined {
    try {
      const code = JSON.parse(text)?.error?.code;
      return typeof code === "string" ? code : undefined;
    } catch {
      return undefined;
    }
  }
  /** The person-facing refusal of an agent creation (COL-446, D93): the
   * server's own message, in the person's language. */
  function creationRefusal(response: HostResponse) {
    if (response.status !== 403 && response.status !== 409) return undefined;
    try {
      const error = JSON.parse(response.body)?.error;
      const reason = error?.reason;
      if (
        typeof error?.message === "string" &&
        error.message &&
        ((response.status === 403 && reason === "agent_creation") ||
          (response.status === 409 && reason === "max_agents_per_member"))
      )
        return Object.assign(new Error(error.message), {
          status: response.status,
          ...(typeof error.code === "string" ? { code: error.code } : {}),
        });
    } catch {
      // Not a creation refusal.
    }
    return undefined;
  }
  /** The `reason` that qualifies a refusal, wherever the envelope puts it. */
  function errorReason(text: string): string | undefined {
    try {
      const body = JSON.parse(text);
      const reason =
        body?.error?.reason ?? body?.error?.details?.reason ?? body?.reason;
      return typeof reason === "string" ? reason : undefined;
    } catch {
      return undefined;
    }
  }
  function hasCommunity(body: unknown) {
    return (
      !!body &&
      typeof body === "object" &&
      "community_url" in body &&
      !!body.community_url
    );
  }
  async function request(
    path: string,
    body: unknown,
    signal: AbortSignal,
    headers: Readonly<Record<string, string>> = {},
  ): Promise<Record<string, unknown>> {
    signal.throwIfAborted();
    const credential = await remoteCredential(
      signal,
      path === "cancel-agent-turn",
    );
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path: `/v3/beekeeper/${path}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...headers,
        },
        body: JSON.stringify(body),
      });
    } catch {
      check(credential, signal);
      throw new BuilderlabUnavailable(
        activeIntl().formatMessage(messages.unreachable),
      );
    }
    check(credential, signal);
    refuseUnauthorized(response);
    if (path === "register-agent" || path === "approve-agent-draft") {
      const refusal = creationRefusal(response);
      if (refusal) throw refusal;
    }
    if (response.status === 403 || response.status === 404) {
      const code = errorCode(response.body);
      if (path === "register-agent" && hasCommunity(body)) {
        if (response.status === 404)
          throw Object.assign(
            new Error(
              activeIntl().formatMessage(messages.communityUnavailable),
            ),
            { status: 404, code },
          );
        if (code === "organization_suspended")
          throw Object.assign(
            new Error(
              activeIntl().formatMessage(messages.organizationSuspended),
            ),
            { status: 403, code },
          );
        if (code === "authorization_denied")
          throw Object.assign(
            new Error(activeIntl().formatMessage(messages.guestsCannot)),
            { status: 403, code },
          );
      }
      const reason = errorReason(response.body);
      if (
        DRAFT_PATHS.has(path) &&
        response.status === 403 &&
        code === "authorization_denied" &&
        reason === "agent_creation"
      )
        throw Object.assign(new Error(draftErrorMessage(403, code, reason)), {
          status: 403,
          code,
          reason,
        });
      if (response.status === 403)
        throw Object.assign(
          new Error(activeIntl().formatMessage(messages.cannotManage)),
          { status: 403, ...(code ? { code } : {}) },
        );
    }
    if (
      DRAFT_PATHS.has(path) &&
      (response.status < 200 || response.status >= 300)
    ) {
      const code = errorCode(response.body);
      throw Object.assign(new Error(draftErrorMessage(response.status, code)), {
        status: response.status,
        ...(code ? { code } : {}),
      });
    }
    if (response.status < 200 || response.status >= 300) {
      const code = [400, 404, 409].includes(response.status)
        ? errorCode(response.body)
        : undefined;
      throw Object.assign(
        new Error(
          (code && agentError(code)) ||
            activeIntl().formatMessage(messages.requestFailed, {
              status: response.status,
            }),
        ),
        { status: response.status, ...(code ? { code } : {}) },
      );
    }
    try {
      const result = JSON.parse(response.body);
      if (!result || typeof result !== "object" || Array.isArray(result))
        throw new Error();
      return result;
    } catch {
      throw new Error(activeIntl().formatMessage(messages.invalidResponse));
    }
  }
  function readRequest(
    path:
      | "get-model-catalog"
      | "list-agents"
      | "get-agent-turn-status"
      | "list-agent-sessions"
      | "get-agent-session-messages"
      | "list-agent-drafts",
    body: unknown,
    signal: AbortSignal,
    headers?: Readonly<Record<string, string>>,
  ) {
    signal.throwIfAborted();
    const credential = session.credential();
    return retryRead(
      (signal) => {
        check(credential, signal);
        return request(path, body, signal, headers);
      },
      signal,
      isRetryableAgentRead,
    );
  }
  /** Builderlab's identity routes answer failures with `{ error: { code } }`. */
  async function identityRequest(
    path: string,
    body: object,
    signal: AbortSignal,
  ): Promise<Record<string, unknown>> {
    signal.throwIfAborted();
    const credential = session.credential();
    const target = sessionTarget(session);
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path: `/v1/colmenis/nostr-identities/${path}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          // Binding requires the challenge origin to match this header.
          Origin: new URL(target).origin,
        },
        body: JSON.stringify(body),
      });
    } catch {
      check(credential, signal);
      throw new Error(activeIntl().formatMessage(messages.unreachable));
    }
    check(credential, signal);
    refuseUnauthorized(response);
    let result: Record<string, unknown> | undefined;
    try {
      const parsed = JSON.parse(response.body);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        result = parsed;
    } catch {
      // Reported below with the HTTP status.
    }
    const error = result?.error as
      | { code?: unknown; setup_needed?: unknown }
      | undefined;
    // An unbound account reports the missing mapping as setup needed.
    if (path === "current" && error?.setup_needed === true) return {};
    const code = error?.code;
    if (response.status >= 200 && response.status < 300 && result && !code)
      return result;
    const linked = typeof code === "string" ? linkError(code) : undefined;
    if (linked) throw new Error(linked);
    throw new Error(
      activeIntl().formatMessage(messages.linkFailed, {
        detail: typeof code === "string" ? code : `HTTP ${response.status}`,
      }),
    );
  }
  const boundKey = (result: Record<string, unknown>) => {
    const hex = (result.identity as { pubkey_hex?: unknown } | undefined)
      ?.pubkey_hex;
    return typeof hex === "string" ? hex.toLowerCase() : null;
  };
  /** Binds this device's Colmenis key to the signed-in account; attestation requires it. */
  function link(signal: AbortSignal): Promise<void> {
    if (!owner) return Promise.resolve();
    const credential = session.credential();
    const running = linking.get(credential);
    if (running) return running;
    const done = bind(owner, signal).finally(() => {
      if (linking.get(credential) === done) linking.delete(credential);
    });
    linking.set(credential, done);
    return done;
  }
  async function bind(
    owner: OwnerIdentity,
    signal: AbortSignal,
  ): Promise<void> {
    const key = await owner.key().catch(() => null);
    signal.throwIfAborted();
    if (typeof key !== "string" || !/^[0-9a-f]{64}$/.test(key))
      throw new Error(activeIntl().formatMessage(messages.setUpIdentity));
    const credential = session.credential();
    // The site this attempt links; a challenge for another is never signed.
    const expected = new URL(sessionTarget(session)).origin;
    const bound = boundKey(await identityRequest("current", {}, signal));
    if (bound === key) {
      backupLinkedIdentity();
      return;
    }
    // Never replace another key's binding; unlinking is the account owner's choice.
    if (bound)
      throw new Error(
        activeIntl().formatMessage(messages.identityAlreadyBound),
      );
    const challenge = await identityRequest(
      "challenge",
      { origin: expected },
      signal,
    );
    const { challenge_id, nonce, verification_code, origin, expires_at } =
      challenge;
    if (origin !== expected)
      throw new Error(activeIntl().formatMessage(messages.challengeOtherSite));
    let event: object;
    try {
      event = await owner.signBinding({
        challenge_id,
        nonce,
        verification_code,
        origin,
        expires_at,
      });
    } catch (error) {
      throw typeof error === "string" ? new Error(error) : error;
    }
    // A new sign-in while signing must not let the old account claim this key.
    check(credential, signal);
    const verified = await identityRequest(
      "verify",
      { challenge_id, nonce, signed_payload: JSON.stringify(event) },
      signal,
    );
    if (boundKey(verified) !== key)
      throw new Error(activeIntl().formatMessage(messages.linkNotConfirmed));
    backupLinkedIdentity();
  }
  function backupLinkedIdentity() {
    if (nativeIdentityEnabled())
      void invoke("nsec_backup_retry").catch(() => {});
  }
  async function activate(
    pubkey: string,
    auth: NipOaAuthorization,
    community: string | undefined,
    signal: AbortSignal,
  ): Promise<void> {
    await link(signal);
    const result = await request(
      "attest-agent",
      {
        agent_pubkey: pubkey,
        owner_auth_tag_json: JSON.stringify(auth),
        ...(community ? { community_url: community } : {}),
      },
      signal,
    );
    if (![1, "ACTIVE"].includes(resultStatus(result.status)))
      throw new Error(
        activeIntl().formatMessage(messages.setupNotConfirmed, {
          status:
            typeof result.status === "string" ||
            typeof result.status === "number"
              ? result.status
              : "no status",
        }),
      );
  }
  return {
    /** Reads only terminal outcomes for exact tasks in the owner's agent session. */
    async turnStatus(
      sessionId: string,
      taskIds: readonly string[],
      signal: AbortSignal,
    ) {
      const result = await readRequest(
        "get-agent-turn-status",
        {
          session_id: sessionId,
          task_ids: taskIds,
        },
        signal,
      );
      const outcomes = result.outcomes;
      if (!outcomes || typeof outcomes !== "object" || Array.isArray(outcomes))
        throw new Error(activeIntl().formatMessage(messages.invalidTurnStatus));
      const statuses = new Map<string, "ended" | "error" | "stopped">();
      for (const [taskId, value] of Object.entries(outcomes)) {
        const outcome = terminalOutcome("turn_completed", value);
        if (
          !taskIds.includes(taskId) ||
          !outcome ||
          outcome === "unknown" ||
          value === undefined
        )
          throw new Error(
            activeIntl().formatMessage(messages.invalidTurnStatus),
          );
        statuses.set(taskId, outcome);
      }
      return statuses;
    },
    /** One page of the agent's conversation sessions, most recently active
     * first, from `cursor` when given; `cursor` names the next page while
     * older ones remain. With `place`, only the session of that
     * conversation: its thread's, else its channel's. */
    async sessions(
      agentId: string,
      signal: AbortSignal,
      place?: Readonly<{
        community: string;
        channelId: string;
        threadRootId?: string | undefined;
      }>,
      cursor?: string,
    ) {
      const result = await readRequest(
        "list-agent-sessions",
        {
          agent_id: agentId,
          limit: SESSION_LIMIT,
          ...(cursor && { cursor }),
          ...(place && {
            // Beekeeper keys conversations by the community's host.
            community: communityHost(place.community),
            channel_id: place.channelId,
            ...(place.threadRootId && {
              thread_root_event_id: place.threadRootId,
            }),
          }),
        },
        signal,
      );
      const rows = result.sessions ?? [];
      if (!Array.isArray(rows))
        throw new Error(
          activeIntl().formatMessage(messages.invalidSessionList),
        );
      const sessions = rows.map((row): AgentSession => {
        const updatedAt = managementTimestamp(row?.updated_at);
        if (
          typeof row?.session_id !== "string" ||
          !row.session_id ||
          typeof row.channel_id !== "string" ||
          !row.channel_id
        )
          throw new Error(
            activeIntl().formatMessage(messages.invalidSessionList),
          );
        return {
          sessionId: row.session_id,
          channelId: row.channel_id,
          ...(typeof row.thread_root_event_id === "string" &&
          row.thread_root_event_id
            ? { threadRootId: row.thread_root_event_id }
            : {}),
          updatedAt: updatedAt ?? 0,
        };
      });
      return {
        sessions,
        cursor:
          typeof result.next_cursor === "string" && result.next_cursor
            ? result.next_cursor
            : undefined,
      };
    },
    /** A listed session's stored messages and turns, as Builderlab sent them. */
    sessionMessages(sessionId: string, signal: AbortSignal) {
      return readRequest(
        "get-agent-session-messages",
        { session_id: sessionId },
        signal,
      );
    },
    link,
    activate,
    /** The owner's pending agent proposals, oldest first. */
    async listDrafts(signal: AbortSignal): Promise<readonly AgentDraft[]> {
      const result = await readRequest("list-agent-drafts", {}, signal);
      if (!Array.isArray(result.drafts))
        throw new Error(activeIntl().formatMessage(messages.invalidDraftList));
      return result.drafts.map(parseAgentDraft);
    },
    /** The proposals the person sent to their community's administrators
     * (D97), newest first, each with the agent an approval created. A runtime
     * without them answers its pending list, which holds none of these. */
    async listRequestedDrafts(
      signal: AbortSignal,
    ): Promise<readonly ApprovedDraft[]> {
      const result = await readRequest(
        "list-agent-drafts",
        { requested: true },
        signal,
      );
      if (!Array.isArray(result.drafts))
        throw new Error(activeIntl().formatMessage(messages.invalidDraftList));
      return result.drafts
        .map((row: unknown) => ({
          draft: parseAgentDraft(row),
          agent: draftAgent((row as Record<string, unknown>).agent),
        }))
        .filter(({ draft }: ApprovedDraft) => draft.status !== "pending");
    },
    /** Approves a draft. A created agent is returned unattested; a draft the
     * person may not create comes back `pending_admin_approval`, without one. */
    async approveDraft(
      draftId: string,
      signal: AbortSignal,
      changes?: DraftChanges,
    ): Promise<ApprovedDraft> {
      const result = await request(
        "approve-agent-draft",
        {
          draft_id: draftId,
          ...(changes ? { changes: wireChanges(changes) } : {}),
        },
        signal,
      );
      return {
        draft: parseAgentDraft(result.draft),
        agent: draftAgent(result.agent),
      };
    },
    /** Saves a create draft's form without approving it. */
    async updateDraft(
      draftId: string,
      changes: DraftChanges,
      signal: AbortSignal,
    ): Promise<AgentDraft> {
      const result = await request(
        "update-agent-draft",
        { draft_id: draftId, changes: wireChanges(changes) },
        signal,
      );
      return parseAgentDraft(result.draft);
    },
    async rejectDraft(
      draftId: string,
      signal: AbortSignal,
    ): Promise<AgentDraft> {
      const result = await request(
        "reject-agent-draft",
        { draft_id: draftId },
        signal,
      );
      return parseAgentDraft(result.draft);
    },
    /** `community` (a `wss://` URL) asks for that community's models and
     * `purpose` and `locale` for a recommendation. Without them the call is
     * the one older servers know. */
    async modelCatalog(
      signal: AbortSignal,
      options: Readonly<{
        community?: string;
        purpose?: string;
        locale?: string;
      }> = {},
    ): Promise<RemoteAgentModelCatalog> {
      const result = await readRequest(
        "get-model-catalog",
        {
          ...(options.purpose ? { purpose: options.purpose } : {}),
          ...(options.locale ? { locale: options.locale } : {}),
        },
        signal,
        options.community
          ? { "x-colmenis-community": communityHost(options.community) }
          : undefined,
      );
      const models = result.models ?? [];
      if (
        !Array.isArray(models) ||
        models.some(
          (model) =>
            !model ||
            typeof model.id !== "string" ||
            !model.id.trim() ||
            typeof model.display_name !== "string" ||
            !model.display_name.trim() ||
            !Array.isArray(model.supported_reasoning_efforts) ||
            !model.supported_reasoning_efforts.length ||
            model.supported_reasoning_efforts.some(
              (effort: unknown) => typeof effort !== "string" || !effort.trim(),
            ),
        )
      )
        throw new Error(activeIntl().formatMessage(messages.invalidCatalog));
      const { model_id: modelId, reasoning_effort: reasoningEffort } =
        (result.recommended_selection ?? {}) as Record<string, unknown>;
      const recommended = models.find((model) => model.id === modelId);
      const advised = (result.recommendation ?? {}) as Record<string, unknown>;
      const advisedModel = models.find(
        (model) => model.id === advised.model_id,
      );
      const unavailable = result.recommendation_unavailable;
      return {
        models: models.map((model) => ({
          id: model.id,
          displayName: model.display_name,
          supportedReasoningEfforts: model.supported_reasoning_efforts,
          fast: model.fast === true,
          ...modelDetails(model),
        })),
        ...(typeof advised.reasoning_effort === "string" &&
        advisedModel?.supported_reasoning_efforts.includes(
          advised.reasoning_effort,
        )
          ? {
              recommendation: {
                modelId: advisedModel.id,
                reasoningEffort: advised.reasoning_effort,
                explanation:
                  typeof advised.explanation === "string"
                    ? advised.explanation.trim()
                    : "",
              },
            }
          : typeof unavailable === "string" && unavailable
            ? { recommendationUnavailable: unavailable }
            : {}),
        // Advisory: an unknown or unsupported pair is dropped, never an error.
        ...(typeof reasoningEffort === "string" &&
        recommended?.supported_reasoning_efforts.includes(reasoningEffort)
          ? { recommended: { modelId: recommended.id, reasoningEffort } }
          : {}),
      };
    },
    async updateModel(
      agent: RemoteAgent,
      modelId: string,
      reasoningEffort: string,
      signal: AbortSignal,
    ): Promise<void> {
      if (agent.status !== "Active" || !/^[0-9a-f]{64}$/.test(agent.pubkey))
        throw new Error(activeIntl().formatMessage(messages.activeModelOnly));
      if (!modelId.trim() || !reasoningEffort.trim())
        throw new Error(activeIntl().formatMessage(messages.chooseModelEffort));
      await request(
        "update-agent",
        {
          agent_pubkey: agent.pubkey,
          model_id: modelId,
          reasoning_effort: reasoningEffort,
        },
        signal,
      );
    },
    async configure(
      pubkey: string,
      settings: {
        instructions: string;
        modelId: string;
        reasoningEffort: string;
      },
      signal: AbortSignal,
    ): Promise<void> {
      if (
        !/^[0-9a-f]{64}$/.test(pubkey) ||
        !validInstructions(settings.instructions) ||
        !settings.modelId.trim() ||
        !settings.reasoningEffort.trim()
      )
        throw new Error(
          activeIntl().formatMessage(messages.chooseModelEffortInstructions),
        );
      await request(
        "update-agent",
        {
          agent_pubkey: pubkey,
          agent_instructions: settings.instructions,
          model_id: settings.modelId,
          reasoning_effort: settings.reasoningEffort,
        },
        signal,
      );
    },
    async updateInstructions(
      agent: RemoteAgent,
      instructions: string,
      signal: AbortSignal,
    ): Promise<void> {
      if (agent.status !== "Active" || !/^[0-9a-f]{64}$/.test(agent.pubkey))
        throw new Error(
          activeIntl().formatMessage(messages.activeInstructionsOnly),
        );
      if (!validInstructions(instructions))
        throw new Error(
          activeIntl().formatMessage(messages.instructionsLimit, {
            max: String(MAX_INSTRUCTIONS_LENGTH),
          }),
        );
      await request(
        "update-agent",
        { agent_pubkey: agent.pubkey, agent_instructions: instructions },
        signal,
      );
    },
    /** Replaces the lists it is given of who besides the owner may instruct
     * it; an empty list is none, and a list left out stays as it is. Sent
     * without other settings: a server without a field then refuses the
     * request instead of ignoring it. */
    async updateAccess(
      agent: RemoteAgent,
      access: Readonly<{
        allowed?: readonly string[];
        channels?: readonly string[];
      }>,
      signal: AbortSignal,
    ): Promise<void> {
      if (agent.status !== "Active" || !PUBLIC_KEY.test(agent.pubkey))
        throw new Error(activeIntl().formatMessage(messages.activeAccessOnly));
      if (access.allowed === undefined && access.channels === undefined)
        throw new Error(activeIntl().formatMessage(messages.nothingToChange));
      if (access.channels !== undefined && !validChannels(access.channels))
        throw new Error(
          activeIntl().formatMessage(messages.channelsLimit, {
            max: String(MAX_HOSTED_CHANNELS),
          }),
        );
      await request(
        "update-agent",
        {
          agent_pubkey: agent.pubkey,
          ...(access.allowed === undefined
            ? {}
            : { allowed_pubkeys: access.allowed }),
          ...(access.channels === undefined
            ? {}
            : { allowed_channels: access.channels }),
        },
        signal,
      );
    },
    /** Republishes the agent's profile; Beekeeper keeps the stored picture when none is sent. */
    async updateProfile(
      profile: Readonly<{
        pubkey: string;
        community: string;
        name: string;
        picture?: string;
      }>,
      signal: AbortSignal,
    ): Promise<void> {
      const agentName = profile.name.trim();
      if (!AGENT_NAME.test(agentName)) throw new Error(invalidName());
      await request(
        "update-agent-profile",
        {
          agent_pubkey: profile.pubkey,
          community_url: profile.community,
          agent_name: agentName,
          agent_picture_url: profile.picture ?? "",
        },
        signal,
      );
    },
    async delete(
      agent: Pick<RemoteAgent, "id">,
      signal: AbortSignal,
    ): Promise<void> {
      if (!agent.id.trim())
        throw new Error(activeIntl().formatMessage(messages.idUnavailable));
      const result = await request(
        "delete-agent",
        { agent_id: agent.id },
        signal,
      );
      const status = resultStatus(result.status);
      // NOT_FOUND also confirms completion after a successful delete lost its response.
      if ([1, "DELETED", 3, "FOUND"].includes(status)) return;
      throw new Error(
        [2, "DISABLED"].includes(status)
          ? activeIntl().formatMessage(messages.deletionDisabled)
          : activeIntl().formatMessage(messages.deletionNotConfirmed),
      );
    },
    /** Stops the agent's turn in one conversation. False when nothing there
     * was running. */
    async cancelTurn(
      agent: Pick<RemoteAgent, "id">,
      place: Readonly<{
        community: string;
        channelId: string;
        threadRootId: string;
      }>,
      signal: AbortSignal,
    ): Promise<boolean> {
      const result = await request(
        "cancel-agent-turn",
        {
          agent_id: agent.id,
          // Beekeeper keys conversations by the community's host.
          community: new URL(place.community).host,
          channel_id: place.channelId,
          thread_root_event_id: place.threadRootId,
        },
        signal,
      );
      const status = resultStatus(result.status);
      if ([1, "CANCELLING"].includes(status)) return true;
      if ([2, "RUNNING", 3, "FOUND"].includes(status)) return false;
      throw new Error(
        typeof result.message === "string" && result.message
          ? result.message
          : activeIntl().formatMessage(messages.notStopped),
      );
    },
    async register(
      name: string,
      signal: AbortSignal,
      /** Retains the provisioned identity and owns completion of its replay
       * intent. A throw leaves the UUID available for retry. */
      retainRegistration: (
        agent: RemoteAgent,
        intent: RegistrationIntent,
      ) => void,
      picture?: string,
      /** The `wss://` community the agent is created in, for life. */
      community?: string,
    ): Promise<RemoteAgent & Readonly<{ picture?: string }>> {
      signal.throwIfAborted();
      const agentName = name.trim();
      if (!AGENT_NAME.test(agentName)) throw new Error(invalidName());
      const credential = await remoteCredential(signal);
      const { account } = credential;
      // The server this account is on, read with it.
      check(credential, signal);
      const intent = registrationIntent(
        sessionTarget(session),
        account.subject,
        agentName,
        picture,
      );
      let result: Record<string, unknown>;
      try {
        result = await request(
          "register-agent",
          {
            agent_name: agentName,
            ...(intent.picture ? { agent_picture_url: intent.picture } : {}),
            idempotency_key: intent.key,
            ...(community ? { community_url: community } : {}),
          },
          signal,
        );
      } catch (error) {
        if (
          error instanceof Error &&
          "status" in error &&
          [400, 401, 403, 404, 409, 422].includes(Number(error.status))
        ) {
          clearRegistration(intent);
        } else if (error instanceof Error && error.name !== "AbortError") {
          throw new Error(
            activeIntl().formatMessage(messages.retrySame, {
              message: error.message,
            }),
          );
        }
        throw error;
      }
      const status = resultStatus(result.status);
      const rejected = new Map<string | number, string>([
        [2, activeIntl().formatMessage(messages.creationDisabled)],
        ["DISABLED", activeIntl().formatMessage(messages.creationDisabled)],
        [3, activeIntl().formatMessage(messages.finishSetupFirst)],
        [
          "REGISTRATIONS",
          activeIntl().formatMessage(messages.finishSetupFirst),
        ],
        [4, activeIntl().formatMessage(messages.limitReached)],
        ["AGENTS", activeIntl().formatMessage(messages.limitReached)],
        [5, activeIntl().formatMessage(messages.nameConflict)],
        ["CONFLICT", activeIntl().formatMessage(messages.nameConflict)],
      ]).get(status);
      if (rejected) {
        clearRegistration(intent);
        throw new Error(rejected);
      }
      if (
        ![1, "UNATTESTED"].includes(status) ||
        typeof result.agent_id !== "string" ||
        !result.agent_id.trim() ||
        typeof result.agent_pubkey !== "string" ||
        !/^[0-9a-f]{64}$/.test(result.agent_pubkey)
      )
        throw new Error(
          activeIntl().formatMessage(messages.creationNotConfirmed),
        );
      const agent: RemoteAgent = {
        id: result.agent_id,
        name: agentName,
        pubkey: result.agent_pubkey,
        status: "Unattested",
      };
      // Hosted provisioning keeps replay until Agents has durably saved setup.
      check(credential, signal);
      retainRegistration(agent, intent);
      // A replay registers the first picture, not the one passed this time.
      return {
        ...agent,
        ...(intent.picture ? { picture: intent.picture } : {}),
      };
    },
    async list(signal: AbortSignal): Promise<readonly RemoteAgent[]> {
      const result = await readRequest(
        "list-agents",
        { include_instructions: true },
        signal,
      );
      if (![1, "SUCCESS"].includes(resultStatus(result.status)))
        throw new Error(activeIntl().formatMessage(messages.noAgentList));
      // Protobuf JSON can omit an empty repeated field.
      const agents = result.agents ?? [];
      if (
        !Array.isArray(agents) ||
        agents.some(
          (row) =>
            !row ||
            typeof row.agent_id !== "string" ||
            !row.agent_id.trim() ||
            typeof row.agent_name !== "string" ||
            typeof row.agent_pubkey !== "string" ||
            !/^[0-9a-f]{64}$/.test(row.agent_pubkey) ||
            (row.agent_instructions !== undefined &&
              !validInstructions(row.agent_instructions)) ||
            (row.allowed_pubkeys !== undefined &&
              (!Array.isArray(row.allowed_pubkeys) ||
                row.allowed_pubkeys.some(
                  (key: unknown) =>
                    typeof key !== "string" || !PUBLIC_KEY.test(key),
                ))) ||
            (row.allowed_channels !== undefined &&
              !validChannels(row.allowed_channels)),
        )
      )
        throw new Error(activeIntl().formatMessage(messages.invalidAgentList));
      return agents.map((row) => {
        const createdAt = managementTimestamp(row.created_at);
        return {
          id: row.agent_id,
          name: row.agent_name,
          pubkey: row.agent_pubkey,
          status: agentStatus(row.status),
          ...(createdAt === undefined ? {} : { createdAt }),
          instructions: row.agent_instructions ?? "",
          ...(typeof row.model_id === "string"
            ? { modelId: row.model_id }
            : {}),
          ...(typeof row.reasoning_effort === "string"
            ? { reasoningEffort: row.reasoning_effort }
            : {}),
          ...(row.model_selection_status !== undefined
            ? {
                modelSelectionStatus: modelSelectionStatus(
                  row.model_selection_status,
                ),
              }
            : {}),
          ...(row.allowed_pubkeys
            ? { allowedPubkeys: row.allowed_pubkeys }
            : {}),
          ...(row.allowed_channels
            ? { allowedChannels: row.allowed_channels }
            : {}),
        };
      });
    },
  };
}
export type AgentClient = ReturnType<typeof createAgentClient>;
