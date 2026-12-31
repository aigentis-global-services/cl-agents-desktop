import type { BuilderlabSession, Credential } from "../session";
import type { ChannelLinksClient } from "./client";

/** How often the account's linked channels are read again. */
const REFRESH_MS = 5 * 60_000;

/**
 * Whether the signed-in account's Builderlab serves channel links, read from
 * `channel-links/mine` at sign-in, every five minutes and when the window
 * becomes visible. A server without the routes, a failure or a sign-out
 * leaves every channel link screen hidden.
 */
export function createChannelLinksStore({
  client,
  session,
}: {
  client: Pick<ChannelLinksClient, "mine">;
  session: BuilderlabSession;
}) {
  let disposed = false;
  let owner: Credential | undefined;
  let controller: AbortController | undefined;
  let served = false;
  const listeners = new Set<() => void>();
  const publish = (next: boolean) => {
    if (next === served) return;
    served = next;
    for (const listener of [...listeners]) listener();
  };

  async function load() {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    try {
      const channels = await client.mine(request.signal);
      if (!request.signal.aborted) publish(channels !== undefined);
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
    publish(false);
    if (next) void load();
  }

  const refresh = () => {
    if (owner && document.visibilityState !== "hidden") void load();
  };
  const stop = session.subscribe(sync);
  const timer = setInterval(refresh, REFRESH_MS);
  document.addEventListener("visibilitychange", refresh);
  sync();

  return {
    available: () => served,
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
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      stop();
      listeners.clear();
    },
  };
}
export type ChannelLinksStore = ReturnType<typeof createChannelLinksStore>;
