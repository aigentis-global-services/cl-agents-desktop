import { createIntl, createIntlCache, type IntlShape } from "@formatjs/intl";
import { type ActiveLocale, activeLocale, type Language } from "./locale";
import en from "./messages/en.json";
import es from "./messages/es.json";
import { pseudoLocalize } from "./pseudo";

type Messages = Record<string, string>;

/** The regional locale numbers, dates and currency follow. */
export const formatLocale = (locale: ActiveLocale | Language): string =>
  locale === "es" ? "es-MX" : "en-US";

const pseudo = (): Messages =>
  Object.fromEntries(
    Object.entries(en as Messages).map(([id, message]) => [
      id,
      pseudoLocalize(message),
    ]),
  );

/** The catalog for a locale. A key missing from Spanish falls back to the
 * English source text; a catalog test keeps that from shipping. */
export function messagesFor(locale: ActiveLocale): Messages {
  if (locale === "es") return { ...(en as Messages), ...(es as Messages) };
  if (locale === "en-XA") return pseudo();
  return en as Messages;
}

const cache = createIntlCache();
const shapes = new Map<ActiveLocale, IntlShape<string>>();

/** Not an error: the source text stands in for a missing translation. */
export const onIntlError = (error: { code?: string }) => {
  if (error.code === "MISSING_TRANSLATION") return;
  console.error(error);
};

/** An `IntlShape` for code outside React: services, notices, toasts. */
export function intlFor(locale: ActiveLocale): IntlShape<string> {
  let shape = shapes.get(locale);
  if (!shape) {
    shape = createIntl(
      {
        locale: formatLocale(locale),
        defaultLocale: "en",
        messages: messagesFor(locale),
        onError: onIntlError,
      },
      cache,
    );
    shapes.set(locale, shape);
  }
  return shape;
}

/** The `IntlShape` of the UI language now. */
export const activeIntl = () => intlFor(activeLocale());
