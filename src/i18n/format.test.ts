// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  formatCompactNumber,
  formatDate,
  formatList,
  formatNumber,
  formatUsd,
} from "./format";
import { setLocalePreference } from "./locale";

afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

function inLanguage(language: "es" | "en") {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  setLocalePreference(language);
}

it("formats numbers, USD and lists by the active language", () => {
  inLanguage("en");
  expect(formatNumber(1234.5)).toBe("1,234.5");
  expect(formatUsd(1234.56)).toBe("$1,234.56");
  expect(formatCompactNumber(12_400_000)).toBe("12.4M");
  expect(formatList(["a", "b", "c"])).toBe("a, b, and c");
  inLanguage("es");
  expect(formatNumber(1234.5)).toBe("1,234.5");
  // Spend stays in USD and carries its code in Spanish.
  expect(formatUsd(1234.56)).toMatch(/^USD\s1,234\.56$/);
  expect(formatList(["a", "b", "c"])).toBe("a, b y c");
});

it("formats dates in the active language, and stays English with the flag off", () => {
  const day = new Date(2026, 11, 26, 12);
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "");
  setLocalePreference("es");
  expect(formatDate(day, { month: "long", day: "numeric" })).toBe(
    "December 26",
  );
  inLanguage("es");
  expect(formatDate(day, { month: "long", day: "numeric" })).toBe(
    "26 de diciembre",
  );
});
