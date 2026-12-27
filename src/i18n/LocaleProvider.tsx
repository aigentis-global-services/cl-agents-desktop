import { type ReactNode, useEffect } from "react";
import { IntlProvider } from "react-intl";
import { formatLocale, messagesFor, onIntlError } from "./intl";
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
