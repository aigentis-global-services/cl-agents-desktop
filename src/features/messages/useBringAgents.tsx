import { useRef, useState } from "react";
import type { ComposerSession } from "./composer-session";
import { canAddMembers } from "../channel-members/members";
import { communityHost } from "./community-host";
import type { Agent, Agents } from "../agents/service";
import { sameAgent } from "../agents/AgentManage";
import { splitPartition } from "../relay/partition";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Button } from "../../shared/design-system/ui/Button";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { SharedAgentWarning } from "../channel-links/badges";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    thisCommunity: {
      id: "messages.bringAgents.thisCommunity",
      defaultMessage: "this community",
    },
    otherCommunity: {
      id: "messages.bringAgents.otherCommunity",
      defaultMessage: "its other community",
    },
    inReviewed: {
      id: "messages.bringAgents.inReviewed",
      defaultMessage:
        "{count, plural, one {{names} is} other {{names} are}} in {here}",
    },
    bringTitle: {
      id: "messages.bringAgents.bringTitle",
      defaultMessage: "Bring {names} into {here}?",
    },
    dontSend: {
      id: "messages.bringAgents.dontSend",
      defaultMessage: "Don't send",
    },
    dontBring: {
      id: "messages.bringAgents.dontBring",
      defaultMessage: "Don't bring",
    },
    send: { id: "messages.bringAgents.send", defaultMessage: "Send" },
    bringThem: {
      id: "messages.bringAgents.bringThem",
      defaultMessage: "Bring them here",
    },
    bringIt: {
      id: "messages.bringAgents.bringIt",
      defaultMessage: "Bring it here",
    },
    errorKept: {
      id: "messages.bringAgents.errorKept",
      defaultMessage: "{error} Your draft is kept.",
    },
    errorKeptBrought: {
      id: "messages.bringAgents.errorKeptBrought",
      defaultMessage:
        "{error} Your draft is kept. {count, plural, one {{names} is} other {{names} are}} now in {here}.",
    },
    describeReviewed: {
      id: "messages.bringAgents.describeReviewed",
      defaultMessage:
        "{count, plural, one {It is} other {They are}} now in this community. Send your message, or keep your draft.",
    },
    describe: {
      id: "messages.bringAgents.describe",
      defaultMessage:
        "{count, plural, one {{name} is in {other}. Bringing it here adds the same agent.} other {They are in {other}. Bringing them here adds the same agents.}} {same}{canAdd, select, yes {} other { You cannot add people to this channel, so {count, plural, one {it} other {they}} will not be added to it.}}",
    },
  }),
);

const sentence = (text: string) => text.replace(/\.?$/, ".");
const named = (agents: readonly Agent[]) =>
  agents.map((agent) => agent.name).join(", ");

type Pending = {
  agents: readonly Agent[];
  signal: AbortSignal;
  current(): boolean;
  finish(added: readonly string[] | null): void;
  /** What a retry must not repeat, and what the owner is told afterwards. */
  progress: { joined: Set<string>; added: Set<string>; notes: string[] };
  /** Everything is done but some details did not carry over; sending is next. */
  reviewed?: true;
  busy: boolean;
  error?: string;
};

/**
 * One consent decision before a send brings the owner's agents from their other
 * communities into this one. Declining or closing sends nothing; the draft and
 * its mention stay. Resolves with the keys added to the channel, or null.
 */
