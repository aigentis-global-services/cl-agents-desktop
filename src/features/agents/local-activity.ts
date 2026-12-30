import { toolTitle } from "../../colmenis-mcp/tool-titles";
import type { AgentSessionAssociation } from "./session-admission";
import type { MentionRefusal } from "./owner-attestation";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    cantRetry: {
      id: "agents.localActivity.cantRetry",
      defaultMessage: "This request can't be retried",
    },
    couldntFinish: {
      id: "agents.localActivity.couldntFinish",
      defaultMessage: "Could not finish this request",
    },
    continued: {
      id: "agents.localActivity.continued",
      defaultMessage: "Continued on a later message",
    },
    stopped: { id: "agents.localActivity.stopped", defaultMessage: "Stopped" },
    waiting: {
      id: "agents.localActivity.waiting",
      defaultMessage: "Received · waiting to start",
    },
    starting: {
      id: "agents.localActivity.starting",
      defaultMessage: "Starting",
    },
    finished: {
      id: "agents.localActivity.finished",
      defaultMessage: "Finished",
    },
    verbRun: {
      id: "agents.localActivity.verbRun",
      defaultMessage: "Running a command",
    },
    verbRead: {
      id: "agents.localActivity.verbRead",
      defaultMessage: "Reading a file",
    },
    verbWrite: {
      id: "agents.localActivity.verbWrite",
      defaultMessage: "Writing a file",
    },
    verbEdit: {
      id: "agents.localActivity.verbEdit",
      defaultMessage: "Editing a file",
    },
    verbNotebook: {
      id: "agents.localActivity.verbNotebook",
      defaultMessage: "Editing a notebook",
    },
    verbGrep: {
      id: "agents.localActivity.verbGrep",
      defaultMessage: "Searching files",
    },
    verbGlob: {
      id: "agents.localActivity.verbGlob",
      defaultMessage: "Finding files",
    },
    verbFetch: {
      id: "agents.localActivity.verbFetch",
      defaultMessage: "Reading a web page",
    },
    verbSearch: {
      id: "agents.localActivity.verbSearch",
      defaultMessage: "Searching the web",
    },
    verbTask: {
      id: "agents.localActivity.verbTask",
      defaultMessage: "Running a subtask",
    },
    verbPlan: {
      id: "agents.localActivity.verbPlan",
      defaultMessage: "Updating its plan",
    },
    verbThink: {
      id: "agents.localActivity.verbThink",
      defaultMessage: "Thinking",
    },
    verbReply: {
      id: "agents.localActivity.verbReply",
      defaultMessage: "Writing a reply",
    },
    running: {
      id: "agents.localActivity.running",
      defaultMessage: "Running {target}",
    },
    reading: {
      id: "agents.localActivity.reading",
      defaultMessage: "Reading {target}",
    },
    writing: {
      id: "agents.localActivity.writing",
      defaultMessage: "Writing {target}",
    },
    editing: {
      id: "agents.localActivity.editing",
      defaultMessage: "Editing {target}",
    },
    searchingFor: {
      id: "agents.localActivity.searchingFor",
      defaultMessage: "Searching for {target}",
    },
    listing: {
      id: "agents.localActivity.listing",
      defaultMessage: "Listing files in {target}",
    },
    viewing: {
      id: "agents.localActivity.viewing",
      defaultMessage: "Viewing {target}",
    },
    finding: {
      id: "agents.localActivity.finding",
      defaultMessage: "Finding {target}",
    },
    searchingWeb: {
      id: "agents.localActivity.searchingWeb",
      defaultMessage: "Searching the web for {target}",
    },
    subagent: {
      id: "agents.localActivity.subagent",
      defaultMessage: "Subagent · {target}",
    },
    sending: {
      id: "agents.localActivity.sending",
      defaultMessage: "Sending a message",
    },
    readingConversation: {
      id: "agents.localActivity.readingConversation",
      defaultMessage: "Reading the conversation",
    },
    listingFiles: {
      id: "agents.localActivity.listingFiles",
      defaultMessage: "Listing files",
    },
    viewingImage: {
      id: "agents.localActivity.viewingImage",
      defaultMessage: "Viewing an image",
    },
    compacting: {
      id: "agents.localActivity.compacting",
      defaultMessage: "Compacting its context",
    },
    stepTarget: {
      id: "agents.localActivity.stepTarget",
      defaultMessage: "{name} · {target}",
    },
  }),
);

