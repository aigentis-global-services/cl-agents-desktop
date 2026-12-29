import { useCallback, useEffect, useRef, useState } from "react";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import type { WorkStop } from "./work-stop";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    stopped: {
      id: "agents.workStops.stopped",
      defaultMessage: "Stopped {name}",
    },
    nothing: {
      id: "agents.workStops.nothing",
      defaultMessage: "{name} had nothing running to stop",
    },
    stopping: {
      id: "agents.workStops.stopping",
      defaultMessage: "Stopping {name}",
    },
    notStopped: {
      id: "agents.workStops.notStopped",
      defaultMessage: "{name} hasn’t stopped yet. Try again.",
    },
    failed: {
      id: "agents.workStops.failed",
      defaultMessage: "Couldn’t stop {name}. {reason}",
    },
  }),
);

const HOSTED_STOP_MS = 30_000;

/** Hosted stops remain pending until evidence ends or the retry window expires. */
export function useWorkStops(controls: readonly WorkStop[]) {
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const attempts = useRef(new Map<string, symbol>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const notify = useToastNotification();
  const forget = useCallback((key: string) => {
    attempts.current.delete(key);
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    setPending((prior) => {
      if (!prior.has(key)) return prior;
      const next = new Set(prior);
      next.delete(key);
      return next;
    });
  }, []);
  const live = JSON.stringify(controls.map((control) => control.key).sort());
  useEffect(() => {
    const keys = new Set<string>(JSON.parse(live));
    for (const key of attempts.current.keys()) if (!keys.has(key)) forget(key);
  }, [live, forget]);
  useEffect(() => {
    const active = attempts.current;
    const timeouts = timers.current;
    return () => {
      active.clear();
      for (const timer of timeouts.values()) clearTimeout(timer);
      timeouts.clear();
    };
  }, []);
  const stop = async (control: WorkStop, name: string) => {
    const { key } = control;
    if (attempts.current.has(key)) return;
    const attempt = Symbol(key);
    attempts.current.set(key, attempt);
    setPending((prior) => new Set(prior).add(key));
    try {
      const running = await control.interrupt();
      const current = attempts.current.get(key);
      if (current && current !== attempt) return;
      // Local completion can retire the preview before its promise resolves.
      // Still confirm the successful stop; hosted work needs live evidence.
      if (!current && !control.lifecycle) return;
      if (control.lifecycle || running === false) {
        if (current) forget(key);
        notify(
          control.lifecycle
            ? t(txt.stopped, { name })
            : t(txt.nothing, { name }),
          control.lifecycle ? "success" : "info",
        );
      } else {
        notify(t(txt.stopping, { name }), "success");
        timers.current.set(
          key,
          setTimeout(() => {
            if (attempts.current.get(key) !== attempt) return;
            forget(key);
            notify(t(txt.notStopped, { name }), "error");
          }, HOSTED_STOP_MS),
        );
      }
    } catch (error) {
      const current = attempts.current.get(key);
      if (current && current !== attempt) return;
      if (current) forget(key);
      notify(
        t(txt.failed, {
          name,
          reason: error instanceof Error ? error.message : String(error),
        }),
        "error",
      );
    }
  };
  return { pending, stop };
}