export function useBringAgents(
  session: ComposerSession,
  agents: Agents | undefined,
  channelId: string,
  restoreFocus: () => void,
) {
  const [pending, setPending] = useState<Pending>();
  const working = useRef(false);
  const safeAction = useRef<HTMLButtonElement>(null);
  // Read only while it asks, not on every render of the composer.
  const channel =
    pending &&
    session.channels.list().channels.find((item) => item.id === channelId);
  const canAdd = !!channel && canAddMembers(session, channel);
  const here =
    (pending &&
      communityHost(splitPartition(session.scope)?.communityOrigin ?? "")) ??
    activeIntl().formatMessage(uiText.thisCommunity);
  async function bring() {
    if (!pending || !agents || working.current) return;
    working.current = true;
    const request = pending;
    const { joined, added, notes } = request.progress;
    const check = () => {
      request.signal.throwIfAborted();
      if (!request.current())
        throw new Error("The draft changed. Close this dialog and send again.");
    };
    setPending({ ...request, busy: true });
    try {
      for (const agent of request.agents) {
        check();
        if (!joined.has(agent.pubkey)) {
          // Another window may have brought it meanwhile.
          if (agents.find(agent.pubkey)?.place !== "here")
            notes.push(...(await agents.join(agent.key)).notes);
          joined.add(agent.pubkey);
        }
      }
      check();
      // Requested together, so they go to the relay together.
      const results = await Promise.allSettled(
        canAdd
          ? request.agents
              .filter((agent) => !added.has(agent.pubkey))
              .map((agent) =>
                session.memberAdditions
                  .add(channelId, agent.pubkey)
                  .then(() => added.add(agent.pubkey)),
              )
          : [],
      );
      const failed = results.find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
      check();
      if (notes.length) setPending({ ...request, busy: false, reviewed: true });
      else request.finish([...added]);
    } catch (reason) {
      if (!request.signal.aborted)
        setPending({
          ...request,
          busy: false,
          error: sentence(
            reason instanceof Error ? reason.message : String(reason),
          ),
        });
    } finally {
      working.current = false;
    }
  }
  const many = (pending?.agents.length ?? 0) > 1;
  const brought =
    pending?.agents.filter((agent) =>
      pending.progress.joined.has(agent.pubkey),
    ) ?? [];
  return {
    prepare(
      people: readonly Agent[],
      signal: AbortSignal,
      current: () => boolean,
    ) {
      signal.throwIfAborted();
      return new Promise<readonly string[] | null>((resolve) => {
        const finish = (added: readonly string[] | null) => {
          signal.removeEventListener("abort", abort);
          setPending(undefined);
          resolve(added);
        };
        const abort = () => finish(null);
        signal.addEventListener("abort", abort, { once: true });
        setPending({
          agents: people,
          signal,
          current,
          finish,
          progress: { joined: new Set(), added: new Set(), notes: [] },
          busy: false,
        });
      });
    },
    dialog: (
      <Dialog
        size="compact"
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) pending?.finish(null);
        }}
        title={
          pending &&
          (pending.reviewed
            ? activeIntl().formatMessage(uiText.inReviewed, {
                names: named(pending.agents),
                count: pending.agents.length,
                here,
              })
            : activeIntl().formatMessage(uiText.bringTitle, {
                names: named(pending.agents),
                here,
              }))
        }
        description={
          pending && describe(pending.agents, canAdd, !!pending.reviewed)
        }
        preventClose={!!pending?.busy}
        // Bringing an agent changes who is in the channel, so Enter starts on
        // declining while Bring and Send retain their action styling.
        initialFocus={safeAction}
        finalFocus={() => {
          restoreFocus();
          return false;
        }}
        actions={
          <>
            <Button
              ref={safeAction}
              type="button"
              disabled={pending?.busy}
              onClick={() => pending?.finish(null)}
            >
              {pending?.reviewed
                ? activeIntl().formatMessage(uiText.dontSend)
                : activeIntl().formatMessage(uiText.dontBring)}
            </Button>
            <Button
              type="button"
              variant="prominent"
              // Keeps its label and focus, so Enter goes on to Send.
              loading={!!pending?.busy}
              onClick={() =>
                pending?.reviewed
                  ? pending.finish([...pending.progress.added])
                  : void bring()
              }
            >
              {pending?.reviewed
                ? activeIntl().formatMessage(uiText.send)
                : many
                  ? activeIntl().formatMessage(uiText.bringThem)
                  : activeIntl().formatMessage(uiText.bringIt)}
            </Button>
          </>
        }
      >
        {channel?.linked && !pending?.reviewed && <SharedAgentWarning />}
        {pending?.progress.notes.length ? (
          <p role="status">{pending.progress.notes.join(" ")}</p>
        ) : null}
        {pending?.error ? (
          <p role="alert">
            {brought.length
              ? activeIntl().formatMessage(uiText.errorKeptBrought, {
                  error: pending.error,
                  names: named(brought),
                  count: brought.length,
                  here,
                })
              : activeIntl().formatMessage(uiText.errorKept, {
                  error: pending.error,
                })}
          </p>
        ) : null}
      </Dialog>
    ),
  };
}

function describe(
  agents: readonly Agent[],
  canAdd: boolean,
  reviewed: boolean,
) {
  const many = agents.length > 1;
  if (reviewed)
    return activeIntl().formatMessage(uiText.describeReviewed, {
      count: agents.length,
    });
  const other = [
    ...new Set(
      agents.map(
        (agent) =>
          communityHost(agent.relay) ??
          activeIntl().formatMessage(uiText.otherCommunity),
      ),
    ),
  ].join(", ");
  return activeIntl().formatMessage(uiText.describe, {
    count: agents.length,
    name: agents[0]?.name ?? "",
    other,
    same: many ? sameAgent(true) : sameAgent(),
    canAdd: canAdd ? "yes" : "no",
  });
}
