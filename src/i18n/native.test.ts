import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLocalePreference } from "./locale";
import { syncNativeLanguage } from "./native";

const tauri = vi.hoisted(() => ({
  inApp: true,
  invoke: vi.fn((..._args: unknown[]) => Promise.resolve()),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: () => tauri.inApp,
  invoke: tauri.invoke,
}));

describe("syncNativeLanguage", () => {
  const sent = () => tauri.invoke.mock.calls;

  beforeEach(() => {
    tauri.inApp = true;
    tauri.invoke.mockClear();
  });

  afterEach(() => {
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
    tauri.inApp = false;
    await syncNativeLanguage();
    expect(tauri.invoke).not.toHaveBeenCalled();
  });

  it("never throws when the native side refuses", async () => {
    vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
    tauri.invoke.mockRejectedValueOnce(new Error("refused"));
    await expect(syncNativeLanguage()).resolves.toBeUndefined();
    expect(tauri.invoke).toHaveBeenCalledOnce();
  });
});
