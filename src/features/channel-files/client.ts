import {
  UploadError,
  type AttachmentUpload,
  type UploadedAttachment,
} from "../relay/attachments";
import { joinPath, pathProblem } from "./paths";
import {
  INDEX_STATES,
  type ChannelFilesHost,
  type FileEntry,
  type FileSettings,
  type FileSettingsPatch,
  type FilesWrite,
  type IndexState,
} from "./types";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    forbidden: {
      id: "channelFiles.client.forbidden",
      defaultMessage:
        "You don’t have permission to do that in this channel’s files.",
    },
    notFound: {
      id: "channelFiles.client.notFound",
      defaultMessage:
        "That file or folder no longer exists, or you are no longer in this channel.",
    },
    pathExists: {
      id: "channelFiles.client.pathExists",
      defaultMessage: "A file or folder with that name already exists here.",
    },
    tooLarge: {
      id: "channelFiles.client.tooLarge",
      defaultMessage: "That file is larger than this community allows.",
    },
    invalidPath: {
      id: "channelFiles.client.invalidPath",
      defaultMessage:
        "That name isn’t allowed. Avoid slashes, control characters and very long names.",
    },
    invalidBlob: {
      id: "channelFiles.client.invalidBlob",
      defaultMessage:
        "The uploaded file could not be attached. Upload it again.",
    },
    sizeMismatch: {
      id: "channelFiles.client.sizeMismatch",
      defaultMessage:
        "The uploaded file changed while it was saved. Upload it again.",
    },
    tooManyEntries: {
      id: "channelFiles.client.tooManyEntries",
      defaultMessage:
        "That folder holds more than 10,000 items. Move or delete smaller parts of it.",
    },
    quotaExceeded: {
      id: "channelFiles.client.quotaExceeded",
      defaultMessage:
        "This channel has used all of its file storage. Delete files to make room.",
    },
    busy: {
      id: "channelFiles.client.busy",
      defaultMessage: "Too many requests. Try again in a moment.",
    },
    empty: {
      id: "channelFiles.client.empty",
      defaultMessage: "That file is empty, so there is nothing to upload.",
    },
    unavailable: {
      id: "channelFiles.client.unavailable",
      defaultMessage: "Files are unavailable right now. Try again.",
    },
    invalid: {
      id: "channelFiles.client.invalid",
      defaultMessage: "The server returned an unexpected answer. Try again.",
    },
  }),
);

export type ChannelFilesErrorKind =
  | "forbidden"
  | "not_found"
  | "path_exists"
  | "too_large"
  | "invalid_path"
  | "invalid_blob"
  | "size_mismatch"
  | "too_many_entries"
  | "quota_exceeded"
  | "busy"
  | "empty"
  | "unavailable"
  | "invalid";

const MESSAGES: Record<ChannelFilesErrorKind, MessageDescriptor> = {
  forbidden: uiText.forbidden,
  not_found: uiText.notFound,
  path_exists: uiText.pathExists,
  too_large: uiText.tooLarge,
  invalid_path: uiText.invalidPath,
  invalid_blob: uiText.invalidBlob,
  size_mismatch: uiText.sizeMismatch,
  too_many_entries: uiText.tooManyEntries,
  quota_exceeded: uiText.quotaExceeded,
  busy: uiText.busy,
  empty: uiText.empty,
  unavailable: uiText.unavailable,
  invalid: uiText.invalid,
};

/** A refused or failed file request, with text a person can act on. */
export class ChannelFilesError extends Error {
  constructor(
    readonly kind: ChannelFilesErrorKind,
    readonly status?: number,
  ) {
    super(activeIntl().formatMessage(MESSAGES[kind]));
    this.name = "ChannelFilesError";
  }
}

const BY_STATUS: Record<number, ChannelFilesErrorKind> = {
  403: "forbidden",
  404: "not_found",
  409: "path_exists",
  413: "too_large",
  422: "invalid",
  429: "busy",
  507: "quota_exceeded",
};
const BY_CODE: Record<string, ChannelFilesErrorKind> = {
  forbidden: "forbidden",
  not_found: "not_found",
  path_exists: "path_exists",
  too_large: "too_large",
  invalid_path: "invalid_path",
  invalid_blob: "invalid_blob",
  size_mismatch: "size_mismatch",
  too_many_entries: "too_many_entries",
  quota_exceeded: "quota_exceeded",
};

