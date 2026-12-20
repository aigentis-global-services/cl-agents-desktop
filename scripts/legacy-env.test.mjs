import { describe, expect, it, vi } from "vitest";
import {
  adoptLegacyEnv,
  currentEnvName,
  legacyEnvName,
  loadCurrentEnv,
} from "./legacy-env.mjs";

describe("environment names from before the Colmenis rename", () => {
  it("maps both name forms, Vite's included", () => {
    expect(currentEnvName("BUZZ_RELAY_URL")).toBe("COLMENIS_RELAY_URL");
    expect(currentEnvName("VITE_BUZZ_X")).toBe("VITE_COLMENIS_X");
    expect(currentEnvName("HOME")).toBe("HOME");
    expect(legacyEnvName("COLMENIS_DEV_VIEWER")).toBe("BUZZ_DEV_VIEWER");
  });

  it("adopts an old value only where the new name is unset, warning once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const env = { BUZZ_A: "old", BUZZ_B: "old", COLMENIS_B: "new" };
    expect(adoptLegacyEnv(env, "a test")).toEqual({
      BUZZ_A: "old",
      BUZZ_B: "old",
      COLMENIS_A: "old",
      COLMENIS_B: "new",
    });
    adoptLegacyEnv({ BUZZ_C: "old" }, "a test");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("BUZZ_A");
    warn.mockRestore();
  });

  it("asks Vite for the old prefixes too", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const loadEnv = vi.fn(() => ({ BUZZ_DEV_VIEWER: "npub1x" }));
    expect(
      loadCurrentEnv(loadEnv, "development", "/r", "COLMENIS_DEV_VIEWER")
        .COLMENIS_DEV_VIEWER,
    ).toBe("npub1x");
    expect(loadEnv).toHaveBeenCalledWith("development", "/r", [
      "COLMENIS_DEV_VIEWER",
      "BUZZ_DEV_VIEWER",
    ]);
    warn.mockRestore();
  });
});
