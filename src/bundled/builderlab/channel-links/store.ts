import type { SharedChannel } from "../../../features/channel-links/service";
import { communityHost } from "../../../features/messages/community-host";
import type { BuilderlabSession, Credential } from "../session";
import type { OrganizationsClient } from "../organizations/client";
import type { ChannelLinksClient, SharedLinkChannel } from "./client";

/** How often the account's linked channels are read again. */
const REFRESH_MS = 5 * 60_000;

const NOBODY: ReadonlyMap<string, string> = new Map();
const NONE: readonly SharedChannel[] = [];

const shown = (row: SharedLinkChannel): SharedChannel => ({
  linkId: row.linkId,
  communityUrl: `https://${row.communityHost}`,
  relayUrl: row.relayUrl,
  channelId: row.channelId,
  channelName: row.channelName,
  communityName: row.hostCommunityName,
  organizationName: row.hostOrganizationName,
});

const same = <T>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b);

type People = {
  communityUrl: string;
  channelId: string;
  byKey: ReadonlyMap<string, string>;
};

/**
 * Whether the signed-in account's Builderlab serves channel links, read from
 * `channel-links/mine` at sign-in, every five minutes and when the window
 * becomes visible. A server without the routes, a failure or a sign-out
 * leaves every channel link screen hidden. The same reads list the linked
 * channels of other communities, and the partner people of the linked
 * channels in view.
 */
export function createChannelLinksStore({
  client,
  session,
  organizations,
}: {
  client: Pick<ChannelLinksClient, "mine" | "participants">;
  session: BuilderlabSession;
  organizations: Pick<OrganizationsClient, "joined">;
}) {
  let disposed = false;
  let owner: Credential | undefined;
  let controller: AbortController | undefined;
  let served = false;
  let shared: readonly SharedChannel[] = NONE;
  /** Builderlab's community ids by host, for the participants read. */
  const ids = new Map<string, string>();
  const people = new Map<string, People>();
  const reading = new Set<string>();
  let lifetime = new AbortController();
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of [...listeners]) listener();
  };
  const publish = (next: boolean, rows: readonly SharedChannel[]) => {
    const changed = next !== served || !same(rows, shared);
    served = next;
    if (changed) {
      shared = rows;
      notify();
    }
  };

  const keyOf = (communityUrl: string, channelId: string) =>
    `${communityUrl} ${channelId}`;

  async function readPeople(communityUrl: string, channelId: string) {
    const key = keyOf(communityUrl, channelId);
    if (reading.has(key)) return;
    reading.add(key);
    const { signal } = lifetime;
    try {
      const host = communityHost(communityUrl);
      if (!host) return;
      if (!ids.has(host))
        for (const row of (await organizations.joined(signal))?.communities ??
          [])
          ids.set(row.host, row.id);
      const id = ids.get(host);
      if (!id) return;
      const rows = await client.participants(id, channelId, signal);
      if (signal.aborted) return;
      const byKey = new Map(
        rows.map((row) => [row.pubkey, row.organizationName] as const),
      );
      const previous = people.get(key)?.byKey;
      if (previous && same([...previous], [...byKey])) return;
      people.set(key, { communityUrl, channelId, byKey });
      notify();
    } catch {
      // Asked again when the channel is next shown.
    } finally {
      reading.delete(key);
    }
  }

  async function load() {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    try {
      const channels = await client.mine(request.signal);
      if (request.signal.aborted) return;
      for (const row of channels ?? [])
        ids.set(row.communityHost, row.hostCommunityId);
      publish(channels !== undefined, channels?.map(shown) ?? NONE);
    } catch {
      // What was known stays until the next read.
    }
  }

  function sync() {
    if (disposed) return;
    const next =
      session.snapshot().status === "signed-in"
        ? session.credential()
        : undefined;
    if (next === owner) return;
    owner = next;
    controller?.abort();
    lifetime.abort();
    lifetime = new AbortController();
    ids.clear();
    people.clear();
    reading.clear();
    publish(false, NONE);
    if (next) void load();
  }

  const refresh = () => {
    if (!owner || document.visibilityState === "hidden") return;
    void load();
    for (const entry of people.values())
      void readPeople(entry.communityUrl, entry.channelId);
  };
  const stop = session.subscribe(sync);
  const timer = setInterval(refresh, REFRESH_MS);
  document.addEventListener("visibilitychange", refresh);
  sync();

  return {
    available: () => served,
    shared: () => shared,
    participants: (communityUrl: string, channelId: string) =>
      people.get(keyOf(communityUrl, channelId))?.byKey ?? NOBODY,
    loadParticipants(communityUrl: string, channelId: string) {
      if (owner && served && !people.has(keyOf(communityUrl, channelId)))
        void readPeople(communityUrl, channelId);
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    dispose() {
      disposed = true;
      controller?.abort();
      lifetime.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      stop();
      listeners.clear();
    },
  };
}
export type ChannelLinksStore = ReturnType<typeof createChannelLinksStore>;
