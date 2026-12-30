import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Accordion } from "../../shared/design-system/ui/Accordion";
import { Button } from "../../shared/design-system/ui/Button";
import { formatList } from "../../i18n/format";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import { messagePreview } from "../notifications/content";
import type { RelayEvent } from "../relay/events";
import { threadReference } from "../relay/thread-reference";
import styles from "./InterruptedNotice.module.css";
import { useAgentsSnapshot } from "./react";
import type { Agent, Agents } from "./service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    titleOne: {
      id: "agents.interrupted.titleOne",
      defaultMessage: "Resume interrupted agent?",
    },
    titleMany: {
      id: "agents.interrupted.titleMany",
      defaultMessage: "Resume interrupted agents?",
    },
    description: {
      id: "agents.interrupted.description",
      defaultMessage:
        "{names} {count, plural, one {was} other {were}} working when Colmenis closed or reloaded.",
    },
    resume: { id: "agents.interrupted.resume", defaultMessage: "Resume" },
    dontResume: {
      id: "agents.interrupted.dontResume",
      defaultMessage: "Don’t resume",
    },
    mentions: {
      id: "agents.interrupted.mentions",
      defaultMessage: "{count, plural, one {# mention} other {# mentions}}",
    },
    conversations: {
      id: "agents.interrupted.conversations",
      defaultMessage: "Interrupted conversations",
    },
    unknownChannel: {
      id: "agents.interrupted.unknownChannel",
      defaultMessage: "Unknown channel",
    },
    checking: {
      id: "agents.interrupted.checking",
      defaultMessage: "Checking…",
    },
    loadFailed: {
      id: "agents.interrupted.loadFailed",
      defaultMessage: "Couldn’t load details",
    },
    unavailable: {
      id: "agents.interrupted.unavailable",
      defaultMessage: "Details unavailable",
    },
    where: {
      id: "agents.interrupted.where",
      defaultMessage:
        "{reply, select, true {Thread} other {In channel}} · “{preview}”",
    },
    withCount: {
      id: "agents.interrupted.withCount",
      defaultMessage:
        "{detail} · {count, plural, one {# mention} other {# mentions}}",
    },
  }),
);

/** Asks the owner whether agents that were working when the app last closed
 * or reloaded carry on; nothing resumes until they choose. */
export function InterruptedNotice({ agents }: { agents: Agents }) {
  const interrupted = useAgentsSnapshot(agents)?.interrupted ?? [];
  if (!interrupted.length) return null;
  const names = formatList(interrupted.map((agent) => agent.name));
  return (
    <ToastNotice
      title={interrupted.length === 1 ? t(txt.titleOne) : t(txt.titleMany)}
      description={t(txt.description, { names, count: interrupted.length })}
      details={<InterruptedDetails agents={agents} interrupted={interrupted} />}
      tone="info"
    >
      <Button
        type="button"
        size="sm"
        variant="prominent"
        onClick={agents.resumeInterrupted}
      >
        {t(txt.resume)}
      </Button>
      <Button type="button" size="sm" onClick={agents.dismissInterrupted}>
        {t(txt.dontResume)}
      </Button>
    </ToastNotice>
  );
}

/** Where the agents were working, read from the relay only once opened.
 * Resume reads the mentions again, so this is a preview, not a promise. */
function InterruptedDetails({
  agents,
  interrupted,
}: {
  agents: Agents;
  interrupted: readonly Agent[];
}) {
  const [open, setOpen] = useState(false);
  // Each agent's read once settled: its events, or "failed", read again on the
  // next open. Keyed by agent, so snapshot rebuilds neither cancel nor repeat it.
  const [read, setRead] = useState<
    Readonly<Record<string, readonly RelayEvent[] | "failed">>
  >({});
  const reading = useRef(new Map<string, AbortController>());
  useEffect(() => {
    const current = reading.current;
    return () => {
      for (const controller of current.values()) controller.abort();
      current.clear();
    };
  }, []);
  const start = useEffectEvent(() => {
    for (const agent of interrupted) {
      const settled = read[agent.key];
      if ((settled && settled !== "failed") || reading.current.has(agent.key))
        continue;
      if (settled === "failed") setRead(({ [agent.key]: _, ...rest }) => rest);
      const controller = new AbortController();
      reading.current.set(agent.key, controller);
      const settle = (result: readonly RelayEvent[] | "failed") => {
        if (reading.current.get(agent.key) !== controller) return;
        reading.current.delete(agent.key);
        setRead((prior) => ({ ...prior, [agent.key]: result }));
      };
      agents
        .readInterrupted(agent, controller.signal)
        .then(settle, () => settle("failed"));
    }
  });
  const keys = interrupted.map((agent) => agent.key).join(" ");
  useEffect(() => {
    if (open && keys) start();
  }, [open, keys]);
  const groups = interrupted.map((agent) => ({
    agent,
    turns: agents.interruptedTurns(agent),
  }));
  const count = groups.reduce((sum, { turns }) => sum + turns.length, 0);
  return (
    <Accordion
      variant="activity"
      value={open ? ["details"] : []}
      onValueChange={(value) => setOpen(value.includes("details"))}
      items={[
        {
          value: "details",
          title: t(txt.mentions, { count }),
          content: (
            <section
              aria-label={t(txt.conversations)}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Scroll owner supports keyboard access to the overflowing list.
              tabIndex={0}
              className={`grid max-h-48 gap-3 overflow-y-auto ${styles.conversations}`}
            >
              {groups.map(({ agent, turns }) => (
                <div key={agent.key} className="grid gap-2">
                  {interrupted.length > 1 && (
                    <h4 className="m-0 text-label-sm text-subtle">
                      {agent.name}
                    </h4>
                  )}
                  <ul className="m-0 grid list-none gap-2 p-0">
                    {conversations(turns, read[agent.key]).map((row) => (
                      <li key={row.key} className="min-w-0">
                        <div className="truncate text-label-sm">
                          {row.channel}
                        </div>
                        <div className="truncate text-body-sm text-subtle">
                          {row.place}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ),
        },
      ]}
    />
  );
}

/** One row per conversation once its mentions are read; until then, or when
 * a mention was not found, one per mention. */
function conversations(
  turns: ReturnType<Agents["interruptedTurns"]>,
  events: readonly RelayEvent[] | "failed" | undefined,
) {
  const rows = new Map<
    string,
    { key: string; channel: string; detail: string; count: number }
  >();
  for (const turn of turns) {
    const channel = turn.channel?.name ?? t(txt.unknownChannel);
    const event =
      events === "failed"
        ? undefined
        : events?.find((item) => item.id === turn.id);
    if (!event) {
      const detail =
        events === undefined
          ? t(txt.checking)
          : events === "failed"
            ? t(txt.loadFailed)
            : t(txt.unavailable);
      rows.set(turn.id, { key: turn.id, channel, detail, count: 1 });
      continue;
    }
    const reply = threadReference(event);
    const key = `${turn.channelId}:${reply?.rootId ?? event.id}`;
    const row = rows.get(key);
    if (row) row.count++;
    else
      rows.set(key, {
        key,
        channel,
        detail: t(txt.where, {
          reply: String(!!reply),
          preview: messagePreview(event.content),
        }),
        count: 1,
      });
  }
  return [...rows.values()].map(({ key, channel, detail, count }) => ({
    key,
    channel,
    place: count > 1 ? t(txt.withCount, { detail, count }) : detail,
  }));
}
