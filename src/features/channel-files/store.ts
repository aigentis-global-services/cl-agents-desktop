import type { LiveListener } from "../relay/incoming";
import type { ChannelFiles } from "./client";
import { fileChange, type FileChange } from "./events";
import { within } from "./paths";
import type { FileEntry, FileSettings } from "./types";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    unavailable: {
      id: "channelFiles.store.unavailable",
      defaultMessage: "Files are unavailable right now.",
    },
  }),
);

export type Loadable<T> =
  | Readonly<{ status: "loading"; value?: T | undefined }>
  | Readonly<{ status: "ready"; value: T }>
  | Readonly<{ status: "error"; message: string; value?: T | undefined }>;

const LOADING = Object.freeze({ status: "loading" as const });
/** Quiet time after a change before the list is read again, and the longest a
 * steady stream of changes may postpone it. */
const SETTLE_MS = 400;
const LONGEST_MS = 2_000;
const SETTINGS_FRESH_MS = 60_000;
export type StoreTiming = Readonly<{ settleMs?: number; longestMs?: number }>;

/** What the store needs from a session; `RelaySession` satisfies it. */
export type FileSource = Readonly<{
  relayAuthor?: string | undefined;
  subscribeLive(
    listener: LiveListener,
    options?: { replay?: boolean },
  ): () => void;
  live: Readonly<{
    snapshot(): Readonly<{ status: string }>;
    subscribe(listener: () => void): () => void;
  }>;
}>;

type Entry<T> = {
  state: Loadable<T>;
  loadedAt?: number;
  /** A read has started and not yet settled. */
  reading?: boolean;
  listeners: Set<() => void>;
  controller?: AbortController | undefined;
};

const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : activeIntl().formatMessage(uiText.unavailable);

/** One keyed, observable, reloadable value. */
function resource<T>(
  load: (id: string, signal: AbortSignal) => Promise<T>,
  /** A value this fresh is kept when someone starts watching it again. */
  freshMs = 0,
  /** Brings a value read over HTTP up to date before it is published. */
  settle: (id: string, value: T) => T = (_, value) => value,
) {
  const entries = new Map<string, Entry<T>>();
  const entryOf = (id: string) => {
    let entry = entries.get(id);
    if (!entry) {
      entry = { state: LOADING, listeners: new Set() };
      entries.set(id, entry);
    }
    return entry;
  };
  const publish = (entry: Entry<T>, state: Loadable<T>) => {
    entry.state = state;
    for (const listener of [...entry.listeners]) listener();
  };
  function read(id: string) {
    const entry = entryOf(id);
    entry.controller?.abort();
    const controller = new AbortController();
    entry.controller = controller;
    entry.reading = true;
    load(id, controller.signal).then(
      (value) => {
        if (entry.controller === controller) {
          entry.reading = false;
          entry.loadedAt = Date.now();
          publish(entry, { status: "ready", value: settle(id, value) });
        }
      },
      (error) => {
        if (entry.controller !== controller || controller.signal.aborted)
          return;
        entry.reading = false;
        // A failed refresh keeps the last list on screen.
        publish(entry, {
          status: "error",
          message: messageOf(error),
          value: entry.state.value,
        });
      },
    );
  }
  return {
    snapshot: (id: string): Loadable<T> => entries.get(id)?.state ?? LOADING,
    reading: (id: string) => !!entries.get(id)?.reading,
    subscribe(id: string, listener: () => void) {
      const entry = entryOf(id);
      entry.listeners.add(listener);
      if (
        entry.listeners.size === 1 &&
        !(
          entry.state.status === "ready" &&
          Date.now() - (entry.loadedAt ?? 0) < freshMs
        )
      )
        read(id);
      return () => {
        entry.listeners.delete(listener);
        if (!entry.listeners.size) entry.controller?.abort();
      };
    },
    reload: read,
    set(id: string, value: T) {
      const entry = entryOf(id);
      entry.loadedAt = Date.now();
      publish(entry, { status: "ready", value });
    },
    update(id: string, change: (value: T) => T) {
      const entry = entries.get(id);
      if (entry?.state.value !== undefined)
        publish(entry, { status: "ready", value: change(entry.state.value) });
    },
  };
}

