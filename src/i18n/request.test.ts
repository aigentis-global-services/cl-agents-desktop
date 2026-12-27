// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { setLocalePreference } from "./locale";
import { withAcceptLanguage } from "./request";

afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

it("sends the UI language, only when the build offers a language choice", () => {
  setLocalePreference("es");
  expect(withAcceptLanguage({ Accept: "application/json" })).toEqual({
    Accept: "application/json",
  });
  expect(withAcceptLanguage(undefined)).toBeUndefined();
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
