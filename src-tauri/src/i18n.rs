//! Native text: the app menu, native dialogs and notification actions.
//!
//! The web UI owns the language choice (`colmenis-locale.v1`: "es", "en" or
//! none for System) and reports the language it renders in through the
//! `set_ui_language` command, so the native side never resolves the device
//! language itself. A build without the language choice reports English, and
//! until the web UI reports anything the texts are English as before.
//!
//! Every text is a `match` over `Message` and `Locale`, so the compiler
//! rejects a text with no Spanish or no English.
// Menus and dialogs exist on some platforms only.
#![allow(dead_code)]

use std::sync::atomic::{AtomicU8, Ordering};

/// The languages the app ships native text for.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Locale {
    Es,
    En,
}

impl Locale {
    /// A language tag the web UI sends (`es`, `en`, `es-MX`, ...); `None` for
    /// any other language.
    pub(crate) fn from_tag(tag: &str) -> Option<Self> {
        match tag
            .split(['-', '_'])
            .next()
            .unwrap_or_default()
            .to_ascii_lowercase()
            .as_str()
        {
            "es" => Some(Self::Es),
            "en" => Some(Self::En),
            _ => None,
        }
    }
}

/// A native text a person reads.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Message {
    MenuClose,
    MenuCloseAllTabs,
    MenuPasteAndMatchStyle,
    MenuCheckForUpdates,
    MenuSettings,
    MenuShowNextTab,
    MenuShowPreviousTab,
    ChooseFolder,
    ChoosePluginFolder,
    UpgradeAgentsTitle,
    UpgradeAgentsBody,
    UpgradeAgentsConfirm,
    Cancel,
    NotificationOpen,
    SignOutFailed,
    SignOutBusy,
    SignOutBusyAll,
    SignOutOthers,
    SignOutOthersAll,
    SignOutElsewhere,
    SignOutNotPrepared,
    SignOutFenced,
    SignOutAgentStopping,
    SignOutAlready,
    SignOutLinked,
    SignOutDevWipe,
    SignOutDevViewer,
    SignOutRemoveAgentsNeedsErase,
    SignOutPluginHome,
    SignOutNoStorage,
    SignOutUnrevoked,
}

