import { useRef, useState } from "react";
import type { Agents } from "../agents/service";
import type { PortableAgent } from "../agents/native";
import type { MentionRecipient } from "./mention-draft";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Button } from "../../shared/design-system/ui/Button";
import { Select } from "../../shared/design-system/ui/Select";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    importedOne: {
      id: "messages.oldAgentMentions.importedOne",
      defaultMessage: "{name} was imported",
    },
    importedMany: {
      id: "messages.oldAgentMentions.importedMany",
      defaultMessage: "These agents were imported",
    },
    importOne: {
      id: "messages.oldAgentMentions.importOne",
      defaultMessage: "Import {name}?",
    },
    importMany: {
      id: "messages.oldAgentMentions.importMany",
      defaultMessage: "Import these agents?",
    },
    sendWhenReady: {
      id: "messages.oldAgentMentions.sendWhenReady",
      defaultMessage: "Send when you're ready. Closing this keeps your draft.",
    },
    justSend: {
      id: "messages.oldAgentMentions.justSend",
      defaultMessage: "Just send",
    },
    send: { id: "messages.oldAgentMentions.send", defaultMessage: "Send" },
    importAndSend: {
      id: "messages.oldAgentMentions.importAndSend",
      defaultMessage: "Import and send",
    },
    importAs: {
      id: "messages.oldAgentMentions.importAs",
      defaultMessage: "Import as",
    },
    agentTypes: {
      id: "messages.oldAgentMentions.agentTypes",
      defaultMessage: "Agent types",
    },
    errorKept: {
      id: "messages.oldAgentMentions.errorKept",
      defaultMessage:
        "{error} Your draft is kept. Agents already imported stay imported.",
    },
    describe: {
      id: "messages.oldAgentMentions.describe",
      defaultMessage:
        "{names} {count, plural, one {is} other {are}} set up in the preview version of Colmenis. Are you ready to import {count, plural, one {it} other {them}} to Colmenis 1.0? This will keep {count, plural, one {its} other {their}} {adopts, select, yes {{count, plural, one {name, avatar, and instructions} other {names, avatars, and instructions}}} other {{count, plural, one {name and avatar} other {names and avatars}}}} and start running {count, plural, one {it} other {them}} in this app.",
    },
  }),
);

type Pending = {
  found: readonly PortableAgent[];
  signal: AbortSignal;
  current(): boolean;
  /** null stops the send; otherwise the agents sent to without importing. */
  finish(declined: readonly string[] | null): void;
  busy: boolean;
  error?: string;
  /** What an import that came through still needs the owner to know. */
  notes?: readonly string[];
};

// Agents the owner chose to send to without importing; not asked again this run.
const declined = new Set<string>();

/** Offers to import a mentioned agent that only an earlier Colmenis on this
 * machine runs, before the send that would otherwise go unanswered. */
