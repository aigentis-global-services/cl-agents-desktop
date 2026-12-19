//! Environment names from before the Colmenis rename. A `BUZZ_X` value still
//! configures `COLMENIS_X` when that is unset, with one deprecation warning,
//! and programs the app starts also get the old names of the `COLMENIS_X`
//! values it sets, for helpers that still read them.
//!
//! TODO(rename-cleanup): drop this crate once no environment, build or helper
//! uses the old names.
use std::ffi::{OsStr, OsString};

/// The prefix of an environment name before the rename.
pub const LEGACY_PREFIX: &str = "BUZZ_";
/// The prefix of an environment name since the rename.
pub const PREFIX: &str = "COLMENIS_";

/// `COLMENIS_X` for `BUZZ_X`; nothing for any other name.
pub fn current_name(name: &str) -> Option<String> {
    let rest = name.strip_prefix(LEGACY_PREFIX)?;
    (!rest.is_empty()).then(|| format!("{PREFIX}{rest}"))
}

/// `BUZZ_X` for `COLMENIS_X`; nothing for any other name.
pub fn legacy_name(name: &str) -> Option<String> {
    let rest = name.strip_prefix(PREFIX)?;
    (!rest.is_empty()).then(|| format!("{LEGACY_PREFIX}{rest}"))
}

/// One old-named value to adopt: its old name, its new name and the value.
#[derive(Debug, PartialEq, Eq)]
pub struct Adoption {
    pub legacy: String,
    pub current: String,
    pub value: OsString,
}

/// The old-named values in `vars` whose new name `vars` does not set, sorted
/// by name.
pub fn adoptions(vars: impl IntoIterator<Item = (OsString, OsString)>) -> Vec<Adoption> {
    let vars: Vec<(OsString, OsString)> = vars.into_iter().collect();
    let set = |name: &str| vars.iter().any(|(other, _)| other == name);
    let mut adoptions: Vec<Adoption> = vars
        .iter()
        .filter_map(|(name, value)| {
            let legacy = name.to_str()?;
            let current = current_name(legacy)?;
            (!set(&current)).then(|| Adoption {
                legacy: legacy.to_owned(),
                current,
                value: value.clone(),
            })
        })
        .collect();
    adoptions.sort_by(|a, b| a.legacy.cmp(&b.legacy));
    adoptions
}

fn warning(adoptions: &[Adoption]) -> Option<String> {
    let names =
        |pick: fn(&Adoption) -> &str| adoptions.iter().map(pick).collect::<Vec<_>>().join(", ");
    (!adoptions.is_empty()).then(|| {
        format!(
            "Deprecated environment variables {}; rename them to {}.",
            names(|a| &a.legacy),
            names(|a| &a.current)
        )
    })
}

/// Adopts this process's old-named values and warns once on standard error.
/// Call first in `main`, before any thread starts: it sets variables.
pub fn adopt() -> Vec<Adoption> {
    let adoptions = adopt_quietly();
    if let Some(warning) = warning(&adoptions) {
        eprintln!("{warning}");
    }
    adoptions
}

/// For a build script: adopts the old-named values, gives each to the crate
/// being built (`env!`/`option_env!`), warns once, and reruns the script when
/// the old name of any of `names` changes.
pub fn adopt_for_build(names: &[&str]) {
    for name in names {
        if let Some(legacy) = legacy_name(name) {
            println!("cargo:rerun-if-env-changed={legacy}");
        }
    }
    let adoptions = adopt_quietly();
    for adoption in &adoptions {
        if let Some(value) = adoption.value.to_str() {
            println!("cargo:rustc-env={}={value}", adoption.current);
        }
    }
    if let Some(warning) = warning(&adoptions) {
        println!("cargo:warning={warning}");
    }
}

fn adopt_quietly() -> Vec<Adoption> {
    let adoptions = adoptions(std::env::vars_os());
    for adoption in &adoptions {
        std::env::set_var(&adoption.current, &adoption.value);
    }
    adoptions
}

/// The old-named copies of the `COLMENIS_X` values among `envs`, a command's
/// explicit environment, that `envs` does not already set under the old
/// name, for a started program that still reads the old names.
pub fn legacy_copies<'a>(
    envs: impl IntoIterator<Item = (&'a OsStr, Option<&'a OsStr>)>,
) -> Vec<(OsString, OsString)> {
    let envs: Vec<(&OsStr, Option<&OsStr>)> = envs.into_iter().collect();
    envs.iter()
        .filter_map(|(name, value)| {
            let legacy = legacy_name(name.to_str()?)?;
            let explicit = envs.iter().any(|(other, _)| *other == legacy.as_str());
            Some((legacy, (*value)?, explicit))
        })
        .filter(|(_, _, explicit)| !explicit)
        .map(|(legacy, value, _)| (OsString::from(legacy), value.to_owned()))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vars(pairs: &[(&str, &str)]) -> Vec<(OsString, OsString)> {
        pairs
            .iter()
            .map(|(n, v)| ((*n).into(), (*v).into()))
            .collect()
    }

    #[test]
    fn names_map_both_ways_and_only_for_the_prefixes() {
        assert_eq!(
            current_name("BUZZ_RELAY_URL").as_deref(),
            Some("COLMENIS_RELAY_URL")
        );
        assert_eq!(
            legacy_name("COLMENIS_RELAY_URL").as_deref(),
            Some("BUZZ_RELAY_URL")
        );
        assert_eq!(current_name("BUZZ_"), None);
        assert_eq!(current_name("HOME"), None);
        assert_eq!(legacy_name("VITE_COLMENIS_X"), None);
    }

    #[test]
    fn adopts_an_old_value_only_where_the_new_name_is_unset() {
        let found = adoptions(vars(&[
            ("BUZZ_B", "old"),
            ("BUZZ_A", "old"),
            ("COLMENIS_B", "new"),
            ("HOME", "/h"),
        ]));
        assert_eq!(
            found,
            vec![Adoption {
                legacy: "BUZZ_A".into(),
                current: "COLMENIS_A".into(),
                value: "old".into(),
            }]
        );
        assert_eq!(
            warning(&found).as_deref(),
            Some("Deprecated environment variables BUZZ_A; rename them to COLMENIS_A.")
        );
        assert_eq!(warning(&[]), None);
    }

    #[test]
    fn started_programs_get_old_names_for_set_values_not_removals() {
        let envs = [
            (OsStr::new("COLMENIS_CHANNEL"), Some(OsStr::new("c"))),
            (OsStr::new("COLMENIS_PRIVATE_KEY"), None),
            (OsStr::new("COLMENIS_NPUB"), Some(OsStr::new("n"))),
            (OsStr::new("BUZZ_NPUB"), Some(OsStr::new("kept"))),
            (OsStr::new("PATH"), Some(OsStr::new("/bin"))),
        ];
        assert_eq!(
            legacy_copies(envs),
            vec![(OsString::from("BUZZ_CHANNEL"), OsString::from("c"))]
        );
    }
}