/// The text of `message` in `locale`.
pub(crate) fn text(locale: Locale, message: Message) -> &'static str {
    use Locale::{En, Es};
    use Message::*;
    match message {
        MenuClose => match locale {
            En => "Close",
            Es => "Cerrar",
        },
        MenuCloseAllTabs => match locale {
            En => "Close All Tabs",
            Es => "Cerrar todas las pestañas",
        },
        MenuPasteAndMatchStyle => match locale {
            En => "Paste and Match Style",
            Es => "Pegar y adaptar estilo",
        },
        MenuCheckForUpdates => match locale {
            En => "Check for Updates…",
            Es => "Buscar actualizaciones…",
        },
        MenuSettings => match locale {
            En => "Settings…",
            Es => "Ajustes…",
        },
        MenuShowNextTab => match locale {
            En => "Show Next Tab",
            Es => "Mostrar pestaña siguiente",
        },
        MenuShowPreviousTab => match locale {
            En => "Show Previous Tab",
            Es => "Mostrar pestaña anterior",
        },
        ChooseFolder => match locale {
            En => "Choose a folder",
            Es => "Elegir una carpeta",
        },
        ChoosePluginFolder => match locale {
            En => "Choose a plugin folder",
            Es => "Elegir una carpeta de plugin",
        },
        UpgradeAgentsTitle => match locale {
            En => "Upgrade local agents for protection?",
            Es => "¿Actualizar los agentes locales para protegerlos?",
        },
        UpgradeAgentsBody => match locale {
            En => "This is a one-way upgrade for ALL agents on this device. Older Colmenis builds will no longer be able to list, run or remove any of these agents, even after protection is turned off.\n\nDevelopment Colmenis shares these agents with the installed app. Close other Colmenis builds before continuing and keep a compatible build installed. Agent identities and keys will be preserved.\n\nCancel leaves the saved files unchanged.",
            Es => "Esta actualización no se puede revertir y afecta a TODOS los agentes de este dispositivo. Las versiones anteriores de Colmenis ya no podrán listar, ejecutar ni quitar ninguno de estos agentes, aunque desactives la protección.\n\nColmenis de desarrollo comparte estos agentes con la app instalada. Cierra las otras versiones de Colmenis antes de continuar y deja instalada una versión compatible. Las identidades y las claves de los agentes se conservan.\n\nSi cancelas, los archivos guardados quedan sin cambios.",
        },
        UpgradeAgentsConfirm => match locale {
            En => "Upgrade agents",
            Es => "Actualizar agentes",
        },
        Cancel => match locale {
            En => "Cancel",
            Es => "Cancelar",
        },
        NotificationOpen => match locale {
            En => "Open",
            Es => "Abrir",
        },
        SignOutFailed => match locale {
            En => "Sign out of Colmenis didn't finish. Open Colmenis again to retry.",
            Es => "No se terminó de cerrar la sesión de Colmenis. Abre Colmenis de nuevo para reintentarlo.",
        },
        SignOutBusy => match locale {
            En => "Another Colmenis window using this sign-in is still open. Quit it, then open Colmenis again to finish signing out.",
            Es => "Otra ventana de Colmenis que usa esta sesión sigue abierta. Ciérrala y abre Colmenis de nuevo para terminar de cerrar la sesión.",
        },
        SignOutBusyAll => match locale {
            En => "Another Colmenis window is still open. Quit every Colmenis window, then open Colmenis again to finish erasing.",
            Es => "Otra ventana de Colmenis sigue abierta. Cierra todas las ventanas de Colmenis y abre Colmenis de nuevo para terminar de borrar.",
        },
        SignOutOthers => match locale {
            En => "Quit every other Colmenis window using this sign-in, then sign out again. Nothing was removed.",
            Es => "Cierra las demás ventanas de Colmenis que usan esta sesión y vuelve a cerrar sesión. No se eliminó nada.",
        },
        SignOutOthersAll => match locale {
            En => "Quit every other Colmenis window, then sign out and erase again. Nothing was removed.",
            Es => "Cierra las demás ventanas de Colmenis y vuelve a cerrar sesión y borrar. No se eliminó nada.",
        },
        SignOutElsewhere => match locale {
            En => "Colmenis is signing out in another window. Open Colmenis again in a moment.",
            Es => "Colmenis está cerrando la sesión en otra ventana. Abre Colmenis de nuevo en un momento.",
        },
        SignOutNotPrepared => match locale {
            En => "Couldn't prepare sign out; nothing was removed. Try again.",
            Es => "No se pudo preparar el cierre de sesión; no se eliminó nada. Inténtalo de nuevo.",
        },
        SignOutFenced => match locale {
            En => "Colmenis had to quit to sign out safely. Open Colmenis again to continue.",
            Es => "Colmenis tuvo que cerrarse para cerrar la sesión de forma segura. Abre Colmenis de nuevo para continuar.",
        },
        SignOutAgentStopping => match locale {
            En => "Erasing didn't finish because an agent is still stopping; nothing was removed. Open Colmenis again to retry.",
            Es => "No se terminó de borrar porque un agente aún se está deteniendo; no se eliminó nada. Abre Colmenis de nuevo para reintentarlo.",
        },
        SignOutAlready => match locale {
            En => "Colmenis is already signing out.",
            Es => "Colmenis ya está cerrando la sesión.",
        },
        SignOutLinked => match locale {
            En => "Erasing is unavailable because a Colmenis storage folder is a link or couldn't be checked; nothing was removed",
            Es => "No se puede borrar porque una carpeta de almacenamiento de Colmenis es un enlace o no se pudo comprobar; no se eliminó nada",
        },
        SignOutDevWipe => match locale {
            En => "Erasing is unavailable in development builds because they share agent keys with the installed Colmenis",
            Es => "No se puede borrar en compilaciones de desarrollo porque comparten las claves de agentes con el Colmenis instalado",
        },
        SignOutDevViewer => match locale {
            En => "Sign out is unavailable while the development broker supplies your identity",
            Es => "No puedes cerrar sesión mientras el broker de desarrollo proporciona tu identidad",
        },
        SignOutRemoveAgentsNeedsErase => match locale {
            En => "Removing agents is part of erasing this device",
            Es => "Eliminar los agentes es parte de borrar este dispositivo",
        },
        SignOutPluginHome => match locale {
            En => "Erasing is unavailable while COLMENISODZ_HOME moves plugin storage",
            Es => "No se puede borrar mientras COLMENISODZ_HOME mueve el almacenamiento de plugins",
        },
        SignOutNoStorage => match locale {
            En => "Couldn't find this app's local storage; nothing was removed",
            Es => "No se encontró el almacenamiento local de esta app; no se eliminó nada",
        },
        SignOutUnrevoked => match locale {
            En => "Couldn't revoke paired command-line tools; nothing was signed out",
            Es => "No se pudieron revocar las herramientas de línea de comandos vinculadas; no se cerró la sesión",
        },
    }
}

