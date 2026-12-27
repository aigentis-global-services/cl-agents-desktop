import { useSyncExternalStore } from "react";

/** The languages the app ships catalogs for (language-only tags). */
export type Language = "es" | "en";
/** What Settings stores: a language, or follow the device. `pseudo` is the
 * development pseudo-locale, which only dev builds accept. */
export type LocalePreference = "system" | Language | "pseudo";
/** The locale the UI renders in. `en-XA` is the development pseudo-locale. */
export type ActiveLocale = Language | "en-XA";

/** Device-local choice, next to `colmenis-appearance.v1`. */
export const LOCALE_KEY = "colmenis-locale.v1";
/** Whether this build offers a language choice and follows the device
 * language: `COLMENIS_LOCALIZATION` in docs/configuration.md. Off, the UI is
 * English as before. Read at call time. */
export const localizationEnabled = () =>
  import.meta.env.VITE_COLMENIS_LOCALIZATION === "1";

const isLanguage = (value: unknown): value is Language =>
  value === "es" || value === "en";

/** The language to render for `preference` on a device that lists
 * `systemLanguages` in order of preference. A device with no Spanish or
 * English gets Spanish, the product default. */
export function resolveLanguage(
  preference: "system" | Language,
  systemLanguages: readonly string[],
): Language {
  if (preference !== "system") return preference;
  for (const tag of systemLanguages) {
    const language = tag.toLowerCase().split(/[-_]/)[0];
    if (isLanguage(language)) return language;
  }
  return "es";
}

const listeners = new Set<() => void>();

/** A choice storage refused, held until the window closes. */
let memory: LocalePreference | undefined;

function saved(): string | null {
  if (memory !== undefined) return memory === "system" ? null : memory;
  try {
    return localStorage.getItem(LOCALE_KEY);
  } catch {
    return null;
  }
}

/** The saved choice; Sistema when none or an unknown value is saved. */
export function localePreference(): LocalePreference {
  const value = saved();
  if (value === "pseudo" && import.meta.env.DEV) return value;
  return isLanguage(value) ? value : "system";
}

function systemLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  return navigator.languages?.length
    ? navigator.languages
    : navigator.language
      ? [navigator.language]
      : [];
}

/** The locale the UI renders in now. */
export function activeLocale(): ActiveLocale {
  if (!localizationEnabled()) return "en";
  const preference = localePreference();
  if (preference === "pseudo") return "en-XA";
  return resolveLanguage(preference, systemLanguages());
}

/** The language of the UI now: `es` or `en`, which the pseudo-locale counts as
 * English. */
export function activeLanguage(): Language {
  const locale = activeLocale();
  return locale === "en-XA" ? "en" : locale;
}

let current: string | undefined;
// The choice and the language it resolves to: Sistema becoming Español on a
// Spanish device changes the choice, not the language.
const stateKey = () => `${localePreference()} ${activeLocale()}`;
const notify = () => {
  const next = stateKey();
  if (next === current) return;
  current = next;
  for (const listener of listeners) listener();
};

/** Saves the choice. When storage refuses, the choice still holds until the
 * window closes: it is kept in memory. */
export function setLocalePreference(preference: LocalePreference): void {
  try {
    if (preference === "system") localStorage.removeItem(LOCALE_KEY);
    else localStorage.setItem(LOCALE_KEY, preference);
    memory = undefined;
  } catch {
    memory = preference;
  }
  notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    current = stateKey();
    window.addEventListener("storage", notify);
    window.addEventListener("languagechange", notify);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", notify);
      window.removeEventListener("languagechange", notify);
    }
  };
}

/** Re-renders the caller when the UI language changes. Needs no provider, so
 * a component that formats through `activeIntl()` stays current with it. */
export function useActiveLocale(): ActiveLocale {
  return useSyncExternalStore(subscribe, activeLocale, () => "en");
}

/** The saved choice, re-rendering the caller when it changes. */
export function useLocalePreference(): LocalePreference {
  return useSyncExternalStore(
    subscribe,
    // The preference string, so a change of the system language alone does
    // not re-render a setting that shows the choice.
    localePreference,
    () => "system",
  );
}
