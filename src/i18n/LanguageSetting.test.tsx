// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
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
