import { defineMessages, useIntl } from "react-intl";
import type { FederatedIdentity } from "../features/federated-identity/service";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { Select } from "../shared/design-system/ui/Select";
import {
  type LocalePreference,
  setLocalePreference,
  useLocalePreference,
} from "./locale";
import { withAcceptLanguage } from "./request";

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

/** The BuilderLab sign-in, when the build has one: a person's explicit
 * language is also saved to their account (`POST v1/auth/locale`). */
export type AccountLocale = Pick<FederatedIdentity, "snapshot" | "request">;

/** Saves `locale` to the account while signed in to BuilderLab. A failure is
 * silent: the device setting still wins. */
async function saveToAccount(account: AccountLocale, locale: "es" | "en") {
  try {
    const session = account.snapshot();
    if (session.status !== "signed-in" || !session.authority) return;
    await account.request({
      path: `${session.authority.apiBasePath}v1/auth/locale`,
      method: "POST",
      headers: withAcceptLanguage({
        Accept: "application/json",
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({ locale }),
    });
  } catch {
    // The device setting still applies.
  }
}

const choices: readonly LocalePreference[] = ["system", "es", "en", "pseudo"];

/** The language choice in Settings: System, Español or English. Offered only
 * by builds with `COLMENIS_LOCALIZATION` on; the pseudo-locale only in
 * development builds. */
export function LanguageSetting({
  account,
}: {
  account?: AccountLocale | undefined;
}) {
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
            if (!choice) return;
            setLocalePreference(choice);
            if (account && (choice === "es" || choice === "en"))
              void saveToAccount(account, choice);
          }}
        />
      }
    />
  );
}
