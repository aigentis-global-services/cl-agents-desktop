// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  activeLanguage,
  activeLocale,
  LOCALE_KEY,
  localePreference,
  resolveLanguage,
  setLocalePreference,
} from "./locale";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const device = (...languages: string[]) =>
  vi.stubGlobal("navigator", { language: languages[0], languages });

it("follows the system language, and gives Spanish to a device that is neither", () => {
  expect(resolveLanguage("system", ["es-MX"])).toBe("es");
  expect(resolveLanguage("system", ["es-ES", "en-US"])).toBe("es");
  expect(resolveLanguage("system", ["en-GB"])).toBe("en");
  // The first supported language of the device wins.
  expect(resolveLanguage("system", ["fr-FR", "en-US"])).toBe("en");
  expect(resolveLanguage("system", ["pt-BR"])).toBe("es");
  expect(resolveLanguage("system", [])).toBe("es");
  expect(resolveLanguage("en", ["es-MX"])).toBe("en");
  expect(resolveLanguage("es", ["en-US"])).toBe("es");
});

it("stays English, whatever was saved, while the flag is off", () => {
  device("es-MX");
  localStorage.setItem(LOCALE_KEY, "es");
  expect(activeLanguage()).toBe("en");
  expect(activeLocale()).toBe("en");
});

it("uses the saved choice, else the system language, once the flag is on", () => {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  device("en-US");
  expect(localePreference()).toBe("system");
  expect(activeLanguage()).toBe("en");
  device("fr-FR");
  expect(activeLanguage()).toBe("es");
  setLocalePreference("en");
  expect(localStorage.getItem(LOCALE_KEY)).toBe("en");
  expect(activeLanguage()).toBe("en");
  localStorage.setItem(LOCALE_KEY, "klingon");
  expect(localePreference()).toBe("system");
});