/** The relay's error envelope (`{"error": "<code>"}`) decides when it names a
 * known code; its status otherwise. A 400 carries free text in `error`, which
 * is not a code. A 404 with no envelope is a relay without this API (or a
 * proxy), not a missing file. */
async function failure(response: Response) {
  let code: unknown;
  let envelope = false;
  try {
    const body = (await response.json()) as { error?: unknown };
    envelope = !!body && typeof body === "object";
    code = body?.error;
  } catch {
    /* A proxy page or an empty body: the status decides. */
  }
  const kind =
    (typeof code === "string" ? BY_CODE[code] : undefined) ??
    (response.status !== 404 || envelope
      ? BY_STATUS[response.status]
      : undefined) ??
    "unavailable";
  return new ChannelFilesError(kind, response.status);
}

const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

export function parseEntry(value: unknown): FileEntry | undefined {
  const v = record(value);
  if (
    !v ||
    typeof v.path !== "string" ||
    !v.path.startsWith("/") ||
    typeof v.name !== "string" ||
    typeof v.folder !== "boolean"
  )
    return undefined;
  const state = INDEX_STATES.includes(v.index_state as IndexState)
    ? (v.index_state as IndexState)
    : "off";
  const number = (n: unknown) =>
    typeof n === "number" && Number.isFinite(n) ? n : 0;
  // RFC 3339 UTC strings ("2026-12-01T10:00:00Z"), kept as epoch milliseconds.
  const time = (t: unknown) => {
    const ms = typeof t === "string" ? Date.parse(t) : Number.NaN;
    return Number.isFinite(ms) ? ms : 0;
  };
  return Object.freeze({
    path: v.path,
    name: v.name,
    folder: v.folder,
    sha256: typeof v.sha256 === "string" ? v.sha256 : "",
    size: number(v.size),
    mime: typeof v.mime === "string" ? v.mime : "",
    uploadedBy: typeof v.uploaded_by === "string" ? v.uploaded_by : "",
    createdAt: time(v.created_at),
    updatedAt: time(v.updated_at),
    indexState: state,
    ...(typeof v.index_reason === "string"
      ? { indexReason: v.index_reason }
      : {}),
  });
}

function parseSettings(value: unknown): FileSettings {
  const v = record(value);
  if (
    !v ||
    (v.files_write !== "members" && v.files_write !== "admins") ||
    typeof v.knowledge !== "boolean"
  )
    throw new ChannelFilesError("invalid");
  return Object.freeze({
    filesWrite: v.files_write as FilesWrite,
    knowledge: v.knowledge,
  });
}

const PAGE = 500;
/** More than this many entries is not a folder tree a panel can show. */
const MAX_PAGES = 40;

/** The channel file API as the Files tab uses it. */
export type ChannelFiles = ReturnType<typeof createChannelFiles>;

