#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod legacy_cli_invocation;

fn main() -> std::process::ExitCode {
    // TODO(rename-cleanup): settings named before the Colmenis rename.
    colmenis_legacy_env::adopt();
    // Reject before native startup, including the single-instance plugin, which
    // would otherwise foreground the app and report success without doing work.
    if std::env::args_os()
        .nth(1)
        .as_deref()
        .is_some_and(legacy_cli_invocation::is_legacy_cli_arg)
    {
        eprintln!(
            "This executable is the Colmenis desktop app; no CLI command was executed. \
             Use the bundled Colmenis CLI, `colmenis`, instead (on macOS: \
             Colmenis.app/Contents/Resources/bin/colmenis). Update your script or PATH \
             to point to that executable."
        );
        return std::process::ExitCode::from(1);
    }
    colmenis_foundation_lib::run();
    std::process::ExitCode::SUCCESS
}
