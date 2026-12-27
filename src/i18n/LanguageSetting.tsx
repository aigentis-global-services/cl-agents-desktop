import { defineMessages, useIntl } from "react-intl";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { Select } from "../shared/design-system/ui/Select";
import {
  type LocalePreference,
  setLocalePreference,
  useLocalePreference,
} from "./locale";

const messages = defineMessages({
  title: { id: "settings.language.title", defaultMessage: "Language" },
  description: {
    id: "settings.language.description",
    defaultMessage: "System uses your device’s language.",
  },
  system: { id: "settings.language.system", defaultMessage: "System" },
  // A language is named in itself, so each person finds theirs.
  es: { id: "settings.language.es", defaultMessage: "Español" },
  en: { id: "settings.language.en", defaultMessage: "English" },
  pseudo: {
    id: "settings.language.pseudo",
    defaultMessage: "Pseudo-locale (development)",
  },
});

const choices: readonly LocalePreference[] = ["system", "es", "en", "pseudo"];

/** The language choice in Settings: System, Español or English. Offered only
 * by builds with `COLMENIS_LOCALIZATION` on; the pseudo-locale only in
 * development builds. */
export function LanguageSetting() {
  const intl = useIntl();
  const preference = useLocalePreference();
  const title = intl.formatMessage(messages.title);
  return (
    <PreferenceRow
      id="setting-language"
      title={title}
      subtitle={intl.formatMessage(messages.description)}
      trailing={
        <Select
          variant="compact"
          label={title}
          value={preference}
          groups={[
            {
              label: title,
              options: choices
                .filter((choice) => choice !== "pseudo" || import.meta.env.DEV)
                .map((choice) => ({
                  value: choice,
                  label: intl.formatMessage(messages[choice]),
                })),
            },
          ]}
          onValueChange={(value) => {
            const choice = choices.find((item) => item === value);
            if (choice) setLocalePreference(choice);
          }}
        />
      }
    />
  );
}
