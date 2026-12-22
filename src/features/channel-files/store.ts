import type { LiveListener } from "../relay/incoming";
import type { ChannelFiles } from "./client";
import { fileChange } from "./events";
import { within } from "./paths";
import type { FileEntry, FileSettings } from "./types";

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
  listeners: Set<() => void>;
  controller?: AbortController | undefined;
};

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "Files are unavailable right now.";

/** One keyed, observable, reloadable value. */
function resource<T>(
  load: (id: string, signal: AbortSignal) => Promise<T>,
  /** A value this fresh is kept when someone starts watching it again. */
  freshMs = 0,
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
    load(id, controller.signal).then(
      (value) => {
        if (entry.controller === controller) {
          entry.loadedAt = Date.now();
          publish(entry, { status: "ready", value });
        }
      },
      (error) => {
        if (entry.controller !== controller || controller.signal.aborted)
          return;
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
  const list = resource<readonly FileEntry[]>((id, signal) =>
    files.list(id, signal),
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

  function hear(batch: Parameters<LiveListener>[0]) {
    for (const event of batch.events) {
      const change = fileChange(event, source.relayAuthor);
      if (!change || !watched.has(change.channelId)) continue;
      const known = list
        .snapshot(change.channelId)
        .value?.find((entry) => entry.path === change.path);
      if (change.deleted) {
        list.update(change.channelId, (entries) =>
          entries.filter((entry) => !within(change.path, entry.path)),
        );
      } else if (
        known &&
        change.indexState &&
        (change.sha256 === undefined || change.sha256 === known.sha256)
      ) {
        // Indexing progress changes only a state, so it needs no read.
        const state = change.indexState;
        list.update(change.channelId, (entries) =>
          entries.map((entry) =>
            entry.path === change.path
              ? { ...entry, indexState: state }
              : entry,
          ),
        );
      } else later(change.channelId);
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
