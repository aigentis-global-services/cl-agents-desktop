// Settings saved before the Colmenis rename live under keys that started with
// "buzz". Before anything reads them, copy each to its new key once, with the
// bundled plugin ids inside it renamed. The old keys stay, so an older build
// still finds its own. Runs before appearance-init.js.
// TODO(rename-cleanup): remove once every install has started this version.
// Keep BUNDLED in step with src/plugins/legacy-ids.ts.
(() => {
  const MARKER = "colmenis.storage-renamed.v1";
  // Kept verbatim on their saved names.
  const KEPT = ["buzz-view.v1:"];
  const BUNDLED = [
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
  ];
  const LEGACY_ID = new RegExp(
    `(?<=^|")buzz\\.(${BUNDLED.slice()
      .sort((a, b) => b.length - a.length)
      .map((name) => name.replace(/[-.]/g, "\\$&"))
      .join("|")})(?=$|["/:\\\\])`,
    "g",
  );
  const rename = (text) =>
    text.replace(/buzz|Buzz|BUZZ/g, (word) =>
      word === "BUZZ" ? "COLMENIS" : word === "Buzz" ? "Colmenis" : "colmenis",
    );
  try {
    const storage = localStorage;
    if (storage.getItem(MARKER) !== null) return;
    const keys = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (
        key &&
        /^buzz/i.test(key) &&
        !KEPT.some((kept) => key.startsWith(kept))
      )
        keys.push(key);
    }
    for (const key of keys) {
      // Only the key's fixed head is renamed; what follows its first ":" is data.
      const split = key.indexOf(":");
      const head = split < 0 ? key : key.slice(0, split);
      const renamed = rename(head) + (split < 0 ? "" : key.slice(split));
      const value = storage.getItem(key);
      if (
        renamed === key ||
        value === null ||
        storage.getItem(renamed) !== null
      )
        continue;
      storage.setItem(
        renamed,
        value.replace(LEGACY_ID, (_, name) => `colmenis.${name}`),
      );
    }
    storage.setItem(MARKER, "1");
  } catch {
    // Without storage, or when it is full, start with what is there; a later
    // start tries again.
  }
})();
