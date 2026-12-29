import { useSyncExternalStore } from "react";
import { Header } from "../../shared/design-system/ui/Header";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { Select } from "../../shared/design-system/ui/Select";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import {
  type FocusLength,
  type FocusPreferences,
  focusLengthOptions,
  type Preferences,
} from "./preferences";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    settings: { id: "focus.settings", defaultMessage: "Focus settings" },
    title: { id: "focus.title", defaultMessage: "Focus" },
    length: { id: "focus.defaultLength", defaultMessage: "Default length" },
    hint: {
      id: "focus.defaultLengthHint",
      defaultMessage:
        "Used by the Focus shortcut, ⌥F by default, and selected when you open Focus from the profile menu.",
    },
  }),
);

function Choice<T extends string>({
  title,
  subtitle,
  value,
  options,
  onChange,
}: {
  title: string;
  subtitle: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange(value: T): void;
}) {
  return (
    <PreferenceRow
      title={title}
      subtitle={subtitle}
      trailing={
        <Select
          label={title}
          variant="compact"
          value={value}
          groups={[
            {
              label: "",
              options: options.map(([value, label]) => ({ value, label })),
            },
          ]}
          onValueChange={(next) => onChange(next as T)}
        />
      }
    />
  );
}

/** Focus's defaults in Settings → Plugins. */
export function FocusSettings({
  preferences,
  active,
}: {
  preferences: Preferences;
  active(): boolean;
}) {
  const current = useSyncExternalStore(
    preferences.subscribe,
    preferences.snapshot,
  );
  const error = useSyncExternalStore(preferences.subscribe, preferences.error);
  const set = (change: Partial<FocusPreferences>) => {
    if (active()) preferences.set(change);
  };
  return (
    <section aria-label={activeIntl().formatMessage(messages.settings)}>
      <Header title={activeIntl().formatMessage(messages.title)} />
      <SettingsGroup>
        <Choice<FocusLength>
          title={activeIntl().formatMessage(messages.length)}
          subtitle={activeIntl().formatMessage(messages.hint)}
          value={current.length}
          options={focusLengthOptions()}
          onChange={(length) => set({ length })}
        />
      </SettingsGroup>
      {error && (
        <p role="alert" className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
