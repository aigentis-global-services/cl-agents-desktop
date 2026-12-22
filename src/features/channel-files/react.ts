import { useCallback, useSyncExternalStore } from "react";
import type { RelaySession } from "../relay/session";
import {
  createChannelFileStore,
  type ChannelFileStore,
  type Loadable,
} from "./store";

const stores = new WeakMap<RelaySession, ChannelFileStore>();

/** The session's file store, or undefined when its host has no file API. */
export function channelFileStore(session: RelaySession) {
  const files = session.channelFiles;
  if (!files) return undefined;
  let store = stores.get(session);
  if (!store) {
    store = createChannelFileStore(files, session);
    stores.set(session, store);
  }
  return store;
}

const noop = () => {};
const none: Loadable<never> = { status: "loading" };

/** A channel's file list; watching it reads the list and follows live changes. */
export function useFileList(session: RelaySession, channelId: string) {
  const store = channelFileStore(session);
  const subscribe = useCallback(
    (listener: () => void) =>
      store ? store.list.subscribe(channelId, listener) : noop,
    [store, channelId],
  );
  const snapshot = () => (store ? store.list.snapshot(channelId) : none);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** A channel's file settings: who may write and whether knowledge is on. */
export function useFileSettings(
  session: RelaySession,
  channelId: string | undefined,
) {
  const store = channelFileStore(session);
  const subscribe = useCallback(
    (listener: () => void) =>
      store && channelId !== undefined
        ? store.settings.subscribe(channelId, listener)
        : noop,
    [store, channelId],
  );
  const snapshot = () =>
    store && channelId !== undefined
      ? store.settings.snapshot(channelId)
      : none;
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