export const REPLY_CORRELATION_MS = 120_000;

export type LocalWorkState =
  | "waiting"
  | "working"
  | "done"
  | "error"
  | "superseded"
  | "stopped";
/** `stopped`: the owner's Stop ended the turn, as its harness reports it. */
export type WorkOutcome = Readonly<{
  ok: boolean;
  error?: string;
  stopped?: true;
}>;
/** Where a step's tool comes from, when its harness can tell: the Colmenis
 * server. Any other tool has none. */
export type StepOrigin = "colmenis";
/** A harness step: its own tool name and, when known, what it acts on and
 * where the tool comes from. */
export type WorkStep = Readonly<{
  tool: string;
  target?: string;
  origin?: StepOrigin;
}>;
export type LocalVisibleMessage = Readonly<{
  id: string;
  author: string;
  role: "user" | "assistant";
  text: string;
  order: number;
  observedAt: number;
  /** Synthetic inputs are host wakes, not signed user messages. */
  synthetic?: true;
  /** Outgoing text is an attempt until publication succeeds. */
  delivery?: "pending" | "published" | "failed";
}>;
export type LocalConversationEvidence = Readonly<{
  lifecycle: Readonly<{
    id: string;
    revision: number;
    phase: "wake" | "steer" | "handoff";
    observedAt: number;
  }>;
  messages: readonly LocalVisibleMessage[];
  omitted: Readonly<{ messages: number; characters: number }>;
  /** Only inputs accepted and output attempted on this device; never an archive. */
  history: "local";
}>;
export type LocalWork = Readonly<{
  session?: AgentSessionAssociation;
  scope: string;
  agent: string;
  channelId: string;
  messageId: string;
  /** The request ID has no published message to open. */
  syntheticMessage?: true;
  /** The host scheduler's timer ID, present only on a scheduled timer wake. */
  attentionTimerId?: string;
  /** The synthetic request text supplied to the harness, without truncation. */
  requestText?: string;
  threadRootId: string;
  /** Canonical evidence source: a thread root, or null for a flat conversation. */
  sourceRootId?: string | null;
  /** The work is in this thread; absent means channel-level work. */
  thread?: true;
  /** The request is in a relay-verified Solo chat, not a DM or channel. */
  soloChat?: true;
  /** The Solo chat's existing display name when this work started. */
  conversationName?: string;
  state: LocalWorkState;
  startedAt: number;
  /** First observation of the latest identified harness action, in Unix milliseconds.
   * Local evidence only: neither run liveness nor a typing/transport heartbeat. */
  lastAction?: Readonly<{
    turnId: string;
    sequence: number;
    occurredAt: number;
  }>;
  /** Null until acceptance; absent on hosts without lifecycle evidence support. */
  evidence?: LocalConversationEvidence | null;
  /** This run's messages still awaiting publication acknowledgement. */
  publishing?: number;
  /** Recent messages this run published here; their relay echoes are not separate alerts. */
  replyMessages?: readonly Readonly<{ id: string; acknowledgedAt: number }>[];
  /** Recent publication IDs retained with this work entry for transcript navigation,
   * independently of notification echo expiry. Capped at 512 per entry. */
  publishedMessageIds?: readonly string[];
  /** This attempt published a confirmed reply for people, not agent-only coordination. */
  hasUserVisibleReply?: true;
  error?: string;
  /** Latest live step, as the harness named it; display only. */
  step?: WorkStep;
  /** The owner hid this error here; the outcome remains as evidence. */
  dismissed?: true;
  /** Its harness can stop the turn it is in. */
  stoppable?: true;
  /** It can be asked again once it fails. */
  retryable?: true;
  /** Host-owned note about how this turn ran, kept after it settles. */
  notice?: string;
}>;
/** A mention this agent didn't act on, and why: shown only to its owner here. */
export type LocalDecline = Readonly<{
  scope: string;
  agent: string;
  channelId: string;
  messageId: string;
  refusal: MentionRefusal;
}>;
const settled = (state: LocalWorkState) =>
  state === "done" ||
  state === "error" ||
  state === "superseded" ||
  state === "stopped";
