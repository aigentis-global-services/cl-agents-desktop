// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { setLocalePreference } from "../../i18n/locale";
import { localTimeLabel } from "./local-time";

// ICU may separate the day period with a narrow no-break space.
const label = (...args: Parameters<typeof localTimeLabel>) =>
  localTimeLabel(...args)?.replace(/\s/g, " ");

afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

function inLanguage(language: "es" | "en") {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  setLocalePreference(language);
}

describe("localTimeLabel by language", () => {
  const options = { hourCycle: "h23" as const };

  it("reads in English", () => {
    inLanguage("en");
    expect(
      label("Asia/Kolkata", new Date("2026-01-15T10:12:00Z"), "UTC", options),
    ).toBe("15:42 local time · 5h 30m ahead");
  });

  it("reads in Spanish, with the time in the UI locale", () => {
    inLanguage("es");
    const at = new Date("2026-01-15T10:12:00Z");
    expect(label("Asia/Kolkata", at, "UTC", options)).toBe(
      "15:42 (hora local) · 5 h 30 min adelante",
    );
    expect(label("America/Los_Angeles", at, "Asia/Kolkata", options)).toBe(
      "02:12 (hora local) · 13 h 30 min atrás",
    );
    expect(label("Asia/Kathmandu", at, "Asia/Kolkata", options)).toBe(
      "15:57 (hora local) · 15 min adelante",
    );
    expect(label("UTC", at, "UTC", options)).toBe("10:12 (hora local)");
  });

  it("marks another day in Spanish", () => {
    inLanguage("es");
    const at = new Date("2026-11-12T00:12:00Z");
    expect(
      label("Asia/Kolkata", at, "America/Los_Angeles", { hourCycle: "h23" }),
    ).toBe("05:42 de mañana (hora local) · 13 h 30 min adelante");
    expect(
      label("America/Los_Angeles", at, "Asia/Kolkata", { hourCycle: "h23" }),
    ).toBe("16:12 de ayer (hora local) · 13 h 30 min atrás");
    const two = new Date("2026-01-15T10:30:00Z");
    expect(
      label("Pacific/Kiritimati", two, "Pacific/Pago_Pago", {
        hourCycle: "h23",
      }),
    ).toBe("00:30 del viernes (hora local) · 25 h adelante");
  });
});
