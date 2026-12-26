import type { EventData } from "../relay/events";
import { parseEntry } from "./client";
import { CHANNEL_FILE_KIND, type FileEntry } from "./types";

/** What one kind 30624 event says changed (relay contract "Live updates"). */
export type FileChange = Readonly<{
  channelId: string;
  path: string;
  /** A tombstone: the path was deleted or moved away. */
  deleted: boolean;
  /** The entry as the relay now holds it (the event content); undefined on a
   * tombstone or when the content is not a valid entry for this path. */
  entry?: FileEntry | undefined;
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
  const deleted = tag(event, "deleted") === "true";
  if (deleted) return { channelId, path, deleted };
  let entry: FileEntry | undefined;
  try {
    entry = parseEntry(JSON.parse(event.content));
  } catch {
    entry = undefined;
  }
  // The `d` tag is authoritative for the path; `folder` must agree too.
  if (
    entry &&
    (entry.path !== path || entry.folder !== (tag(event, "folder") === "true"))
  )
    entry = undefined;
  return { channelId, path, deleted, entry };
}
