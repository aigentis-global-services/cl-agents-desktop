import { Field } from "../../shared/design-system/ui/Field";
import { Textarea } from "../../shared/design-system/ui/Textarea";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    example: {
      id: "agents.instructions.example",
      defaultMessage: "Help me plan my week and prioritize tasks.",
    },
    label: { id: "agents.instructions.label", defaultMessage: "Instructions" },
  }),
);

export function AgentInstructions({
  value,
  disabled,
  onChange,
  description,
  creation = false,
}: {
  value: string;
  disabled: boolean;
  onChange(value: string): void;
  description?: string | undefined;
  creation?: boolean;
}) {
  return (
    <Field label={t(txt.label)} description={description} optional={creation}>
      <Textarea
        appearance="outlined"
        rows={creation ? 4 : 8}
        value={value}
        disabled={disabled}
        placeholder={t(txt.example)}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}
