// TODO(rename-cleanup): remove once saved data no longer holds the plugin ids
// from before the Colmenis rename. Keep in step with
// public/legacy-storage-init.js and crates/plugin-manager/src/legacy_ids.rs.

/** The bundled and host-owned plugins that were `buzz.<name>` before the
 * rename and are `colmenis.<name>` now. Frozen: new plugins never had an old
 * id. Third-party ids are never mapped. */
export const LEGACY_BUNDLED_NAMES: readonly string[] = Object.freeze([
  "agent-activity",
  "agents",
  "bestie",
  "changesets",
  "channels",
  "charts",
  "claude-code",
  "codex",
  "diffs",
  "docs",
  "drafts-and-sent",
  "drafts-sent",
  "emoji",
  "feedback",
  "finder",
  "focus",
  "github",
  "goose",
  "huddles",
  "identity-naming",
  "inbox",
  "link-lab",
  "links",
  "mentions",
  "mermaid",
  "mesh-compute",
  "moderation",
  "pairing",
  "performance-diagnostics",
  "pi",
  "plugin-development",
  "plugin-requests",
  "profiles",
  "relay-staff",
  "reminders",
  "repos",
  "terminal",
  "typesafe",
  "usage",
  "voice-notes",
  "watching",
  "workflows",
]);

const LEGACY_PREFIX = "buzz.";
const PREFIX = "colmenis.";
const names = new Set(LEGACY_BUNDLED_NAMES);
const escaped = [...LEGACY_BUNDLED_NAMES]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&"))
  .join("|");
/** A legacy bundled id that starts a saved text value: right after a quote,
 * and followed by its end, a type or view (`/`), or a key part (`:`); never
 * more of an id (`.v1`, `x`) or prose such as a Huddle marker. */
const LEGACY_ID = new RegExp(`(?<=^|")buzz\\.(${escaped})(?=$|["/:\\\\])`, "g");

/** The current id for a plugin id saved before the rename. */
export function canonicalPluginId(id: string): string {
  if (!id.startsWith(LEGACY_PREFIX)) return id;
  const name = id.slice(LEGACY_PREFIX.length);
  return names.has(name) ? `${PREFIX}${name}` : id;
}

/** The current form of `pluginId` or `pluginId/rest` (agent type keys, panel
 * and view ids, settings sections) saved before the rename. */
export function canonicalPluginRef(ref: string): string {
  const slash = ref.indexOf("/");
  if (slash < 0) return canonicalPluginId(ref);
  return canonicalPluginId(ref.slice(0, slash)) + ref.slice(slash);
}

/** Replaces each whole legacy bundled id in saved text. */
export function rewriteLegacyPluginIds(text: string): string {
  return text.includes(LEGACY_PREFIX)
    ? text.replace(LEGACY_ID, (_, name: string) => `${PREFIX}${name}`)
    : text;
}

/** Storage keys kept verbatim on their saved names. */
const KEPT_STORAGE_PREFIXES = ["buzz-view.v1:"];

/** The key a value saved before the rename moves to, or `undefined` when the
 * key keeps its name. Only the fixed head before the first `:` is renamed;
 * what follows is data. Same mapping as public/legacy-storage-init.js. */
export function renamedStorageKey(key: string): string | undefined {
  if (!/^buzz/i.test(key)) return undefined;
  if (KEPT_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix)))
    return undefined;
  const split = key.indexOf(":");
  const head = split < 0 ? key : key.slice(0, split);
  const renamed =
    head.replace(/buzz|Buzz|BUZZ/g, (word) =>
      word === "BUZZ" ? "COLMENIS" : word === "Buzz" ? "Colmenis" : "colmenis",
    ) + (split < 0 ? "" : key.slice(split));
  return renamed === key ? undefined : renamed;
}