export const localWorkRoot = (
  work: Pick<LocalWork, "syntheticMessage" | "thread" | "threadRootId">,
) => (work.syntheticMessage && !work.thread ? undefined : work.threadRootId);
export type LocalAgentSource = {
  work(): readonly LocalWork[];
  /** Mentions declined for who sent them; notified with `subscribeWork`. */
  declined?(): readonly LocalDecline[];
  subscribeWork(listener: () => void): () => void;
  /** Hides one already-seen error on this device; never changes its outcome. */
  dismissError?(work: Pick<LocalWork, "scope" | "agent" | "messageId">): void;
  /** Stops the turn this unsettled request is in, then shows it stopped. */
  interrupt?(
    work: Pick<LocalWork, "scope" | "agent" | "messageId">,
  ): Promise<void>;
  /** Asks again for this failed request, which begins it again; throws when
   * it can't be. */
  retry?(work: Pick<LocalWork, "scope" | "agent" | "messageId">): void;
};

/** App-owned local facts. No relay publication, inference, polling or process control. */
export function createLocalAgentActivity() {
  let work: readonly LocalWork[] = [];
  let declined: readonly LocalDecline[] = [];
  const workListeners = new Set<() => void>();
  const entries = new Map<symbol, LocalWork>();
  const visible = new Map<symbol, readonly LocalVisibleMessage[]>();
  const omissions = new Map<symbol, { messages: number; characters: number }>();
  let revision = 0;
  let order = 0;
  const declines = new Map<string, LocalDecline>();
  const declineKey = (row: Pick<LocalWork, "scope" | "agent" | "messageId">) =>
    `${row.scope}\n${row.agent}\n${row.messageId}`;
  /** How to stop each stoppable request's turn, until it settles. */
  const stops = new Map<symbol, () => Promise<void>>();
  /** How to ask each retryable request again, while its row is kept. */
  const retries = new Map<symbol, () => void>();
  const replyTimers = new Map<symbol, ReturnType<typeof setTimeout>>();
  const publish = () => {
    for (const id of visible.keys())
      if (!entries.has(id)) {
        visible.delete(id);
        omissions.delete(id);
      }
    work = Object.freeze([...entries.values()]);
    declined = Object.freeze([...declines.values()]);
    for (const listener of workListeners) listener();
  };
  const subscribe = (listeners: Set<() => void>, listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const reader: LocalAgentSource = {
    work: () => work,
    declined: () => declined,
    subscribeWork: (listener) => subscribe(workListeners, listener),
    dismissError({ scope, agent, messageId }) {
      for (const [id, row] of entries)
        if (
          row.state === "error" &&
          !row.dismissed &&
          row.scope === scope &&
          row.agent === agent &&
          row.messageId === messageId
        ) {
          entries.set(id, Object.freeze({ ...row, dismissed: true }));
          publish();
          return;
        }
    },
    async interrupt({ scope, agent, messageId }) {
      for (const [id, row] of entries) {
        const stop = stops.get(id);
        if (
          !stop ||
          row.scope !== scope ||
          row.agent !== agent ||
          row.messageId !== messageId
        )
          continue;
        await stop();
        const current = entries.get(id);
        if (!current || settled(current.state)) return;
        stops.delete(id);
        const { step: _step, stoppable: _stoppable, ...rest } = current;
        entries.set(id, Object.freeze({ ...rest, state: "stopped" }));
        publish();
        return;
      }
    },
    retry({ scope, agent, messageId }) {
      for (const [id, row] of entries) {
        const retry = retries.get(id);
        if (
          retry &&
          row.state === "error" &&
          row.scope === scope &&
          row.agent === agent &&
          row.messageId === messageId
        )
          return retry();
      }
      throw new Error(t(txt.cantRetry));
    },
  };
  return {
    reader,
    begin(
      input: Omit<
        LocalWork,
        | "state"
        | "startedAt"
        | "lastAction"
        | "publishing"
        | "replyMessages"
        | "publishedMessageIds"
        | "hasUserVisibleReply"
        | "error"
        | "dismissed"
        | "stoppable"
        | "retryable"
        | "notice"
        | "evidence"
      >,
      retry?: () => void,
      request?: Readonly<{ author: string; text: string }>,
    ) {
      // Keep the newest accepted handling of one exact message; late completions
      // retain their own token and cannot overwrite its replacement. A retry
      // still owns the prior attempt's fresh reply IDs, because those relay
      // echoes may arrive after the activity row is replaced.
      let replaced: LocalWork | undefined;
      declines.delete(declineKey(input));
      for (const [id, row] of entries)
        if (
          row.scope === input.scope &&
          row.agent === input.agent &&
          row.messageId === input.messageId
        ) {
          replaced = row;
          entries.delete(id);
          stops.delete(id);
          retries.delete(id);
          clearTimeout(replyTimers.get(id));
          replyTimers.delete(id);
        }
      // Display budget only, independent of execution. Old settled evidence goes first.
      if (entries.size >= 512) {
        const victim =
          [...entries].find(([, row]) => settled(row.state)) ??
          entries.entries().next().value;
        if (victim) {
          entries.delete(victim[0]);
          stops.delete(victim[0]);
          retries.delete(victim[0]);
          clearTimeout(replyTimers.get(victim[0]));
          replyTimers.delete(victim[0]);
        }
      }
      const id = Symbol();
      const lifecycleId = crypto.randomUUID();
      const actions = new Set<string>();
      const sourceRootId =
        input.sourceRootId === undefined
          ? (localWorkRoot(input) ?? null)
          : input.sourceRootId;
      let accepted = false;
      const retain = (item: LocalVisibleMessage) => {
        const omitted = omissions.get(id) ?? { messages: 0, characters: 0 };
        omitted.characters += Math.max(0, item.text.length - 65_536);
        const messages = [
          ...(visible.get(id) ?? []),
          Object.freeze({ ...item, text: item.text.slice(-65_536) }),
        ];
        // Each work entry and each emitted conversation have the same bounds.
        let characters = messages.reduce(
          (n, message) => n + message.text.length,
          0,
        );
        while (messages.length > 64 || characters > 65_536) {
          const first = messages.shift();
          if (first) {
            characters -= first.text.length;
            omitted.messages++;
            omitted.characters += first.text.length;
          }
        }
        visible.set(id, Object.freeze(messages));
        omissions.set(id, omitted);
      };
      const capture = (
        phase: LocalConversationEvidence["lifecycle"]["phase"],
      ) => {
        const current = entries.get(id);
        if (!current || settled(current.state)) return;
        const matching = [...entries].filter(
          ([, row]) =>
            row.scope === current.scope &&
            row.agent === current.agent &&
            row.channelId === current.channelId &&
            row.sourceRootId === current.sourceRootId &&
            row.session?.sessionKey === current.session?.sessionKey,
        );
        const all = matching
          .flatMap(([key]) => visible.get(key) ?? [])
          .sort((a, b) => a.order - b.order);
        let characters = all.reduce((n, message) => n + message.text.length, 0);
        let omittedMessages = matching.reduce(
          (n, [key]) => n + (omissions.get(key)?.messages ?? 0),
          0,
        );
        let omittedCharacters = matching.reduce(
          (n, [key]) => n + (omissions.get(key)?.characters ?? 0),
          0,
        );
        while (all.length > 64 || characters > 65_536) {
          const first = all.shift();
          if (first) {
            omittedMessages++;
            omittedCharacters += first.text.length;
            characters -= first.text.length;
          }
        }
        entries.set(
          id,
          Object.freeze({
            ...current,
            evidence: Object.freeze({
              lifecycle: Object.freeze({
                id: lifecycleId,
                revision: ++revision,
                phase,
                observedAt: Date.now(),
              }),
              messages: Object.freeze(all),
              omitted: Object.freeze({
                messages: omittedMessages,
                characters: omittedCharacters,
              }),
              history: "local",
            }),
          }),
        );
      };
      if (retry) retries.set(id, retry);
      const expireReplies = () => {
        replyTimers.delete(id);
        const current = entries.get(id);
        if (!current?.replyMessages?.length) return;
        const now = Date.now();
        const replyMessages = current.replyMessages.filter(
          (item) => now - item.acknowledgedAt <= REPLY_CORRELATION_MS,
        );
        if (replyMessages.length !== current.replyMessages.length) {
          const { replyMessages: _replyMessages, ...rest } = current;
          entries.set(
            id,
            Object.freeze({
              ...rest,
              ...(replyMessages.length ? { replyMessages } : {}),
            }),
          );
          publish();
        }
        const oldest = replyMessages[0];
        if (oldest)
          replyTimers.set(
            id,
            setTimeout(
              expireReplies,
              Math.max(
                0,
                oldest.acknowledgedAt + REPLY_CORRELATION_MS - Date.now() + 1,
              ),
            ),
          );
      };
      const startedAt = Math.max(Date.now(), (replaced?.startedAt ?? -1) + 1);
      const replyMessages = replaced?.replyMessages?.filter(
        (item) => startedAt - item.acknowledgedAt <= REPLY_CORRELATION_MS,
      );
      entries.set(
        id,
        Object.freeze({
          ...input,
          sourceRootId,
          evidence: null,
          state: "waiting",
          startedAt,
          ...(replyMessages?.length ? { replyMessages } : {}),
          ...(replaced?.publishedMessageIds
            ? { publishedMessageIds: replaced.publishedMessageIds }
            : {}),
          ...(retry ? { retryable: true } : {}),
        }),
      );
      const oldest = replyMessages?.[0];
      if (oldest)
        replyTimers.set(
          id,
          setTimeout(
            expireReplies,
            Math.max(
              0,
              oldest.acknowledgedAt + REPLY_CORRELATION_MS - Date.now() + 1,
            ),
          ),
        );
      publish();
      const update = (
        state: LocalWorkState,
        error?: string,
        step?: WorkStep,
      ) => {
        const current = entries.get(id);
        if (!current || settled(current.state)) return;
        if (settled(state)) stops.delete(id);
        const next = step ?? (state === "working" ? current.step : undefined);
        if (
          current.state === state &&
          current.error === error &&
          current.step?.tool === next?.tool &&
          current.step?.target === next?.target &&
          current.step?.origin === next?.origin
        )
          return;
        const { step: _step, stoppable, ...rest } = current;
        entries.set(
          id,
          Object.freeze({
            ...rest,
            ...(stoppable && !settled(state) ? { stoppable } : {}),
            state,
            ...(error ? { error: error.slice(0, 500) } : {}),
            ...(next ? { step: next } : {}),
          }),
        );
        publish();
      };
      return {
        channelId: input.channelId,
        threadRootId: input.threadRootId,
        requestText: (requestText: string) => {
          const current = entries.get(id);
          if (
            !current?.syntheticMessage ||
            settled(current.state) ||
            current.requestText === requestText
          )
            return;
          entries.set(id, Object.freeze({ ...current, requestText }));
          publish();
        },
        associate: (session: AgentSessionAssociation) => {
          const current = entries.get(id);
          if (!current) return;
          entries.set(
            id,
            Object.freeze({
              ...current,
              session: structuredClone(session),
            }),
          );
          publish();
        },
        started: () => update("working"),
        action: (eventId: string, observedAt = Date.now()) => {
          const current = entries.get(id);
          if (current?.state !== "working" || !eventId || actions.has(eventId))
            return;
          actions.add(eventId);
          entries.set(
            id,
            Object.freeze({
              ...current,
              lastAction: Object.freeze({
                turnId: lifecycleId,
                sequence: (current.lastAction?.sequence ?? 0) + 1,
                occurredAt: Math.max(
                  observedAt,
                  current.lastAction?.occurredAt ?? 0,
                ),
              }),
            }),
          );
          publish();
        },
        acknowledged: (input?: Readonly<{ steering?: true }>) => {
          const current = entries.get(id);
          if (!current || settled(current.state) || accepted) return;
          accepted = true;
          const text = current.syntheticMessage
            ? current.requestText
            : request?.text;
          if (text !== undefined)
            retain({
              id: current.messageId,
              author: request?.author ?? "host",
              role: "user",
              text,
              order: ++order,
              observedAt: Date.now(),
              ...(current.syntheticMessage ? { synthetic: true } : {}),
            });
          capture(input?.steering ? "steer" : "wake");
          publish();
        },
        confirmSolo: (conversationName?: string) => {
          const current = entries.get(id);
          if (!current || current.soloChat) return;
          entries.set(
            id,
            Object.freeze({
              ...current,
              soloChat: true,
              ...(conversationName?.trim()
                ? { conversationName: conversationName.trim() }
                : {}),
            }),
          );
          publish();
        },
        sending: (text?: string) => {
          const current = entries.get(id);
          if (!current) return () => {};
          const messageId = crypto.randomUUID();
          if (text !== undefined)
            retain({
              id: messageId,
              author: current.agent,
              role: "assistant",
              text,
              order: ++order,
              observedAt: Date.now(),
              delivery: "pending",
            });
          entries.set(
            id,
            Object.freeze({
              ...current,
              publishing: (current.publishing ?? 0) + 1,
            }),
          );
          publish();
          let active = true;
          return (published?: boolean) => {
            if (!active) return;
            active = false;
            const messages = visible.get(id);
            if (messages)
              visible.set(
                id,
                Object.freeze(
                  messages.map((message) =>
                    message.id === messageId
                      ? Object.freeze({
                          ...message,
                          delivery:
                            published === undefined
                              ? ("pending" as const)
                              : published
                                ? ("published" as const)
                                : ("failed" as const),
                        })
                      : message,
                  ),
                ),
              );
            const latest = entries.get(id);
            if (!latest?.publishing) return;
            const publishing = latest.publishing - 1;
            const { publishing: _publishing, ...rest } = latest;
            entries.set(
              id,
              Object.freeze({ ...rest, ...(publishing ? { publishing } : {}) }),
            );
            publish();
          };
        },
        reply: (messageId: string, userVisible = false) => {
          const current = entries.get(id);
          if (!current) return;
          if (current.replyMessages?.some((item) => item.id === messageId)) {
            if (userVisible && !current.hasUserVisibleReply) {
              entries.set(
                id,
                Object.freeze({ ...current, hasUserVisibleReply: true }),
              );
              publish();
            }
            return;
          }
          const now = Date.now();
          const replyMessages = [
            ...(current.replyMessages ?? []).filter(
              (item) => now - item.acknowledgedAt <= REPLY_CORRELATION_MS,
            ),
            Object.freeze({ id: messageId, acknowledgedAt: now }),
          ];
          const publishedMessageIds = Object.freeze(
            [
              ...new Set([...(current.publishedMessageIds ?? []), messageId]),
            ].slice(-512),
          );
          entries.set(
            id,
            Object.freeze({
              ...current,
              replyMessages,
              publishedMessageIds,
              ...(userVisible ? { hasUserVisibleReply: true as const } : {}),
            }),
          );
          clearTimeout(replyTimers.get(id));
          const oldest = replyMessages[0];
          if (oldest)
            replyTimers.set(
              id,
              setTimeout(
                expireReplies,
                Math.max(
                  0,
                  oldest.acknowledgedAt + REPLY_CORRELATION_MS - Date.now() + 1,
                ),
              ),
            );
          publish();
        },
        // Keep the exact request outcome after the harness acknowledges a
        // newer message, without presenting the earlier work as successful.
        supersede: () => update("superseded"),
        /** Latest live step reported by the plugin; display only. */
        step: (tool: string, target?: string, origin?: StepOrigin) => {
          const name = tool.trim().slice(0, 80);
          const on = target?.trim().replace(/\s+/g, " ").slice(0, 160);
          if (name)
            update("working", undefined, {
              tool: name,
              ...(on ? { target: on } : {}),
              ...(origin === "colmenis" ? { origin } : {}),
            });
        },
        finish: (result: WorkOutcome) => {
          if (accepted) capture("handoff");
          update(
            result.stopped ? "stopped" : result.ok ? "done" : "error",
            result.ok ? undefined : result.error || t(txt.couldntFinish),
          );
        },
        /** Moves the work to where its turn was placed: the thread on `root`,
         * or the channel's top level. Work in a flat conversation stays. */
        placed: (root?: string) => {
          const current = entries.get(id);
          if (
            !current ||
            current.sourceRootId === null ||
            settled(current.state) ||
            (root
              ? current.thread && current.threadRootId === root
              : !current.thread)
          )
            return;
          const { thread: _thread, ...rest } = current;
          entries.set(
            id,
            Object.freeze({
              ...rest,
              ...(root ? { thread: true as const, threadRootId: root } : {}),
            }),
          );
          publish();
        },
        /** Notes how this turn ran, such as without its gateway. */
        notice: (text: string) => {
          const current = entries.get(id);
          const notice = text.trim().slice(0, 500);
          if (!current || !notice || current.notice === notice) return;
          entries.set(id, Object.freeze({ ...current, notice }));
          publish();
        },
        /** The harness's way to stop this request's turn, offered as Stop. */
        interruptible: (stop: () => Promise<void>) => {
          const current = entries.get(id);
          if (!current || settled(current.state)) return;
          stops.set(id, stop);
          if (current.stoppable) return;
          entries.set(id, Object.freeze({ ...current, stoppable: true }));
          publish();
        },
        /** With a `refusal`, keeps a note of why the agent didn't act. */
        remove: (refusal?: MentionRefusal) => {
          stops.delete(id);
          retries.delete(id);
          clearTimeout(replyTimers.get(id));
          replyTimers.delete(id);
          const row = entries.get(id);
          if (!entries.delete(id)) return;
          if (refusal && row) {
            // Display budget only: the oldest note goes first.
            const oldest = declines.size >= 512 && declines.keys().next().value;
            if (oldest) declines.delete(oldest);
            const { scope, agent, channelId, messageId } = row;
            declines.set(
              declineKey(row),
              Object.freeze({ scope, agent, channelId, messageId, refusal }),
            );
          }
          publish();
        },
      };
    },
    clear(scope?: string, agent?: string) {
      let changed = false;
      for (const [id, row] of entries)
        if (
          (!scope || row.scope === scope) &&
          (!agent || row.agent === agent)
        ) {
          entries.delete(id);
          stops.delete(id);
          retries.delete(id);
          clearTimeout(replyTimers.get(id));
          replyTimers.delete(id);
          changed = true;
        }
      for (const [key, row] of declines)
        if (
          (!scope || row.scope === scope) &&
          (!agent || row.agent === agent)
        ) {
          declines.delete(key);
          changed = true;
        }
      if (changed) publish();
    },
  };
}
export type LocalAgentActivity = ReturnType<typeof createLocalAgentActivity>;

/** One aggregation for all local channel/thread/message status presentations. */
/** Received, or handed over but not yet on a first step: shown as breathing "Starting". */
export function breathing(row: Pick<LocalWork, "state" | "step"> | undefined) {
  return row?.state === "waiting" || (row?.state === "working" && !row.step);
}

export function localActivity(
  snapshot: { local?: readonly LocalWork[] } | undefined,
  channelId: string,
  threadRootId?: string,
) {
  const rows = (snapshot?.local ?? []).filter(
    (row) =>
      row.channelId === channelId &&
      (!threadRootId || row.threadRootId === threadRootId),
  );
  const agents = new Map<string, LocalWork>();
  const rank = {
    superseded: 0,
    stopped: 0,
    done: 0,
    error: 1,
    waiting: 2,
    working: 3,
  };
  for (const row of rows) {
    const previous = agents.get(row.agent);
    if (!previous || rank[row.state] > rank[previous.state])
      agents.set(row.agent, row);
  }
  return agents;
}
export function localWorkLabel(
  row: Pick<LocalWork, "state" | "error" | "step" | "notice">,
) {
  if (row.state === "superseded") return t(txt.continued);
  if (row.state === "stopped") return t(txt.stopped);
  return row.state === "waiting"
    ? t(txt.waiting)
    : row.state === "working"
      ? row.step
        ? stepText(row.step)
        : t(txt.starting)
      : row.state === "error"
        ? // A failure keeps how its turn ran, such as without its gateway.
          [row.error || t(txt.couldntFinish), row.notice]
            .filter(Boolean)
            .join(" · ")
        : t(txt.finished);
}

/** Fallback phrases for steps without a target. No model rewrites harness text. */
const verbs: Record<string, () => string> = {
  Bash: () => t(txt.verbRun),
  Shell: () => t(txt.verbRun),
  Read: () => t(txt.verbRead),
  Write: () => t(txt.verbWrite),
  Edit: () => t(txt.verbEdit),
  MultiEdit: () => t(txt.verbEdit),
  NotebookEdit: () => t(txt.verbNotebook),
  Grep: () => t(txt.verbGrep),
  Glob: () => t(txt.verbGlob),
  WebFetch: () => t(txt.verbFetch),
  WebSearch: () => t(txt.verbSearch),
  Task: () => t(txt.verbTask),
  Agent: () => t(txt.verbTask),
  TodoWrite: () => t(txt.verbPlan),
  Thinking: () => t(txt.verbThink),
  "Writing reply": () => t(txt.verbReply),
};
/** Readable "doing what" wording. Fixed lookup over the harness's own tool
 * names and targets; Claude's command descriptions are already plain English. */
const readable: Record<string, (target: string) => string> = {
  Bash: (target) => target,
  Shell: (target) => t(txt.running, { target }),
  Read: (target) => t(txt.reading, { target }),
  Write: (target) => t(txt.writing, { target }),
  Edit: (target) => t(txt.editing, { target }),
  MultiEdit: (target) => t(txt.editing, { target }),
  NotebookEdit: (target) => t(txt.editing, { target }),
  Grep: (target) => t(txt.searchingFor, { target }),
  ListFiles: (target) => t(txt.listing, { target }),
  ImageView: (target) => t(txt.viewing, { target }),
  Glob: (target) => t(txt.finding, { target }),
  WebFetch: (target) => t(txt.reading, { target }),
  WebSearch: (target) => t(txt.searchingWeb, { target }),
  Task: (target) => t(txt.subagent, { target }),
  Agent: (target) => t(txt.subagent, { target }),
};
const untargeted: Record<string, () => string> = {
  send: () => t(txt.sending),
  send_message: () => t(txt.sending),
  read: () => t(txt.readingConversation),
  TodoWrite: () => t(txt.verbPlan),
  ListFiles: () => t(txt.listingFiles),
  ImageView: () => t(txt.viewingImage),
  Compacting: () => t(txt.compacting),
};
export function stepText(step: WorkStep) {
  const phrase = step.target && readable[step.tool];
  if (phrase && step.target) return phrase(step.target);
  const known = untargeted[step.tool] ?? verbs[step.tool];
  if (known) return known();
  // A Colmenis tool's bare name is the same string as another server's `search`
  // or a harness's own file `edit`, so only a step its harness identified as
  // Colmenis is titled. Any other shows the name as reported.
  const name =
    (step.origin === "colmenis" ? toolTitle(step.tool) : undefined) ??
    step.tool;
  return step.target ? t(txt.stepTarget, { name, target: step.target }) : name;
}
