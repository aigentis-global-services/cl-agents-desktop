import { createContext, useContext, useSyncExternalStore } from "react";
import type {
  ChannelLinksService,
  RegisteredChannelLinkSource,
} from "./service";

/** The app's channel link sources; absent in surfaces without plugins. */
export const ChannelLinksContext = createContext<
  Pick<ChannelLinksService, "snapshot" | "subscribe"> | undefined
>(undefined);

const none: readonly RegisteredChannelLinkSource[] = [];
const idle = () => () => {};

/** The source that serves channel links now, if any. */
export function useChannelLinkSource():
  | RegisteredChannelLinkSource
  | undefined {
  const service = useContext(ChannelLinksContext);
  const all = service?.snapshot ?? (() => none);
  const sources = useSyncExternalStore(service?.subscribe ?? idle, all, all);
  const source = sources[0];
  const served = () => (source?.available() ? source : undefined);
  return useSyncExternalStore(source?.subscribe ?? idle, served, served);
}
