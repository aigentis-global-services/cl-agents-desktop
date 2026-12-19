// Modified by aiGentis - Gentis Global Services, 2026.
//! The build-time prefix every Keychain item is named under (REQ-005). Shared
//! with `build.rs`, which refuses an invalid override so it never compiles.

/// The installed app's prefix.
pub const DEFAULT: &str = "com.colmenis.desktop";
/// The installed app's prefix before the Colmenis rename. Reads copy an item
/// found only under it.
// TODO(rename-cleanup): drop once every install has copied its items.
pub const DEFAULT_PREVIOUS: &str = "com.colmenis.buzz.desktop";
/// Names the human key store's files (sign-out records, locks, backups) and the
/// shared instance lock. Unchanged, so files older builds wrote are still found.
pub const DEFAULT_LEGACY: &str = "dev.local.buzz.foundation";

/// The names one build's Keychain items and files go under.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Resolved {
    /// Every current Keychain item.
    pub prefix: String,
    /// The same items before the Colmenis rename, which reads copy from.
    pub previous: String,
    /// The human key store's file names and the shared instance lock.
    pub legacy: String,
}

/// The names for `COLMENIS_KEYCHAIN_PREFIX`, if set. An override must name a
/// child of the release prefix. Its previous and legacy names are those the same
/// override had before the rename, so it never copies or locks the installed
/// app's items.
pub fn resolve(raw: Option<&str>) -> Result<Resolved, String> {
    let Some(raw) = raw else {
        return Ok(Resolved {
            prefix: DEFAULT.to_string(),
            previous: DEFAULT_PREVIOUS.to_string(),
            legacy: DEFAULT_LEGACY.to_string(),
        });
    };
    let valid = raw
        .strip_prefix(DEFAULT)
        .and_then(|rest| rest.strip_prefix('.'))
        .is_some_and(|rest| {
            rest.split('.').all(|label| {
                !label.is_empty()
                    && label
                        .bytes()
                        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
            })
        });
    if !valid {
        return Err(format!(
            "COLMENIS_KEYCHAIN_PREFIX must be {DEFAULT}.<label>[.<label>...] with lowercase \
             letters, digits and hyphens; got {raw:?}"
        ));
    }
    let previous = format!("{DEFAULT_PREVIOUS}{}", &raw[DEFAULT.len()..]);
    Ok(Resolved {
        prefix: raw.to_string(),
        legacy: format!("{previous}.legacy"),
        previous,
    })
}