export function createChannelFiles({
  host,
  upload,
  media,
}: {
  host: ChannelFilesHost;
  /** The existing media upload; the file entry then points at its blob. */
  upload: AttachmentUpload;
  /** The host's address for a relay media URL. */
  media(url: string): string | undefined;
}) {
  const base = (channelId: string) =>
    `/api/channels/${encodeURIComponent(channelId)}`;
  // RFC 3986 strict: `encodeURIComponent` leaves `!'()*`, which both hosts'
  // allow-lists refuse, so "report (1).pdf" could be neither downloaded nor
  // deleted. The relay decodes `%28` like `(`; the signed `u` tag is this
  // exact string.
  const strict = (value: string) =>
    encodeURIComponent(value).replace(
      /[!'()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
  const query = (path: string) => `?path=${strict(path)}`;

  async function send(
    method: "GET" | "PUT" | "POST" | "PATCH" | "DELETE",
    path: string,
    body: unknown,
    signal?: AbortSignal,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await host.call(
        { method, path, ...(body === undefined ? {} : { body }) },
        signal,
      );
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ChannelFilesError("unavailable");
    }
    if (!response.ok) throw await failure(response);
    try {
      return await response.json();
    } catch {
      throw new ChannelFilesError("invalid");
    }
  }

  function entry(value: unknown) {
    const parsed = parseEntry(value);
    if (!parsed) throw new ChannelFilesError("invalid");
    return parsed;
  }

  return {
    /** Every live entry of the channel, folders implied by paths included. */
    async list(channelId: string, signal?: AbortSignal) {
      const entries: FileEntry[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const body = record(
          await send(
            "GET",
            `${base(channelId)}/files?prefix=${strict("/")}&limit=${PAGE}${
              cursor ? `&cursor=${strict(cursor)}` : ""
            }`,
            undefined,
            signal,
          ),
        );
        if (!body || !Array.isArray(body.files))
          throw new ChannelFilesError("invalid");
        for (const item of body.files) entries.push(entry(item));
        cursor =
          typeof body.next_cursor === "string" && body.next_cursor
            ? body.next_cursor
            : undefined;
        if (!cursor) return entries;
      }
      return entries;
    },

    async settings(channelId: string, signal?: AbortSignal) {
      return parseSettings(
        await send(
          "GET",
          `${base(channelId)}/file-settings`,
          undefined,
          signal,
        ),
      );
    },

    async updateSettings(
      channelId: string,
      patch: FileSettingsPatch,
      signal?: AbortSignal,
    ) {
      return parseSettings(
        await send(
          "PATCH",
          `${base(channelId)}/file-settings`,
          {
            ...(patch.filesWrite === undefined
              ? {}
              : { files_write: patch.filesWrite }),
            ...(patch.knowledge === undefined
              ? {}
              : { knowledge: patch.knowledge }),
          },
          signal,
        ),
      );
    },

    /** Uploads the blob, then records it at `directory`/`file.name`. */
    async upload(
      channelId: string,
      file: File,
      directory: string,
      signal: AbortSignal,
      progress?: (sent: number, total: number) => void,
    ): Promise<FileEntry> {
      const path = joinPath(directory, file.name);
      if (!file.size) throw new ChannelFilesError("empty");
      if (pathProblem(path)) throw new ChannelFilesError("invalid_path");
      let blob: UploadedAttachment;
      try {
        blob = await upload(file, signal, progress);
      } catch (error) {
        if (error instanceof UploadError && error.code === "size")
          throw new ChannelFilesError("too_large");
        throw error;
      }
      return entry(
        await send(
          "PUT",
          `${base(channelId)}/files`,
          {
            path,
            sha256: blob.sha256,
            size: blob.size,
            mime: blob.type,
            name: file.name,
          },
          signal,
        ),
      );
    },

    async createFolder(channelId: string, path: string, signal?: AbortSignal) {
      if (pathProblem(path)) throw new ChannelFilesError("invalid_path");
      return entry(
        await send("POST", `${base(channelId)}/folders`, { path }, signal),
      );
    },

    /** Renames or moves a file or a folder with its children. */
    async move(
      channelId: string,
      from: string,
      to: string,
      signal?: AbortSignal,
    ) {
      if (pathProblem(to)) throw new ChannelFilesError("invalid_path");
      await send("POST", `${base(channelId)}/files/move`, { from, to }, signal);
    },

    async remove(channelId: string, path: string, signal?: AbortSignal) {
      await send(
        "DELETE",
        `${base(channelId)}/files${query(path)}`,
        undefined,
        signal,
      );
    },

    /** Where the host can fetch the file's bytes from. */
    async source(channelId: string, path: string, signal?: AbortSignal) {
      const body = record(
        await send(
          "GET",
          `${base(channelId)}/files/download${query(path)}`,
          undefined,
          signal,
        ),
      );
      const location = body?.location;
      if (typeof location !== "string") throw new ChannelFilesError("invalid");
      let url: URL;
      try {
        url = new URL(location, host.origin);
      } catch {
        throw new ChannelFilesError("invalid");
      }
      if (
        url.origin !== new URL(host.origin).origin ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !/^\/media\/[0-9a-f]{64}(?:\.[a-z0-9]{1,8})?$/.test(url.pathname)
      )
        throw new ChannelFilesError("invalid");
      const source = media(url.href);
      if (!source) throw new ChannelFilesError("unavailable");
      return source;
    },
  };
}
