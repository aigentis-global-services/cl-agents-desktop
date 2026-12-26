import { expect, it, vi } from "vitest";
import type { RelayEvent } from "../relay/events";
import type { LiveListener } from "../relay/incoming";
import { createChannelFileStore, type FileSource } from "./store";
import { CHANNEL, ME, RELAY, fakeFiles, wireEntry } from "./testing";

function liveSource() {
  const listeners = new Set<LiveListener>();
  const source: FileSource = {
    relayAuthor: RELAY,
    subscribeLive(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    live: {
      snapshot: () => ({ status: "connected" }),
      subscribe: () => () => {},
    },
  };
  return {
    source,
    listeners,
    emit(tags: string[][], pubkey = RELAY, content = "") {
      const event = {
        id: "e".repeat(64),
        pubkey,
        created_at: 1_700_000_100,
        kind: 30624,
        content,
        tags: [["h", CHANNEL], ...tags],
      } as unknown as RelayEvent;
      for (const listener of listeners) listener({ events: [event] });
    },
  };
}

async function watching(
  entries = [wireEntry("/a.pdf", { index_state: "pending" })],
) {
  const fake = fakeFiles({ entries });
  const live = liveSource();
  const store = createChannelFileStore(fake.files, live.source, {
    settleMs: 20,
  });
  const changed = vi.fn();
  const stop = store.list.subscribe(CHANNEL, changed);
  await vi.waitFor(() =>
    expect(store.list.snapshot(CHANNEL).status).toBe("ready"),
  );
  return { ...fake, ...live, store, stop };
}

const entryEvent = (
  path: string,
  extra: Record<string, unknown> = {},
): [string[][], string, string] => [
  [
    ["d", `${CHANNEL}:${path}`],
    ["state", String(extra.index_state ?? "pending")],
  ],
  RELAY,
  JSON.stringify(wireEntry(path, extra)),
];

it("follows a file's indexing state without reading the list again", async () => {
  const { store, emit, calls } = await watching();
  expect(store.list.snapshot(CHANNEL).value?.[0]?.indexState).toBe("pending");
  const reads = calls.length;
  emit(...entryEvent("/a.pdf", { index_state: "indexed" }));
  expect(store.list.snapshot(CHANNEL).value?.[0]?.indexState).toBe("indexed");
  expect(calls).toHaveLength(reads);
});

it("adds new files from the event content without reading the list", async () => {
  const { store, emit, calls } = await watching();
  const reads = calls.length;
  emit(...entryEvent("/c.pdf"));
  emit(...entryEvent("/b.pdf"));
  expect(store.list.snapshot(CHANNEL).value?.map((e) => e.path)).toEqual([
    "/a.pdf",
    "/b.pdf",
    "/c.pdf",
  ]);
  expect(calls).toHaveLength(reads);
});

it("reads the list again, once, after a burst of events without entry content", async () => {
  const { store, emit, calls, state } = await watching();
  state.entries.push(wireEntry("/b.pdf"), wireEntry("/c.pdf"));
  const reads = calls.length;
  emit([["d", `${CHANNEL}:/b.pdf`]]);
  emit([["d", `${CHANNEL}:/c.pdf`]]);
  await vi.waitFor(() =>
    expect(store.list.snapshot(CHANNEL).value).toHaveLength(3),
  );
  // Both events share one read.
  expect(calls).toHaveLength(reads + 1);
});

it("keeps a change heard while a list read is in flight", async () => {
  const { store, emit, state } = await watching([
    wireEntry("/a.pdf"),
    wireEntry("/gone.pdf"),
  ]);
  // The read answers with the list as it was before the delete.
  store.list.reload(CHANNEL);
  emit([
    ["d", `${CHANNEL}:/gone.pdf`],
    ["deleted", "true"],
  ]);
  emit(...entryEvent("/new.pdf"));
  await vi.waitFor(() =>
    expect(store.list.snapshot(CHANNEL).value?.map((e) => e.path)).toEqual([
      "/a.pdf",
      "/new.pdf",
    ]),
  );
  expect(state.entries.map((e) => e.path)).toContain("/gone.pdf");
});

it("drops a deleted file and what was inside a deleted folder", async () => {
  const { store, emit } = await watching([
    wireEntry("/docs/a.pdf"),
    wireEntry("/docs/b.pdf"),
    wireEntry("/keep.pdf"),
  ]);
  emit([
    ["d", `${CHANNEL}:/docs`],
    ["deleted", "true"],
  ]);
  expect(store.list.snapshot(CHANNEL).value?.map((e) => e.path)).toEqual([
    "/keep.pdf",
  ]);
});

it("ignores a file event the relay did not sign", async () => {
  const { store, emit, calls } = await watching();
  const reads = calls.length;
  emit(
    [
      ["d", `${CHANNEL}:/a.pdf`],
      ["deleted", "true"],
    ],
    ME,
  );
  await new Promise((resolve) => setTimeout(resolve, 80));
  expect(store.list.snapshot(CHANNEL).value).toHaveLength(1);
  expect(calls).toHaveLength(reads);
});

it("stops listening when nothing watches the list", async () => {
  const { stop, listeners } = await watching();
  expect(listeners.size).toBe(1);
  stop();
  expect(listeners.size).toBe(0);
});
