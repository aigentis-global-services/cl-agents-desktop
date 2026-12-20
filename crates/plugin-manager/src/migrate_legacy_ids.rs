//! TODO(rename-cleanup): remove once every profile has been opened by a
//! build after the Colmenis rename.
use super::Registry;
use crate::legacy_ids::canonical_plugin_id;
use std::borrow::Cow;

/// Moves the choices a registry saved under bundled plugins' `buzz.` ids to
/// their new ids; a choice already saved under the new id wins. Installs saved
/// under an old id move too, so the bundled copy replaces them as usual.
/// Whether anything moved.
pub(super) fn migrate(registry: &mut Registry) -> bool {
    let mut changed = false;
    let old: Vec<String> = registry
        .bundled_overrides
        .keys()
        .filter(|id| matches!(canonical_plugin_id(id), Cow::Owned(_)))
        .cloned()
        .collect();
    for id in old {
        if let Some(enabled) = registry.bundled_overrides.remove(&id) {
            registry
                .bundled_overrides
                .entry(canonical_plugin_id(&id).into_owned())
                .or_insert(enabled);
            changed = true;
        }
    }
    let old: Vec<String> = registry
        .installed
        .keys()
        .filter(|id| matches!(canonical_plugin_id(id), Cow::Owned(_)))
        .cloned()
        .collect();
    for id in old {
        if let Some(mut installed) = registry.installed.remove(&id) {
            let current = canonical_plugin_id(&id).into_owned();
            installed.manifest.id.clone_from(&current);
            registry.installed.entry(current).or_insert(installed);
            changed = true;
        }
    }
    changed
}
