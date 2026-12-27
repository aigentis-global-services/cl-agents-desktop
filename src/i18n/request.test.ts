// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { setLocalePreference } from "./locale";
import { withAcceptLanguage } from "./request";

afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

it("always sends the UI language, English while the build has no language choice", () => {
  setLocalePreference("es");
  expect(withAcceptLanguage({ Accept: "application/json" })).toEqual({
    Accept: "application/json",
    "Accept-Language": "en",
  });
  expect(withAcceptLanguage(undefined)).toEqual({ "Accept-Language": "en" });
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  expect(withAcceptLanguage({ Accept: "application/json" })).toEqual({
    Accept: "application/json",
    "Accept-Language": "es",
  });
  setLocalePreference("en");
  expect(withAcceptLanguage(undefined)).toEqual({ "Accept-Language": "en" });
  expect(withAcceptLanguage({ "accept-language": "es" })).toEqual({
    "accept-language": "es",
  });
});
