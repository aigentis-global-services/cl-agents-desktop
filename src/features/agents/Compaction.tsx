import { useEffect, useId, useRef, useState } from "react";
import { Input } from "../../shared/design-system/ui/Input";
import { InputGroup } from "../../shared/design-system/ui/InputGroup";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { compactAt, MIN_COMPACT_AT } from "./compact-at";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t, rich } from "./text";

const txt = plain(
  defineMessages({
    hint: {
      id: "agents.compaction.hint",
      defaultMessage:
        "Compacts at this many tokens, or sooner if the model's context window fills first.",
    },
    invalid: {
      id: "agents.compaction.invalid",
      defaultMessage:
        "Enter a whole number of at least {min}K, or leave it blank for the harness default.",
    },
    title: {
      id: "agents.compaction.title",
      defaultMessage: "Auto-compact at <sr>(thousands of tokens)</sr>",
    },
    unit: { id: "agents.compaction.unit", defaultMessage: "K" },
    placeholder: {
      id: "agents.compaction.placeholder",
      defaultMessage: "Harness default",
    },
  }),
);

const shown = (value: string | undefined) => {
  const tokens = compactAt(value);
  return tokens ? String(tokens / 1000) : "";
};

/** Thousands typed in the field as stored tokens: "" when blank, undefined
 * when invalid. */
const parse = (text: string) => {
  const k = text.trim();
  if (!k) return "";
  const tokens = /^\d+$/.test(k) ? String(Number(k) * 1000) : "";
  return compactAt(tokens) ? tokens : undefined;
};

const compaction = () => t(txt.hint);

const invalid = () => t(txt.invalid, { min: MIN_COMPACT_AT / 1000 });

/** When the agent's session compacts its context: a size in thousands of
 * tokens, or blank for the harness default. Only valid sizes reach
 * `onChange`; anything else keeps its error and stops its form submitting. */
export function CompactionField({
  value,
  disabled = false,
  onChange,
}: {
  value: string | undefined;
  disabled?: boolean;
  onChange(value: string): void;
}) {
  const [text, setText] = useState(shown(value));
  useEffect(() => setText(shown(value)), [value]);
  const valid = parse(text) !== undefined;
  const input = useRef<HTMLInputElement>(null);
  const error = useId();
  useEffect(() => input.current?.setCustomValidity(valid ? "" : invalid()));
  return (
    <>
      <PreferenceRow
        title={rich(txt.title, {
          sr: (chunks) => <span className="sr-only">{chunks}</span>,
        })}
        subtitle={compaction()}
        trailing={(label) => (
          <div className="w-40">
            <InputGroup
              surface="panel"
              trailing={
                text.trim() ? (
                  <span aria-hidden="true">{t(txt.unit)}</span>
                ) : undefined
              }
            >
              <Input
                {...label}
                aria-describedby={
                  valid
                    ? label["aria-describedby"]
                    : `${label["aria-describedby"] ?? ""} ${error}`.trim()
                }
                ref={input}
                aria-invalid={!valid || undefined}
                inputMode="numeric"
                placeholder={t(txt.placeholder)}
                value={text}
                disabled={disabled}
                onChange={(event) => {
                  setText(event.target.value);
                  const tokens = parse(event.target.value);
                  if (tokens !== undefined) onChange(tokens);
                }}
                onBlur={() => valid && setText(shown(value))}
              />
            </InputGroup>
          </div>
        )}
      />
      {!valid && (
        <p id={error} role="alert" className="colmenis-field-error">
          {invalid()}
        </p>
      )}
    </>
  );
}
