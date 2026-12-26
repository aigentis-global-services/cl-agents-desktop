/** Client side of the channel file API (relay contract "channel files"). */

export { CHANNEL_FILE_KIND } from "../relay/channel-kinds";

export type IndexState =
  | "off"
  | "pending"
  | "indexing"
  | "indexed"
  | "failed"
  | "too_large"
  | "unsupported";

export const INDEX_STATES: readonly IndexState[] = [
  "off",
  "pending",
  "indexing",
  "indexed",
  "failed",
  "too_large",
  "unsupported",
];

export type FileEntry = Readonly<{
  path: string;
  name: string;
  folder: boolean;
  sha256: string;
  size: number;
  mime: string;
  uploadedBy: string;
  /** Epoch milliseconds parsed from the relay's RFC 3339 strings; 0 if absent. */
  createdAt: number;
  updatedAt: number;
  indexState: IndexState;
  indexReason?: string | undefined;
}>;

export type FilesWrite = "members" | "admins";

export type FileSettings = Readonly<{
  filesWrite: FilesWrite;
  knowledge: boolean;
}>;

export type FileSettingsPatch = Partial<FileSettings>;

/** One signed, community-bound relay HTTP call. `path` includes any query. */
export type ChannelFilesCall = Readonly<{
  method: "GET" | "PUT" | "POST" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
}>;

/** What a host (desktop or browser) provides: it signs and sends the call with
 * the viewer's credentials, which never reach this code. A redirect is reported
 * as `200 {"location": url}`, because a browser cannot read one. */
export type ChannelFilesHost = Readonly<{
  origin: string;
  call(call: ChannelFilesCall, signal?: AbortSignal): Promise<Response>;
}>;
