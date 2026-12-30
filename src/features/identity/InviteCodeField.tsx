import { useState } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    code: { id: "onboarding.invite.code", defaultMessage: "Invite code" },
    joining: { id: "onboarding.invite.joining", defaultMessage: "Joining…" },
    join: { id: "onboarding.invite.join", defaultMessage: "Join" },
  }),
);

/**
 * The invite page's code field with its Join button. A refusal shows under
 * the field until the code is edited; the typed code is kept either way.
 */
export function InviteCodeField({
  error,
  busy,
  pending,
  onSubmit,
}: {
  /** Why the relay refused the last code. */
  error?: string | undefined;
  /** Something on the page is in flight: nothing can be submitted. */
  busy: boolean;
  /** This field's own claim is the one in flight. */
  pending: boolean;
  onSubmit: (code: string) => void;
}) {
  const intl = activeIntl();
  const [code, setCode] = useState("");
  const [edited, setEdited] = useState(false);
  const shown = edited ? undefined : error;
  const value = code.trim();
  const submit = () => {
    if (!value || busy) return;
    setEdited(false);
    onSubmit(value);
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-col gap-12">
        <div className="min-w-0 flex-1">
          <Field
            label={intl.formatMessage(messages.code)}
            error={shown}
            disabled={busy}
          >
            <Input
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={256}
              value={code}
              disabled={busy}
              onChange={(event) => {
                setCode(event.target.value);
                setEdited(true);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing)
                  return;
                event.preventDefault();
                submit();
              }}
            />
          </Field>
        </div>
        <Button
          size="lg"
          variant="prominent"
          disabled={busy || !value}
          onClick={submit}
        >
          {intl.formatMessage(pending ? messages.joining : messages.join)}
        </Button>
      </div>
    </div>
  );
}
