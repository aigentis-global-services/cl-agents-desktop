// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { SessionSnapshot } from "../features/federated-identity/service";
import { LanguageSetting } from "./LanguageSetting";
import { LocaleProvider } from "./LocaleProvider";
import { LOCALE_KEY, setLocalePreference } from "./locale";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it("switches the language of the page and keeps the choice on this device", async () => {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  setLocalePreference("en");
  const user = userEvent.setup();
  render(
    <LocaleProvider>
      <LanguageSetting />
    </LocaleProvider>,
  );
  expect(screen.getByRole("combobox", { name: "Language" })).toHaveTextContent(
    "English",
  );
  await user.click(screen.getByRole("combobox", { name: "Language" }));
  await user.click(await screen.findByRole("option", { name: "Español" }));
  expect(localStorage.getItem(LOCALE_KEY)).toBe("es");
  expect(screen.getByRole("combobox", { name: "Idioma" })).toHaveTextContent(
    "Español",
  );
  expect(document.documentElement.lang).toBe("es");
  await user.click(screen.getByRole("combobox", { name: "Idioma" }));
  await user.click(await screen.findByRole("option", { name: "Sistema" }));
  expect(localStorage.getItem(LOCALE_KEY)).toBeNull();
});

const account = (status: SessionSnapshot["status"]) => {
  const request = vi
    .fn()
    .mockResolvedValue({ status: 200, headers: {}, body: "{}" });
  return {
    request,
    snapshot: () =>
      ({
        status,
        authority: { apiBasePath: "/api/goose/" },
      }) as SessionSnapshot,
  };
};

async function choose(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: "Language" }));
  await user.click(await screen.findByRole("option", { name }));
}

function setup(identity: ReturnType<typeof account>) {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  setLocalePreference("en");
  render(
    <LocaleProvider>
      <LanguageSetting account={identity} />
    </LocaleProvider>,
  );
  return identity;
}

it("saves an explicit choice to the BuilderLab account when signed in", async () => {
  const identity = setup(account("signed-in"));
  await choose("Español");
  expect(identity.request).toHaveBeenCalledTimes(1);
  expect(identity.request).toHaveBeenCalledWith(
    expect.objectContaining({
      path: "/api/goose/v1/auth/locale",
      method: "POST",
      body: JSON.stringify({ locale: "es" }),
    }),
  );
});

it("does not save System or a signed-out choice, and ignores a failed save", async () => {
  const signedOut = setup(account("signed-out"));
  await choose("Español");
  expect(signedOut.request).not.toHaveBeenCalled();
  expect(localStorage.getItem(LOCALE_KEY)).toBe("es");
  cleanup();

  const failing = setup(account("signed-in"));
  failing.request.mockRejectedValue(new Error("offline"));
  await choose("Español");
  // The page is Spanish now, and the failed save changed nothing.
  await screen.findByRole("combobox", { name: "Idioma" });
  expect(localStorage.getItem(LOCALE_KEY)).toBe("es");
  cleanup();

  const system = setup(account("signed-in"));
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: "Language" }));
  await user.click(await screen.findByRole("option", { name: "System" }));
  expect(system.request).not.toHaveBeenCalled();
});