/** A channel's file list and settings for one session, kept current by the
 * relay's file events. A watched list is read again when the connection
 * returns, so a gap never leaves it stale. */
export function createChannelFileStore(
  files: Pick<ChannelFiles, "list" | "settings">,
  source: FileSource,
  { settleMs = SETTLE_MS, longestMs = LONGEST_MS }: StoreTiming = {},
) {
  // Live changes heard while a list read is in flight. The read may have
  // been answered before or after each of them, so they are replayed, in
  // order, onto its result; every change is idempotent.
  const journal = new Map<string, FileChange[]>();
  const list = resource<readonly FileEntry[]>(
    (id, signal) => {
      journal.set(id, []);
      return files.list(id, signal);
    },
    0,
    (id, value) => {
      const changes = journal.get(id) ?? [];
      journal.delete(id);
      return changes.reduce(apply, value);
    },
  );
  // Every channel header reads its settings for the Knowledge badge, so a
  // recent answer is kept while the viewer moves between channels.
  const settings = resource<FileSettings>(
    (id, signal) => files.settings(id, signal),
    SETTINGS_FRESH_MS,
  );

  const watched = new Map<string, number>();
  const timers = new Map<
    string,
    { settle: ReturnType<typeof setTimeout>; since: number }
  >();
  let stops: (() => void)[] = [];

  function later(id: string) {
    const now = Date.now();
    const pending = timers.get(id);
    if (pending) clearTimeout(pending.settle);
    const since = pending?.since ?? now;
    const wait = Math.max(0, Math.min(settleMs, since + longestMs - now));
    timers.set(id, {
      since,
      settle: setTimeout(() => {
        timers.delete(id);
        if (watched.has(id)) list.reload(id);
      }, wait),
    });
  }

  /** One live change applied to a list: a tombstone removes the path (and
   * anything below it), an entry replaces or adds its path, in path order. */
  function apply(
    entries: readonly FileEntry[],
    change: FileChange,
  ): readonly FileEntry[] {
    if (change.deleted)
      return entries.filter((entry) => !within(change.path, entry.path));
    const next = change.entry;
    if (!next) return entries;
    const rest = entries.filter((entry) => entry.path !== next.path);
    const at = rest.findIndex((entry) => entry.path > next.path);
    return at < 0
      ? [...rest, next]
      : [...rest.slice(0, at), next, ...rest.slice(at)];
  }

  function hear(batch: Parameters<LiveListener>[0]) {
    for (const event of batch.events) {
      const change = fileChange(event, source.relayAuthor);
      if (!change || !watched.has(change.channelId)) continue;
      const id = change.channelId;
      // Content that is not a valid entry: read the list again instead.
      if (!change.deleted && !change.entry) {
        later(id);
        continue;
      }
      if (list.reading(id)) journal.get(id)?.push(change);
      list.update(id, (entries) => apply(entries, change));
    }
  }

  function start() {
    let connected = source.live.snapshot().status === "connected";
    stops = [
      source.subscribeLive(hear, { replay: true }),
      source.live.subscribe(() => {
        const now = source.live.snapshot().status === "connected";
        if (now && !connected) for (const id of watched.keys()) list.reload(id);
        connected = now;
      }),
    ];
  }

  function stop() {
    for (const end of stops) end();
    stops = [];
    for (const { settle } of timers.values()) clearTimeout(settle);
    timers.clear();
  }

  return {
    settings: {
      snapshot: settings.snapshot,
      subscribe: settings.subscribe,
      reload: settings.reload,
      set: settings.set,
    },
    list: {
      snapshot: list.snapshot,
      reload: list.reload,
      subscribe(id: string, listener: () => void) {
        const end = list.subscribe(id, listener);
        if (!watched.size) start();
        watched.set(id, (watched.get(id) ?? 0) + 1);
        return () => {
          end();
          const left = (watched.get(id) ?? 1) - 1;
          if (left) watched.set(id, left);
          else watched.delete(id);
          if (!watched.size) stop();
        };
      },
    },
  };
}

export type ChannelFileStore = ReturnType<typeof createChannelFileStore>;
