import { Radio, RadioGroup } from "./RadioGroup";
import { Field } from "./Field";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const copy = plain(
  defineMessages({
    colorMode: { id: "common.theme.colorMode", defaultMessage: "Color mode" },
    system: { id: "common.theme.system", defaultMessage: "System" },
    light: { id: "common.theme.light", defaultMessage: "Light" },
    dark: { id: "common.theme.dark", defaultMessage: "Dark" },
  }),
);

export type ThemeMode = "system" | "light" | "dark";

// The `.light`/`.dark` class rebinds accent roles, so previews follow the
// selected accent in each mode without carrying their own choice.
function Preview({ tone }: { tone: "light" | "dark" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 80 56"
      className={`colmenis-theme-preview ${tone}`}
      data-tone={tone}
    >
      <rect
        width="80"
        height="56"
        rx="8"
        className="colmenis-theme-preview-backdrop"
      />
      <rect
        x="5"
        y="5"
        width="70"
        height="46"
        rx="5"
        className="colmenis-theme-preview-panel"
      />
      <path d="M23 5v46" className="colmenis-theme-preview-divider" />
      {/* The selected sidebar destination takes its mode's accent color. */}
      <path d="M10 13h7" className="colmenis-theme-preview-selected" />
      <path
        d="M10 18h5M29 17h30M29 22h24M29 27h32"
        className="colmenis-theme-preview-lines"
      />
      <rect
        x="45"
        y="10"
        width="23"
        height="5"
        rx="2.5"
        className="colmenis-theme-preview-message"
      />
      <rect
        x="49"
        y="32"
        width="19"
        height="5"
        rx="2.5"
        className="colmenis-theme-preview-message"
      />
      <rect
        x="29"
        y="41"
        width="39"
        height="6"
        rx="3"
        className="colmenis-theme-preview-composer"
      />
    </svg>
  );
}

/** Visual choices retain the shared radio group's keyboard and label behavior. */
export function ThemePicker({
  value,
  onValueChange,
}: {
  value: ThemeMode;
  onValueChange: (value: ThemeMode) => void;
}) {
  return (
    <div data-colmenis-ui="" className="colmenis-theme-picker">
      <Field
        label={activeIntl().formatMessage(copy.colorMode)}
        labelVisibility="hidden"
        nativeLabel={false}
      >
        <RadioGroup
          aria-label={activeIntl().formatMessage(copy.colorMode)}
          value={value}
          onValueChange={onValueChange}
        >
          {(["system", "light", "dark"] as const).map((mode) => (
            <Radio
              key={mode}
              value={mode}
              label={
                <span className="colmenis-theme-choice">
                  <span
                    className="colmenis-theme-thumbnail"
                    data-mode={mode}
                    aria-hidden="true"
                  >
                    {mode !== "dark" && <Preview tone="light" />}
                    {mode !== "light" && <Preview tone="dark" />}
                  </span>
                  <span className="sr-only">
                    {mode === "system"
                      ? activeIntl().formatMessage(copy.system)
                      : mode === "light"
                        ? activeIntl().formatMessage(copy.light)
                        : activeIntl().formatMessage(copy.dark)}
                  </span>
                </span>
              }
            />
          ))}
        </RadioGroup>
      </Field>
    </div>
  );
}
