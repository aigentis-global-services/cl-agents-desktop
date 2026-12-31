import { useRef, useState } from "react";
import type { ComposerSession } from "./composer-session";
import { canAddMembers } from "../channel-members/members";
import type { MentionRecipient } from "./mention-draft";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Button } from "../../shared/design-system/ui/Button";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { SharedAgentWarning } from "../channel-links/badges";
import { knownAgentPubkeys } from "../agents/known";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    title: {
      id: "messages.nonmemberMentions.title",
      defaultMessage: "Mention people outside this channel?",
    },
    doNothing: {
      id: "messages.nonmemberMentions.doNothing",
      defaultMessage: "Do nothing",
    },
    sendAnyway: {
      id: "messages.nonmemberMentions.sendAnyway",
      defaultMessage: "Send anyway",
    },
    inviting: {
      id: "messages.nonmemberMentions.inviting",
      defaultMessage: "Inviting…",
    },
    invite: {
      id: "messages.nonmemberMentions.invite",
      defaultMessage: "Invite",
    },
    errorKept: {
      id: "messages.nonmemberMentions.errorKept",
      defaultMessage:
        "{error} Your draft is kept. Some people may already have been added.",
    },
    describeAdd: {
      id: "messages.nonmemberMentions.describeAdd",
      defaultMessage:
        "{count, plural, one {{names} is} other {{names} are}} not in this channel. Invite them to the channel, or send without inviting them.",
    },
    describeNoAdd: {
      id: "messages.nonmemberMentions.describeNoAdd",
      defaultMessage:
        "{count, plural, one {{names} is} other {{names} are}} not in this channel. You cannot add people to this channel. You can still send without inviting them.",
    },
  }),
);

type Pending = {
  people: readonly MentionRecipient[];
  signal: AbortSignal;
  current(): boolean;
  finish(references: readonly string[] | null): void;
  busy: boolean;
  error?: string;
};

/** One consent decision for a captured send. The session owns durable additions. */
export function useNonmemberMentions(
  session: ComposerSession,
  channelId: string,
  restoreFocus: () => void,
) {
  const [pending, setPending] = useState<Pending>();
  const adding = useRef(false);
  // Mentioning someone outside the channel usually means you want them here,
  // so Enter right after Send invites. Escape and Close keep the draft unsent.
  const inviteAction = useRef<HTMLButtonElement>(null);
  const channel = session.channels
    .list()
    .channels.find((item) => item.id === channelId);
  const canAdd = !!channel && canAddMembers(session, channel);
  // Inviting an agent into a shared channel carries its memory across.
  const agentKeys =
    pending && channel?.linked && canAdd
      ? knownAgentPubkeys(
          session.profiles.snapshot(),
          session.agentChoices.snapshot(),
        )
      : undefined;
  const warnsAgent = !!pending?.people.some((person) =>
    agentKeys?.has(person.pubkey),
  );
  async function add() {
    if (!pending || adding.current || !canAdd) return;
    adding.current = true;
    const request = pending;
    const check = () => {
      request.signal.throwIfAborted();
      if (!request.current())
        throw new Error("The draft changed. Close this dialog and send again.");
    };
    setPending({ ...request, busy: true });
    try {
      check();
      // Requested together, so they go to the relay together.
      const failed = (
        await Promise.allSettled(
          request.people.map((person) =>
            session.memberAdditions.add(channelId, person.pubkey),
          ),
        )
      ).find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
      check();
      request.finish([]);
    } catch (reason) {
      if (!request.signal.aborted)
        setPending({
          ...request,
          busy: false,
          error: reason instanceof Error ? reason.message : String(reason),
        });
    } finally {
      adding.current = false;
    }
  }
  return {
    prepare(
      people: readonly MentionRecipient[],
      signal: AbortSignal,
      current: () => boolean,
    ) {
      signal.throwIfAborted();
      return new Promise<readonly string[] | null>((resolve) => {
        const finish = (references: readonly string[] | null) => {
          signal.removeEventListener("abort", abort);
          setPending(undefined);
          resolve(references);
        };
        const abort = () => finish(null);
        signal.addEventListener("abort", abort, { once: true });
        setPending({ people, signal, current, finish, busy: false });
      });
    },
    dialog: (
      <Dialog
        size="compact"
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) pending?.finish(null);
        }}
        title={activeIntl().formatMessage(uiText.title)}
        description={pending && describe(pending.people, canAdd)}
        preventClose={!!pending?.busy}
        initialFocus={canAdd ? inviteAction : undefined}
        finalFocus={() => {
          restoreFocus();
          return false;
        }}
        actions={
          <>
            <Button
              type="button"
              disabled={pending?.busy}
              onClick={() =>
                pending?.finish(pending.people.map((person) => person.pubkey))
              }
            >
              {canAdd
                ? activeIntl().formatMessage(uiText.doNothing)
                : activeIntl().formatMessage(uiText.sendAnyway)}
            </Button>
            {canAdd && (
              <Button
                ref={inviteAction}
                type="button"
                variant="prominent"
                disabled={pending?.busy}
                onClick={() => void add()}
              >
                {pending?.busy
                  ? activeIntl().formatMessage(uiText.inviting)
                  : activeIntl().formatMessage(uiText.invite)}
              </Button>
            )}
          </>
        }
      >
        {warnsAgent && <SharedAgentWarning />}
        {pending?.error ? (
          <p role="alert">
            {activeIntl().formatMessage(uiText.errorKept, {
              error: pending.error,
            })}
          </p>
        ) : null}
      </Dialog>
    ),
  };
}

/** Match aigentis-global-services/cl-agents-core desktop: name the people, then the available outcome. */
function describe(people: readonly MentionRecipient[], canAdd: boolean) {
  const names = people.map((person) => person.name).join(", ");
  const values = { names, count: people.length };
  return canAdd
    ? activeIntl().formatMessage(uiText.describeAdd, values)
    : activeIntl().formatMessage(uiText.describeNoAdd, values);
}