export function useOldAgentMentions(
  agents: Agents | undefined,
  restoreFocus: () => void,
) {
  const [pending, setPending] = useState<Pending>();
  const [type, setType] = useState<string>();
  const importing = useRef(false);
  // Importing gives the agent a key here, so a hosted type cannot take one.
  const types = agents?.types().filter((item) => !item.remote) ?? [];
  const chosen = types.find((item) => item.key === type) ?? types[0];
  // The import came through with notes, and only sending is left.
  const imported = !!pending?.notes && !pending.error;
  async function port() {
    if (!agents || !pending || !chosen || importing.current) return;
    importing.current = true;
    // A retry starts clean, without the last attempt's error or notes.
    const { found, signal, current, finish } = pending;
    const request = { found, signal, current, finish };
    setPending({ ...request, busy: true });
    const notes: string[] = [];
    const check = () => {
      request.signal.throwIfAborted();
      if (!request.current())
        throw new Error("The draft changed. Close this dialog and send again.");
    };
    try {
      for (const agent of request.found) {
        check();
        // A retry after a partial failure skips the ones that came over.
        if (agents.find(agent.pubkey)) continue;
        const ported = await agents.port({
          source: agent.source,
          pubkey: agent.pubkey,
          type: chosen.key,
        });
        notes.push(...ported.notes);
      }
      // A send stopped while the last import ran leaves this request behind.
      check();
      // As on the Agents page, what still needs a hand is said before moving on.
      if (notes.length) setPending({ ...request, busy: false, notes });
      else request.finish([]);
    } catch (reason) {
      if (!request.signal.aborted)
        setPending({
          ...request,
          busy: false,
          error: reason instanceof Error ? reason.message : String(reason),
          ...(notes.length ? { notes } : {}),
        });
    } finally {
      importing.current = false;
    }
  }
  return {
    /** The mentioned agents an earlier Colmenis on this machine still runs;
     * at once when none can be, so an ordinary send stays synchronous. */
    find(
      people: readonly MentionRecipient[],
    ): readonly PortableAgent[] | Promise<readonly PortableAgent[]> {
      if (!agents || !types.length) return [];
      // Agents already here, and ones the owner declined, are never offered.
      const here = new Set(
        agents.snapshot().agents.map((agent) => agent.pubkey),
      );
      const mentioned = new Set(
        people
          .map((person) => person.pubkey)
          .filter((key) => !declined.has(key) && !here.has(key)),
      );
      if (!mentioned.size) return [];
      // Only the desktop app can read earlier stores; elsewhere none are found.
      return agents.portable().then(
        (result) =>
          result.agents.filter((agent) => mentioned.has(agent.pubkey)),
        () => [],
      );
    },
    /** Resolves null when the owner closed the dialog and the send stops;
     * otherwise the agents to pass to `decline` once the message goes out. */
    ask(
      found: readonly PortableAgent[],
      signal: AbortSignal,
      current: () => boolean,
    ) {
      signal.throwIfAborted();
      return new Promise<readonly string[] | null>((resolve) => {
        const finish = (declined: readonly string[] | null) => {
          signal.removeEventListener("abort", abort);
          setPending(undefined);
          resolve(declined);
        };
        const abort = () => finish(null);
        signal.addEventListener("abort", abort, { once: true });
        setPending({ found, signal, current, finish, busy: false });
      });
    },
    /** Records agents sent to without importing, so this run asks no more.
     * Called only once every step before sending passed, since a send
     * stopped later leaves nothing declined. */
    decline(keys: readonly string[]) {
      for (const key of keys) declined.add(key);
    },
    dialog: (
      <Dialog
        size="compact"
        open={!!pending}
        onOpenChange={(open) => {
          if (!open) pending?.finish(null);
        }}
        title={
          imported
            ? pending.found.length === 1
              ? activeIntl().formatMessage(uiText.importedOne, {
                  name: pending.found[0]?.name ?? "",
                })
              : activeIntl().formatMessage(uiText.importedMany)
            : pending?.found.length === 1
              ? activeIntl().formatMessage(uiText.importOne, {
                  name: pending.found[0]?.name ?? "",
                })
              : activeIntl().formatMessage(uiText.importMany)
        }
        description={
          pending &&
          (imported
            ? activeIntl().formatMessage(uiText.sendWhenReady)
            : describe(pending.found, !!chosen?.adopt))
        }
        preventClose={!!pending?.busy}
        finalFocus={() => {
          restoreFocus();
          return false;
        }}
        actions={
          // One primary button through every step, so its focus survives.
          <>
            {!imported && (
              <Button
                type="button"
                disabled={pending?.busy}
                onClick={() =>
                  pending?.finish(pending.found.map((agent) => agent.pubkey))
                }
              >
                {activeIntl().formatMessage(uiText.justSend)}
              </Button>
            )}
            <Button
              type="button"
              variant="prominent"
              loading={!!pending?.busy}
              disabled={!imported && !chosen}
              onClick={() => (imported ? pending.finish([]) : void port())}
            >
              {imported
                ? activeIntl().formatMessage(uiText.send)
                : activeIntl().formatMessage(uiText.importAndSend)}
            </Button>
          </>
        }
      >
        {types.length > 1 && !imported && (
          <div className="flex">
            <Select
              label={activeIntl().formatMessage(uiText.importAs)}
              value={chosen?.key ?? ""}
              disabled={!!pending?.busy}
              groups={[
                {
                  label: activeIntl().formatMessage(uiText.agentTypes),
                  options: types.map((item) => ({
                    value: item.key,
                    label: item.title,
                  })),
                },
              ]}
              onValueChange={setType}
            />
          </div>
        )}
        {pending?.notes?.map((note) => (
          <p key={note}>{note}</p>
        ))}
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

function describe(found: readonly PortableAgent[], adopts: boolean) {
  const names = found.map((agent) => agent.name).join(", ");
  return activeIntl().formatMessage(uiText.describe, {
    names,
    count: found.length,
    adopts: adopts ? "yes" : "no",
  });
}
