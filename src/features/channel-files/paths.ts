import type { FileEntry } from "./types";
import { formatNumber } from "../../i18n/format";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    enterName: {
      id: "channelFiles.paths.enterName",
      defaultMessage: "Enter a name.",
    },
    slashes: {
      id: "channelFiles.paths.slashes",
      defaultMessage: "A name cannot contain slashes.",
    },
    notAllowed: {
      id: "channelFiles.paths.notAllowed",
      defaultMessage: "That name is not allowed.",
    },
    control: {
      id: "channelFiles.paths.control",
      defaultMessage: "A name cannot contain control characters.",
    },
    nameLong: {
      id: "channelFiles.paths.nameLong",
      defaultMessage: "That name is too long.",
    },
    startSlash: {
      id: "channelFiles.paths.startSlash",
      defaultMessage: "Enter a path that starts with a slash.",
    },
    pathNotAllowed: {
      id: "channelFiles.paths.pathNotAllowed",
      defaultMessage: "That path is not allowed.",
    },
    pathLong: {
      id: "channelFiles.paths.pathLong",
      defaultMessage: "That path is too long.",
    },
    files: { id: "channelFiles.paths.files", defaultMessage: "Files" },
  }),
);

const encoder = new TextEncoder();
const bytes = (value: string) => encoder.encode(value).length;
const hasControl = (value: string) =>
  Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return code < 32 || code === 127;
  });

export const ROOT = "/";

/** Why `name` cannot be one path segment, or undefined when it can. */
export function nameProblem(name: string): string | undefined {
  if (!name.trim()) return activeIntl().formatMessage(uiText.enterName);
  if (name.includes("/") || name.includes("\\"))
    return activeIntl().formatMessage(uiText.slashes);
  if (name === "." || name === "..")
    return activeIntl().formatMessage(uiText.notAllowed);
  if (hasControl(name)) return activeIntl().formatMessage(uiText.control);
  if (bytes(name) > 255) return activeIntl().formatMessage(uiText.nameLong);
  return undefined;
}

export const joinPath = (directory: string, name: string) =>
  `${directory === ROOT ? "" : directory}/${name}`.normalize("NFC");

export const parentOf = (path: string) => {
  const cut = path.lastIndexOf("/");
  return cut <= 0 ? ROOT : path.slice(0, cut);
};

export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Whether `path` is `folder` or inside it. */
export const within = (folder: string, path: string) =>
  path === folder || path.startsWith(`${folder}/`);

/** Why a whole absolute path is refused, or undefined when it is valid. */
export function pathProblem(path: string): string | undefined {
  if (!path.startsWith("/") || path === ROOT)
    return activeIntl().formatMessage(uiText.startSlash);
  if (path !== path.normalize("NFC"))
    return activeIntl().formatMessage(uiText.pathNotAllowed);
  if (bytes(path) > 512) return activeIntl().formatMessage(uiText.pathLong);
  for (const segment of path.slice(1).split("/")) {
    const problem = nameProblem(segment);
    if (problem) return problem;
  }
  return undefined;
}

/** `/a/b` as breadcrumb steps: `[{name: "Files", path: "/"}, {a}, {b}]`. */
export function breadcrumbs(directory: string) {
  const steps = [
    { name: activeIntl().formatMessage(uiText.files), path: ROOT },
  ];
  let path = "";
  for (const segment of directory.split("/").filter(Boolean)) {
    path += `/${segment}`;
    steps.push({ name: segment, path });
  }
  return steps;
}

export type FolderRow = Readonly<{ path: string; name: string }>;

/** The folders and files directly inside `directory`. Folders are implicit in
 * paths, so one exists for every entry below it, whether or not the relay
 * lists the folder itself. */
export function listDirectory(
  entries: readonly FileEntry[],
  directory: string,
) {
  const prefix = directory === ROOT ? "/" : `${directory}/`;
  const folders = new Map<string, FolderRow>();
  const files: FileEntry[] = [];
  for (const entry of entries) {
    if (!entry.path.startsWith(prefix) || entry.path === directory) continue;
    const rest = entry.path.slice(prefix.length);
    const cut = rest.indexOf("/");
    if (cut === -1 && !entry.folder) {
      files.push(entry);
      continue;
    }
    const name = cut === -1 ? rest : rest.slice(0, cut);
    if (name) folders.set(name, { path: `${prefix}${name}`, name });
  }
  const order = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, undefined, { numeric: true });
  return {
    folders: [...folders.values()].sort(order),
    files: files.sort(order),
  };
}

export function formatSize(size: number) {
  if (size < 1024) return `${formatNumber(size, { useGrouping: false })} B`;
  const units = ["KiB", "MiB", "GiB"];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = value >= 10 ? 0 : 1;
  return `${formatNumber(value, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  })} ${units[unit]}`;
}
