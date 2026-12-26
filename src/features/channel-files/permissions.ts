import type { FileEntry, FileSettings } from "./types";

export type FilePermissions = Readonly<{
  /** Upload, create folders, rename and move. */
  write: boolean;
  /** Turn knowledge on or off and set who may write. */
  manage: boolean;
  remove(entry: Pick<FileEntry, "uploadedBy">): boolean;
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
    write,
    manage: !viewer.archived && admin,
    remove: (entry) =>
      write && (admin || (member && entry.uploadedBy === viewer.pubkey)),
  };
}
