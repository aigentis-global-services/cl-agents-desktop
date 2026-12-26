import type { FileEntry } from "./types";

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
  if (!name.trim()) return "Enter a name.";
  if (name.includes("/") || name.includes("\\"))
    return "A name cannot contain slashes.";
  if (name === "." || name === "..") return "That name is not allowed.";
  if (hasControl(name)) return "A name cannot contain control characters.";
  if (bytes(name) > 255) return "That name is too long.";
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
    return "Enter a path that starts with a slash.";
  if (path !== path.normalize("NFC")) return "That path is not allowed.";
  if (bytes(path) > 512) return "That path is too long.";
  for (const segment of path.slice(1).split("/")) {
    const problem = nameProblem(segment);
    if (problem) return problem;
  }
  return undefined;
}

/** `/a/b` as breadcrumb steps: `[{name: "Files", path: "/"}, {a}, {b}]`. */
export function breadcrumbs(directory: string) {
  const steps = [{ name: "Files", path: ROOT }];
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
  if (size < 1024) return `${size} B`;
  const units = ["KiB", "MiB", "GiB"];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}
