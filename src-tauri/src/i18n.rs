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
        for message in [Message::UpgradeAgentsBody] {
            assert!(text(Locale::Es, message).contains("Colmenis"));
        }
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
}
