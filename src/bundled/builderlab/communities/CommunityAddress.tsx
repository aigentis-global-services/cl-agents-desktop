import { useEffect, useId, useState, type ReactNode } from "react";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import {
  CheckCircleIcon,
  XCircleIcon,
} from "../../../shared/design-system/icons/index";
import { Button } from "../../../shared/design-system/ui/Button";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { InputGroup } from "../../../shared/design-system/ui/InputGroup";
import type { Ref } from "react";
import { HOST_SUFFIX, VALID_NAME } from "./api";

const messages = defineMessages({
  label: {
    id: "communities.address.label",
    defaultMessage: "Community address",
  },
  invalid: {
    id: "communities.address.invalid",
    defaultMessage: "Use lowercase letters, numbers, and single hyphens.",
  },
  taken: {
    id: "communities.address.taken",
    defaultMessage: "That address is already taken.",
  },
  placeholder: {
    id: "communities.address.placeholder",
    defaultMessage: "north-star",
  },
  checkAgain: {
    id: "communities.address.checkAgain",
    defaultMessage: "Check again",
  },
  checking: {
    id: "communities.address.checking",
    defaultMessage: "Checking availability…",
  },
  available: {
    id: "communities.address.available",
    defaultMessage: "That address is available.",
  },
});

/**
 * A hosted community address being chosen, and whether Builderlab has it free:
 * `null` while checking. Settings' Create a community and first run's create
 * step share it; each owns its heading, quota copy and submit.
 */
export type CommunityAddress = Readonly<{
  name: string;
  setName(name: string): void;
  enabled: boolean;
  /** The longest address label accepted. */
  maxLength: number;
  valid: boolean;
  available: boolean | null;
  failed: string;
  retry(): void;
  /** The address may be created now. */
  ready: boolean;
}>;

/** Checks a paused, valid address so the result is ready before Create. */
export function useCommunityAddress(
  availability: (name: string) => Promise<boolean>,
  enabled: boolean,
  /** 63 for a host label; an organization's community slug allows 32. */
  maxLength = 63,
): CommunityAddress {
  const [name, setName] = useState("");
  const [available, setAvailable] = useState<boolean | null>(null);
  const [failed, setFailed] = useState("");
  const [attempt, setAttempt] = useState(0);
  const valid = name.length <= maxLength && VALID_NAME.test(name);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt re-runs the same check on retry.
  useEffect(() => {
    setAvailable(null);
    setFailed("");
    if (!enabled || !valid) return;
    let current = true;
    const timer = setTimeout(() => {
      void availability(name)
        .then((free) => current && setAvailable(free))
        .catch(
          (reason) =>
            current &&
            setFailed(
              reason instanceof Error ? reason.message : String(reason),
            ),
        );
    }, 500);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [availability, enabled, name, valid, attempt]);
  return {
    name,
    setName,
    enabled,
    maxLength,
    valid,
    available,
    failed,
    retry: () => setAttempt((count) => count + 1),
    ready: enabled && valid && available === true,
  };
}

/**
 * The address field with its fixed suffix, and the availability check's
 * status or failure; a create's `refusal` of this address replaces both.
 * `suffix` null shows none (an organization's community host is
 * `<organization>-<slug>.<suffix>`, which `available` names instead).
 */
export function CommunityAddressField({
  address,
  busy,
  refusal,
  inputRef,
  suffix = `.${HOST_SUFFIX}`,
  available: availableText,
}: {
  address: CommunityAddress;
  busy: boolean;
  refusal?: string | undefined;
  inputRef?: Ref<HTMLInputElement>;
  suffix?: string | null;
  /** Replaces "That address is available." */
  available?: ReactNode;
}) {
  const intl = activeIntl();
  const suffixId = useId();
  const { name, enabled, valid, available, failed } = address;
  return (
    <>
      <Field
        label={intl.formatMessage(messages.label)}
        labelVisibility="hidden"
        invalid={Boolean(name) && !valid}
        error={
          name && !valid ? (
            intl.formatMessage(messages.invalid)
          ) : available === false ? (
            <span className="inline-flex items-center gap-1.5">
              <XCircleIcon size={16} aria-hidden="true" />
              {intl.formatMessage(messages.taken)}
            </span>
          ) : undefined
        }
      >
        <InputGroup wrap>
          <Input
            ref={inputRef}
            textSize="large"
            autoComplete="off"
            spellCheck={false}
            maxLength={address.maxLength}
            placeholder={intl.formatMessage(messages.placeholder)}
            aria-describedby={suffix === null ? undefined : suffixId}
            disabled={!enabled || busy}
            value={name}
            onValueChange={(value) =>
              address.setName(value.trim().toLowerCase())
            }
          />
          {suffix !== null && (
            <span
              id={suffixId}
              className="min-w-0 wrap-anywhere text-body-lg text-primary"
            >
              {suffix}
            </span>
          )}
        </InputGroup>
      </Field>
      {refusal ? (
        <p role="alert" className="m-0 break-words text-body-sm text-danger">
          {refusal}
        </p>
      ) : valid && enabled && failed ? (
        <div role="alert" className="text-body-sm">
          <p className="error m-0 break-words">{failed}</p>
          <div className="mt-2">
            <Button onClick={address.retry}>
              {intl.formatMessage(messages.checkAgain)}
            </Button>
          </div>
        </div>
      ) : (
        <p
          role="status"
          className={
            valid && enabled && available !== false
              ? `m-0 flex items-center gap-1.5 text-body-sm ${available ? "text-success" : "text-muted"}`
              : "sr-only"
          }
        >
          {valid && enabled ? (
            available === null ? (
              intl.formatMessage(messages.checking)
            ) : available ? (
              <>
                <CheckCircleIcon size={16} aria-hidden="true" />
                {availableText ?? intl.formatMessage(messages.available)}
              </>
            ) : null
          ) : null}
        </p>
      )}
    </>
  );
}
