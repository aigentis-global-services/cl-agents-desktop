// Modified by aiGentis - Gentis Global Services, 2026.
//! Names every Keychain item under `COLMENIS_KEYCHAIN_PREFIX` when set at build
//! time, so a pilot build keeps apart from the installed app (REQ-005). An
//! empty or foreign override fails the build.
#[path = "src/keychain_prefix.rs"]
mod keychain_prefix;

fn main() {
    // TODO(rename-cleanup): build settings named before the Colmenis rename.
    colmenis_legacy_env::adopt_for_build(&["COLMENIS_KEYCHAIN_PREFIX"]);
    println!("cargo:rerun-if-env-changed=COLMENIS_KEYCHAIN_PREFIX");
    // Naming a rerun trigger stops Cargo watching the package; keep the validation watched.
    println!("cargo:rerun-if-changed=src/keychain_prefix.rs");
    println!("cargo:rerun-if-changed=build.rs");
    let raw = match std::env::var("COLMENIS_KEYCHAIN_PREFIX") {
        Ok(raw) => Some(raw),
        Err(std::env::VarError::NotPresent) => None,
        Err(std::env::VarError::NotUnicode(_)) => {
            panic!("COLMENIS_KEYCHAIN_PREFIX is not valid UTF-8")
        }
    };
    match keychain_prefix::resolve(raw.as_deref()) {
        Ok(names) => {
            let keychain_prefix::Resolved {
                prefix,
                previous,
                legacy,
            } = names;
            println!("cargo:rustc-env=COLMENIS_KEYCHAIN_PREFIX_RESOLVED={prefix}");
            println!("cargo:rustc-env=COLMENIS_KEYCHAIN_PREVIOUS_PREFIX_RESOLVED={previous}");
            println!("cargo:rustc-env=COLMENIS_KEYCHAIN_LEGACY_PREFIX_RESOLVED={legacy}");
        }
        Err(error) => panic!("{error}"),
    }
}
