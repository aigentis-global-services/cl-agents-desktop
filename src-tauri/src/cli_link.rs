//! Links `~/.local/bin/colmenis` to the CLI bundled in the running app, so `colmenis`
//! works in a terminal, and `~/.local/bin/buzz` too, for scripts written before
//! the Colmenis rename. Startup relinks a dangling link or one to a Colmenis app's
//! CLI, so that link follows updates and moves; a link to another CLI stays.
//! Agents don't need it: `colmenis-agent-command` puts its own `colmenis` first.
use std::path::{Component, Path};

/// A `tauri dev` run, or a debug build, which a packaged debug bundle is
/// though it keeps the release identifier.
pub(crate) fn development(tauri_dev: bool) -> bool {
    tauri_dev || cfg!(debug_assertions)
}

/// Whether this app owns the link: only the installed release does. A
/// development build's would
/// dangle once its worktree goes, and an AppImage, a mounted disk image or an
/// App Translocation copy runs from a place that goes away.
pub(crate) fn owns(development: bool, identifier: &str, appimage: bool, cli: &Path) -> bool {
    !development
        && !appimage
        && !cli.starts_with("/Volumes")
        && !cli
            .components()
            .any(|part| part == Component::Normal("AppTranslocation".as_ref()))
        && identifier == crate::sign_out::legacy_identifier::CURRENT
}

/// The links this app keeps in `~/.local/bin`.
// TODO(rename-cleanup): drop `buzz` once scripts call `colmenis`.
const LINKS: [&str; 2] = ["colmenis", "buzz"];
/// Where a Colmenis app's CLI is, by the end of its path: this app's, and the
/// ones apps from before the Colmenis rename bundled.
const BUNDLED_CLIS: [&str; 3] = [
    "Contents/Resources/bin/colmenis",
    // TODO(rename-cleanup): the CLI apps from before the rename bundled.
    "Contents/Resources/bin/buzz",
    // TODO(rename-cleanup): the classic app's CLI (`legacy_cli_shortcut`).
    "Buzz.app/Contents/MacOS/buzz",
];

/// Points each of `LINKS` in `local_bin` at `cli`. Replaces a symlink that
/// dangles or points at a Colmenis app's CLI, and leaves any other link, file
/// or directory alone. Every link is tried; the first error is returned.
pub(crate) fn ensure(local_bin: &Path, cli: &Path) -> std::io::Result<()> {
    LINKS
        .iter()
        .map(|name| ensure_link(&local_bin.join(name), local_bin, cli))
        .fold(Ok(()), Result::and)
}

fn ensure_link(link: &Path, local_bin: &Path, cli: &Path) -> std::io::Result<()> {
    match link.symlink_metadata() {
        Ok(meta) if meta.file_type().is_symlink() => {
            let target = std::fs::read_link(link)?;
            if target == cli {
                return Ok(());
            }
            let colmenis = BUNDLED_CLIS.iter().any(|end| target.ends_with(end));
            if link.exists() && !colmenis {
                return Ok(());
            }
            std::fs::remove_file(link)?;
        }
        Ok(_) => return Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            std::fs::create_dir_all(local_bin)?;
        }
        Err(error) => return Err(error),
    }
    std::os::unix::fs::symlink(cli, link)
}

#[cfg(test)]
mod tests {
    use super::{development, ensure, owns};
    use crate::sign_out::legacy_identifier::CURRENT;
    use std::fs;
    use std::os::unix::fs::symlink;
    use std::path::Path;

    /// A packaged debug bundle keeps the release identifier and isn't
    /// `tauri dev`; this debug test build stands in for it by profile.
    #[test]
    fn only_the_installed_release_owns_the_link() {
        assert!(
            cfg!(debug_assertions) && development(false),
            "a debug build is development"
        );
        let cli = Path::new("/Applications/Colmenis.app/Contents/Resources/bin/colmenis");
        assert!(!owns(development(false), CURRENT, false, cli));
        assert!(owns(false, CURRENT, false, cli));
        assert!(!owns(false, CURRENT, true, cli));
        assert!(!owns(false, "com.colmenis.desktop.dev", false, cli));
        for temporary in [
            "/Volumes/Colmenis/Colmenis.app/Contents/Resources/bin/colmenis",
            "/private/var/folders/x/AppTranslocation/1/d/Colmenis.app/Contents/Resources/bin/colmenis",
        ] {
            assert!(!owns(false, CURRENT, false, Path::new(temporary)));
        }
    }

    #[test]
    fn links_replaces_colmenis_links_and_leaves_others() {
        for name in ["colmenis", "buzz"] {
            replaces_colmenis_links_and_leaves_others(name);
        }
    }

    #[test]
    fn links_both_names_and_relinks_the_ones_from_before_the_rename() {
        let root = tempfile::tempdir().unwrap();
        let root = root.path();
        let cli = root.join("Colmenis.app/Contents/Resources/bin/colmenis");
        let local_bin = root.join(".local/bin");
        fs::create_dir_all(&local_bin).unwrap();
        for (name, old) in [
            ("buzz", "Old.app/Contents/Resources/bin/buzz"),
            ("colmenis", "Buzz.app/Contents/MacOS/buzz"),
        ] {
            symlink(root.join(old), local_bin.join(name)).unwrap();
        }
        ensure(&local_bin, &cli).unwrap();
        for name in ["colmenis", "buzz"] {
            assert_eq!(fs::read_link(local_bin.join(name)).unwrap(), cli, "{name}");
        }
    }

    fn replaces_colmenis_links_and_leaves_others(name: &str) {
        let root = tempfile::tempdir().unwrap();
        let root = root.path();
        let (cli, other) = (root.join("cli"), root.join("other"));
        let local_bin = root.join(".local/bin");
        let link = local_bin.join(name);
        ensure(&local_bin, &cli).unwrap();
        assert_eq!(
            fs::read_link(&link).unwrap(),
            cli,
            "created with its directory"
        );
        fs::remove_file(&link).unwrap();
        symlink(&other, &link).unwrap();
        ensure(&local_bin, &cli).unwrap();
        ensure(&local_bin, &cli).unwrap();
        assert_eq!(fs::read_link(&link).unwrap(), cli, "relinked");
        let bundled = root.join("Old.app/Contents/Resources/bin/colmenis");
        fs::create_dir_all(bundled.parent().unwrap()).unwrap();
        fs::write(&bundled, "").unwrap();
        fs::remove_file(&link).unwrap();
        symlink(&bundled, &link).unwrap();
        ensure(&local_bin, &cli).unwrap();
        assert_eq!(fs::read_link(&link).unwrap(), cli, "another Colmenis's CLI");
        let custom = root.join("src/colmenis/target/release").join(name);
        fs::create_dir_all(custom.parent().unwrap()).unwrap();
        fs::write(&custom, "").unwrap();
        fs::remove_file(&link).unwrap();
        symlink(&custom, &link).unwrap();
        ensure(&local_bin, &cli).unwrap();
        assert_eq!(fs::read_link(&link).unwrap(), custom, "the user's CLI");
        fs::remove_file(&link).unwrap();
        fs::write(&link, "mine").unwrap();
        ensure(&local_bin, &cli).unwrap();
        assert_eq!(fs::read_to_string(&link).unwrap(), "mine");
        fs::remove_file(&link).unwrap();
        fs::create_dir(&link).unwrap();
        ensure(&local_bin, &cli).unwrap();
        assert!(link.is_dir());
    }
}
