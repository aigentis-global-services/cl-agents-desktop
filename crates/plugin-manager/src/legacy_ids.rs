//! TODO(rename-cleanup): remove once saved data no longer holds the plugin ids
//! from before the Colmenis rename. Keep in step with src/plugins/legacy-ids.ts.
//! Also compiled into colmenis-agent-controller (`#[path]`), so it depends on
//! nothing but `std`.
use std::borrow::Cow;

/// The bundled and host-owned plugins that were `buzz.<name>` before the
/// rename and are `colmenis.<name>` now. Frozen: new plugins never had an old
/// id, and third-party ids are never mapped.
pub const LEGACY_BUNDLED_NAMES: &[&str] = &[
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

/// The current id for a plugin id saved before the rename.
pub fn canonical_plugin_id(id: &str) -> Cow<'_, str> {
    match id.strip_prefix("buzz.") {
        Some(name) if LEGACY_BUNDLED_NAMES.contains(&name) => {
            Cow::Owned(format!("colmenis.{name}"))
        }
        _ => Cow::Borrowed(id),
    }
}

/// The current form of `pluginId` or `pluginId/rest`, such as an agent type
/// key, saved before the rename.
pub fn canonical_plugin_ref(reference: &str) -> Cow<'_, str> {
    let (id, rest) = match reference.split_once('/') {
        Some((id, _)) => (id, &reference[id.len()..]),
        None => (reference, ""),
    };
    match canonical_plugin_id(id) {
        Cow::Owned(id) => Cow::Owned(id + rest),
        Cow::Borrowed(_) => Cow::Borrowed(reference),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_only_bundled_ids_saved_before_the_rename() {
        assert_eq!(canonical_plugin_id("buzz.codex"), "colmenis.codex");
        assert_eq!(canonical_plugin_id("colmenis.codex"), "colmenis.codex");
        assert_eq!(canonical_plugin_id("buzz.other"), "buzz.other");
        assert_eq!(canonical_plugin_id("buzz.solo"), "buzz.solo");
        assert_eq!(canonical_plugin_ref("buzz.pi/pi"), "colmenis.pi/pi");
        assert_eq!(canonical_plugin_ref("buzz.other/pi"), "buzz.other/pi");
        assert_eq!(canonical_plugin_ref("p/t"), "p/t");
    }
}