// 0 = English, 1 = Spanish. English until the web UI reports its language.
static CURRENT: AtomicU8 = AtomicU8::new(0);

/// The language the UI renders in now.
pub(crate) fn current() -> Locale {
    match CURRENT.load(Ordering::Relaxed) {
        1 => Locale::Es,
        _ => Locale::En,
    }
}

/// Records the UI language; true when it changed.
pub(crate) fn set_current(locale: Locale) -> bool {
    let next = match locale {
        Locale::En => 0,
        Locale::Es => 1,
    };
    CURRENT.swap(next, Ordering::Relaxed) != next
}

/// The text of `message` in the UI language.
pub(crate) fn t(message: Message) -> &'static str {
    text(current(), message)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn menu_texts_in_both_languages() {
        let cases = [
            (Message::MenuClose, "Close", "Cerrar"),
            (
                Message::MenuCloseAllTabs,
                "Close All Tabs",
                "Cerrar todas las pestañas",
            ),
            (
                Message::MenuPasteAndMatchStyle,
                "Paste and Match Style",
                "Pegar y adaptar estilo",
            ),
            (
                Message::MenuCheckForUpdates,
                "Check for Updates…",
                "Buscar actualizaciones…",
            ),
            (Message::MenuSettings, "Settings…", "Ajustes…"),
            (
                Message::MenuShowNextTab,
                "Show Next Tab",
                "Mostrar pestaña siguiente",
            ),
            (
                Message::MenuShowPreviousTab,
                "Show Previous Tab",
                "Mostrar pestaña anterior",
            ),
        ];
        for (message, en, es) in cases {
            assert_eq!(text(Locale::En, message), en);
            assert_eq!(text(Locale::Es, message), es);
        }
    }

    #[test]
    fn dialog_and_notification_texts_in_both_languages() {
        let cases = [
            (
                Message::ChooseFolder,
                "Choose a folder",
                "Elegir una carpeta",
            ),
            (
                Message::ChoosePluginFolder,
                "Choose a plugin folder",
                "Elegir una carpeta de plugin",
            ),
            (
                Message::UpgradeAgentsTitle,
                "Upgrade local agents for protection?",
                "¿Actualizar los agentes locales para protegerlos?",
            ),
            (
                Message::UpgradeAgentsConfirm,
                "Upgrade agents",
                "Actualizar agentes",
            ),
            (Message::Cancel, "Cancel", "Cancelar"),
            (Message::NotificationOpen, "Open", "Abrir"),
        ];
        for (message, en, es) in cases {
            assert_eq!(text(Locale::En, message), en);
            assert_eq!(text(Locale::Es, message), es);
        }
    }

    #[test]
    fn the_upgrade_explanation_keeps_its_paragraphs_in_both_languages() {
        let en = text(Locale::En, Message::UpgradeAgentsBody);
        let es = text(Locale::Es, Message::UpgradeAgentsBody);
        assert!(en.starts_with("This is a one-way upgrade for ALL agents on this device."));
        assert!(en.ends_with("Cancel leaves the saved files unchanged."));
        assert!(es.starts_with("Esta actualización no se puede revertir"));
        assert!(es.ends_with("quedan sin cambios."));
        assert_eq!(en.matches("\n\n").count(), 2);
        assert_eq!(es.matches("\n\n").count(), 2);
    }

    #[test]
    fn product_names_stay_in_spanish_texts() {
        assert!(text(Locale::Es, Message::UpgradeAgentsBody).contains("Colmenis"));
    }

    #[test]
    fn a_language_tag_selects_spanish_or_english_only() {
        assert_eq!(Locale::from_tag("es"), Some(Locale::Es));
        assert_eq!(Locale::from_tag("es-MX"), Some(Locale::Es));
        assert_eq!(Locale::from_tag("EN_us"), Some(Locale::En));
        assert_eq!(Locale::from_tag("en"), Some(Locale::En));
        assert_eq!(Locale::from_tag("fr"), None);
        assert_eq!(Locale::from_tag(""), None);
        assert_eq!(Locale::from_tag("en-XA"), Some(Locale::En));
    }

    #[test]
    fn sign_out_texts_follow_the_ui_language() {
        assert_eq!(
            text(Locale::En, Message::SignOutAlready),
            "Colmenis is already signing out."
        );
        assert_eq!(
            text(Locale::Es, Message::SignOutAlready),
            "Colmenis ya está cerrando la sesión."
        );
        assert_eq!(
            text(Locale::Es, Message::SignOutNotPrepared),
            "No se pudo preparar el cierre de sesión; no se eliminó nada. Inténtalo de nuevo."
        );
    }
}
