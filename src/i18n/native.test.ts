import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocalePreference } from "./locale";
import { syncNativeLanguage } from "./native";

describe("syncNativeLanguage", () => {
  const invoke = vi.fn((..._args: unknown[]) => Promise.resolve());

  // The command and its arguments; the transport adds options after them.
  const sent = () => invoke.mock.calls.map((call) => call.slice(0, 2));

  beforeEach(() => {
    vi.stubGlobal("isTauri", true);
    vi.stubGlobal("__TAURI_INTERNALS__", { invoke });
    invoke.mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    setLocalePreference("system");
  });

  it("reports English when the build has no language choice", async () => {
    vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "");
    setLocalePreference("es");
    await syncNativeLanguage();
    expect(sent()).toEqual([["set_ui_language", { language: "en" }]]);
  });

  it("reports the chosen language", async () => {
    vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
    setLocalePreference("es");
    await syncNativeLanguage();
    expect(sent()).toEqual([["set_ui_language", { language: "es" }]]);
    setLocalePreference("en");
    await syncNativeLanguage();
    expect(sent().at(-1)).toEqual(["set_ui_language", { language: "en" }]);
  });

  it("does nothing outside the desktop app", async () => {
    vi.stubGlobal("isTauri", false);
    vi.stubGlobal("__TAURI_INTERNALS__", undefined);
    await syncNativeLanguage();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("never throws when the native side refuses", async () => {
    vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
    invoke.mockRejectedValueOnce(new Error("refused"));
    await expect(syncNativeLanguage()).resolves.toBeUndefined();
  });
});
