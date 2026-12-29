import { type ReactNode, useEffect } from "react";
import { IntlProvider } from "react-intl";
import { formatLocale, messagesFor, onIntlError } from "./intl";
import { syncNativeLanguage } from "./native";
import { localizationEnabled, useActiveLocale } from "./locale";

/** Gives components the catalog of the UI language, and follows a change of
 * it without a restart. Text with no `useIntl` of its own stays English until
 * its screen is migrated. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useActiveLocale();
  useEffect(() => {
    if (localizationEnabled())
      document.documentElement.lang = locale === "es" ? "es" : "en";
  }, [locale]);
  // Menus and dialogs of the desktop shell follow the UI language.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a language change is the trigger.
  useEffect(() => {
    void syncNativeLanguage();
  }, [locale]);
  return (
    <IntlProvider
      locale={formatLocale(locale)}
      defaultLocale="en"
      messages={messagesFor(locale)}
      onError={onIntlError}
    >
      {children}
    </IntlProvider>
  );
}
