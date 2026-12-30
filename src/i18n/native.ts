import { invoke, isTauri } from "@tauri-apps/api/core";
import { activeLanguage } from "./locale";

/** Tells the desktop shell which language the UI renders in, so its menus and
 * native dialogs follow it. A build without the language choice reports
 * English, which keeps native text as it was. Does nothing in a browser, and
 * a refusal is not an error: native text then stays as it is. */
export async function syncNativeLanguage(): Promise<void> {
  if (!isTauri()) return;
  try {
    await invoke("set_ui_language", { language: activeLanguage() });
  } catch {}
}
