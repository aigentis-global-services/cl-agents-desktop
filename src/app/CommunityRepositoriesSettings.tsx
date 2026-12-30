import { useActiveLocale } from "../i18n/locale";
import { invoke, isTauri } from "@tauri-apps/api/core";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Communities } from "../features/communities/service";
import {
  DEFAULT_REPOSITORIES_FOLDER,
  readRepositoriesFolder,
  repositoriesKey,
  saveRepositoriesFolder,
} from "../features/communities/repositories";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Field } from "../shared/design-system/ui/Field";
import { Input } from "../shared/design-system/ui/Input";
import { Button } from "../shared/design-system/ui/Button";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsRepositoriesReadFailed: {
      id: "settings.repositories.readFailed",
      defaultMessage:
        "Couldn’t read the repositories folder on this device. Try again.",
    },
    settingsRepositoriesChanged: {
      id: "settings.repositories.changed",
      defaultMessage:
        "This account or community changed. Open Local settings again.",
    },
    settingsRepositoriesDesktopOnly: {
      id: "settings.repositories.desktopOnly",
      defaultMessage: "Repositories folders are configured in the desktop app.",
    },
    settingsRepositoriesPickTitle: {
      id: "settings.repositories.pickTitle",
      defaultMessage: "Choose repositories folder",
    },
    settingsRepositoriesFolder: {
      id: "settings.repositories.folder",
      defaultMessage: "Repositories folder",
    },
    settingsRepositoriesDescriptionDesktop: {
      id: "settings.repositories.descriptionDesktop",
      defaultMessage:
        "Allows your agents to work in existing code checkouts instead of cloning separate copies. Leave blank to use the default location.",
    },
    settingsRepositoriesDescriptionWeb: {
      id: "settings.repositories.descriptionWeb",
      defaultMessage: "Open the desktop app to choose a folder on this device.",
    },
    settingsRepositoriesPlaceholder: {
      id: "settings.repositories.placeholder",
      defaultMessage: "Default REPOS folder in each agent’s workspace",
    },
    settingsRepositoriesChoose: {
      id: "settings.repositories.choose",
      defaultMessage: "Choose folder…",
    },
    settingsRepositoriesRestore: {
      id: "settings.repositories.restore",
      defaultMessage: "Restore default",
    },
    settingsRepositoriesCancel: {
      id: "settings.repositories.cancel",
      defaultMessage: "Cancel",
    },
    settingsRepositoriesSave: {
      id: "settings.repositories.save",
      defaultMessage: "Save folder",
    },
    settingsRepositoriesSaved: {
      id: "settings.repositories.saved",
      defaultMessage:
        "Repositories folder saved on this device. Claude and Goose use it in new sessions; Codex uses it on future turns.",
    },
  }),
);

