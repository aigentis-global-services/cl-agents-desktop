import type { FileEntry, FileSettings } from "./types";

export type FilePermissions = Readonly<{
  /** Upload, create folders, rename and move. */
  write: boolean;
  /** Turn knowledge on or off and set who may write. */
  manage: boolean;
  /** Whether the viewer may delete a path, given every entry at and below it
   * (one entry for a file; the folder and all its descendants for a folder). */
  remove(entries: readonly Pick<FileEntry, "uploadedBy">[]): boolean;
  /** Agents (`bot`) and non-members have no access to channel files at all. */
  read: boolean;
}>;

type Viewer = Readonly<{
  pubkey: string;
  role: "owner" | "admin" | "member" | "guest" | "bot" | undefined;
  /** An archived channel's files are read-only (the channel lifecycle). */
  archived: boolean;
}>;

/** What the viewer's role allows in a channel's files, as the relay decides it
 * (the relay's channel file rules). The UI only offers what the relay would accept;
 * the relay still answers 403 for the rest. Until the settings are known, only
 * reading is offered. */
export function filePermissions(
  viewer: Viewer,
  settings: FileSettings | undefined,
): FilePermissions {
  const admin = viewer.role === "owner" || viewer.role === "admin";
  const member = viewer.role === "member";
  const open = !viewer.archived && !!settings;
  const write =
    open && (admin || (member && settings.filesWrite === "members"));
  return {
    read: admin || member || viewer.role === "guest",
    write,
    manage: !viewer.archived && admin,
    // A member deletes a folder only when it uploaded every entry in it.
    remove: (entries) =>
      write &&
      (admin ||
        (member &&
          entries.length > 0 &&
          entries.every((entry) => entry.uploadedBy === viewer.pubkey))),
  };
}
