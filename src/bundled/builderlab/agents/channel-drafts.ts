// Colmenis addition (COL-450, ADR D98): the requester's channel drafts, read
// and answered through the runtime's Beekeeper routes. Apart from the agent
// client so it stays small.
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { draftErrorMessage } from "../../../features/agents/agent-drafts";
import {
  parseChannelDraft,
  type ChannelDraftChanges,
  type RemoteChannelDrafts,
} from "../../../features/agents/channel-drafts";
import type { HostResponse } from "../../../features/host/service";
import { UNAUTHORIZED, type BuilderlabSession } from "../session";

const messages = defineMessages({
  unavailable: {
    id: "builderlabAgents.client.unavailableAccount",
    defaultMessage:
      "Builderlab remote agents are unavailable for this account.",
  },
  unreachable: {
    id: "builderlabAgents.client.unreachable",
    defaultMessage: "Could not reach Builderlab. Try again.",
  },
  invalidResponse: {
    id: "builderlabAgents.client.invalidResponse",
    defaultMessage: "Builderlab returned an invalid response.",
  },
  invalidList: {
    id: "builderlabAgents.channelDrafts.invalidList",
    defaultMessage: "Builderlab returned an invalid channel draft list.",
  },
});

const errorOf = (response: HostResponse) => {
  try {
    const error = JSON.parse(response.body)?.error;
    return {
      code: typeof error?.code === "string" ? error.code : undefined,
      message:
        typeof error?.message === "string" && error.message.trim()
          ? error.message
          : undefined,
    };
  } catch {
    return { code: undefined, message: undefined };
  }
};

export function createChannelDraftClient(session: BuilderlabSession) {
  async function request(
    path: string,
    body: unknown,
    signal: AbortSignal,
  ): Promise<Record<string, unknown>> {
    signal.throwIfAborted();
    const credential = await session.freshCredential(signal);
    if (!credential.account.canUseRemoteAgents)
      throw new Error(activeIntl().formatMessage(messages.unavailable));
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path: `/v3/beekeeper/${path}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch {
      signal.throwIfAborted();
      throw new Error(activeIntl().formatMessage(messages.unreachable));
    }
    signal.throwIfAborted();
    if (response.status === 401)
      throw Object.assign(new Error(UNAUTHORIZED), { status: 401 });
    if (response.status < 200 || response.status >= 300) {
      const { code, message } = errorOf(response);
      throw Object.assign(
        new Error(message ?? draftErrorMessage(response.status, code)),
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
  const answered = async (path: string, body: unknown, signal: AbortSignal) =>
    parseChannelDraft((await request(path, body, signal)).draft);
  return {
    async list({ signal }: { signal: AbortSignal }) {
      const result = await request(
        "list-agent-drafts",
        { kind: "channel" },
        signal,
      );
      if (!Array.isArray(result.drafts))
        throw new Error(activeIntl().formatMessage(messages.invalidList));
      return result.drafts.map(parseChannelDraft);
    },
    update: ({
      draftId,
      changes,
      signal,
    }: {
      draftId: string;
      changes: ChannelDraftChanges;
      signal: AbortSignal;
    }) =>
      answered("update-agent-draft", { draft_id: draftId, changes }, signal),
    approve: ({
      draftId,
      channelId,
      signal,
    }: {
      draftId: string;
      channelId: string;
      signal: AbortSignal;
    }) =>
      answered(
        "approve-agent-draft",
        { draft_id: draftId, channel_id: channelId },
        signal,
      ),
    reject: ({ draftId, signal }: { draftId: string; signal: AbortSignal }) =>
      answered("reject-agent-draft", { draft_id: draftId }, signal),
  };
}

/** The provider's channel drafts, each call on the server it started on and,
 * but for the background list, after sign-in. */
export function hostedChannelDrafts(
  session: BuilderlabSession,
  pinned: <T>(
    signal: AbortSignal,
    run: (signal: AbortSignal) => Promise<T>,
  ) => Promise<T>,
): RemoteChannelDrafts {
  const client = createChannelDraftClient(session);
  const signedIn = <T>(
    signal: AbortSignal,
    run: (signal: AbortSignal) => Promise<T>,
  ) =>
    pinned(signal, async (signal) => {
      await session.ensureSignedIn(signal);
      return run(signal);
    });
  return {
    list: ({ signal }) =>
      pinned(signal, async (signal) => {
        // A background read never starts a sign-in or asks an account
        // without remote agents.
        const current = session.snapshot();
        if (
          current.status !== "signed-in" ||
          !current.account?.canUseRemoteAgents
        )
          return [];
        return client.list({ signal });
      }),
    update: (input) =>
      signedIn(input.signal, (signal) => client.update({ ...input, signal })),
    approve: (input) =>
      signedIn(input.signal, (signal) => client.approve({ ...input, signal })),
    reject: (input) =>
      signedIn(input.signal, (signal) => client.reject({ ...input, signal })),
  };
}