export function CommunityRepositoriesSettings({
  communities,
  community,
  viewer,
}: {
  communities: Communities;
  community: string;
  viewer: string | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const read = useCallback(() => {
    try {
      return {
        value: viewer ? readRepositoriesFolder(community, viewer) : "",
        error: "",
      };
    } catch {
      return {
        value: "",
        error: intl.formatMessage(messages.settingsRepositoriesReadFailed),
      };
    }
  }, [community, viewer, intl]);
  const [stored, setStored] = useState(read);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(stored.error);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const alive = useRef(true);
  const browse = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const desktop = isTauri();
  const restoreFocus = useRef<{
    from: Element | null;
    to: HTMLElement | null;
  } | null>(null);
  useLayoutEffect(() => {
    if (busy) return;
    const pending = restoreFocus.current;
    restoreFocus.current = null;
    if (pending && document.activeElement === pending.from) pending.to?.focus();
  });
  useEffect(() => {
    alive.current = true;
    const sync = (event: StorageEvent) => {
      if (
        viewer &&
        event.storageArea === localStorage &&
        (event.key === null || event.key === repositoriesKey(community, viewer))
      ) {
        const next = read();
        setStored(next);
        setError(next.error);
        setSaved(false);
      }
    };
    window.addEventListener("storage", sync);
    return () => {
      alive.current = false;
      window.removeEventListener("storage", sync);
    };
  }, [community, viewer, read]);
  const current = () => {
    const snapshot = communities.snapshot();
    if (
      !alive.current ||
      !viewer ||
      snapshot.viewer !== viewer ||
      !snapshot.memberships.some((entry) => entry.id === community)
    )
      throw new Error(intl.formatMessage(messages.settingsRepositoriesChanged));
    return viewer;
  };
  const save = async (path: string) => {
    if (busy) return;
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      current();
      if (!desktop)
        throw new Error(
          intl.formatMessage(messages.settingsRepositoriesDesktopOnly),
        );
      const validated = path.trim()
        ? await invoke<string>("repositories_folder_validate", { path })
        : "";
      const account = current();
      const value = saveRepositoriesFolder(community, account, validated);
      setStored({ value, error: "" });
      setDraft(null);
      setSaved(true);
    } catch (reason) {
      if (alive.current)
        setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (alive.current) {
        // Hand off before settlement can natively disable the focused action.
        // Navigation outside this form must keep its focus.
        if (input.current?.form?.contains(document.activeElement))
          input.current.focus();
        setBusy(false);
      }
    }
  };
  const pick = async () => {
    if (busy) return;
    const focused = document.activeElement;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      current();
      const path = await invoke<string | null>("workspace_pick_folder", {
        title: intl.formatMessage(messages.settingsRepositoriesPickTitle),
        start: (draft ?? stored.value) || DEFAULT_REPOSITORIES_FOLDER,
      });
      current();
      if (path) setDraft(path);
    } catch (reason) {
      if (alive.current)
        setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (alive.current) {
        restoreFocus.current = { from: focused, to: browse.current };
        setBusy(false);
      }
    }
  };
  const value = draft ?? stored.value;
  return (
    <div className="mt-section-gap">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (value.trim() !== stored.value) void save(value);
        }}
      >
        <SettingsGroup layout="form">
          <Field
            label={intl.formatMessage(messages.settingsRepositoriesFolder)}
            error={error || undefined}
            description={
              desktop
                ? intl.formatMessage(
                    messages.settingsRepositoriesDescriptionDesktop,
                  )
                : intl.formatMessage(
                    messages.settingsRepositoriesDescriptionWeb,
                  )
            }
          >
            <Input
              ref={input}
              value={value}
              readOnly={!desktop || busy}
              placeholder={intl.formatMessage(
                messages.settingsRepositoriesPlaceholder,
              )}
              maxLength={2048}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              onValueChange={(path) => {
                setDraft(path);
                setError("");
                setSaved(false);
              }}
            />
          </Field>
          {desktop && (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Button
                ref={browse}
                type="button"
                disabled={busy}
                focusableWhenDisabled={busy}
                onClick={() => void pick()}
              >
                {intl.formatMessage(messages.settingsRepositoriesChoose)}
              </Button>
              <Button
                type="button"
                variant="ghost"
                focusableWhenDisabled={busy}
                disabled={busy || (!stored.value && !draft)}
                onClick={() => void save("")}
              >
                {intl.formatMessage(messages.settingsRepositoriesRestore)}
              </Button>
              <Button
                type="button"
                focusableWhenDisabled={busy}
                disabled={busy || draft === null}
                onClick={() => {
                  setDraft(null);
                  setError("");
                  setSaved(false);
                  input.current?.focus();
                }}
              >
                {intl.formatMessage(messages.settingsRepositoriesCancel)}
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={busy}
                focusableWhenDisabled={busy}
                disabled={busy || value.trim() === stored.value}
              >
                {intl.formatMessage(messages.settingsRepositoriesSave)}
              </Button>
            </div>
          )}
          {saved && (
            <p role="status" className="m-0 text-body-sm text-muted">
              {intl.formatMessage(messages.settingsRepositoriesSaved)}
            </p>
          )}
        </SettingsGroup>
      </form>
    </div>
  );
}
