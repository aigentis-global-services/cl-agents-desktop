import type { EventData } from "../relay/events";
import { INDEX_STATES, CHANNEL_FILE_KIND, type IndexState } from "./types";

/** What one kind 30624 event says changed (relay contract "Live updates"). */
export type FileChange = Readonly<{
  channelId: string;
  path: string;
  deleted: boolean;
  sha256?: string | undefined;
  indexState?: IndexState | undefined;
}>;

const tag = (event: EventData, name: string) =>
  event.tags.find((entry) => entry[0] === name)?.[1];

/** The change a relay-signed file event reports, or undefined for any other
 * event, one a person signed, or one whose `d` tag names another channel. */
export function fileChange(
  event: EventData,
  relayAuthor: string | undefined,
): FileChange | undefined {
  if (
    event.kind !== CHANNEL_FILE_KIND ||
    !relayAuthor ||
    event.pubkey !== relayAuthor
  )
    return undefined;
  const homes = event.tags.filter((entry) => entry[0] === "h");
  const channelId = homes.length === 1 ? homes[0]?.[1] : undefined;
  const address = tag(event, "d");
  if (!channelId || !address?.startsWith(`${channelId}:`)) return undefined;
  const path = address.slice(channelId.length + 1);
  if (!path.startsWith("/")) return undefined;
  const state = tag(event, "state");
  return {
    channelId,
    path,
    deleted: event.tags.some((entry) => entry[0] === "deleted"),
    sha256: tag(event, "x"),
    indexState: INDEX_STATES.includes(state as IndexState)
      ? (state as IndexState)
      : undefined,
  };
}
