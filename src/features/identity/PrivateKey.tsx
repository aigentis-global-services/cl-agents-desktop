import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { Input } from "../../shared/design-system/ui/Input";
import { FieldButton } from "../../shared/design-system/ui/FieldButton";
import { InputGroup } from "../../shared/design-system/ui/InputGroup";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import {
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRoot,
  MenuTrigger,
} from "../../shared/design-system/ui/Menu";
import { CaretDownIcon } from "../../shared/design-system/icons";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import type { Identity } from "./service";
import { writeClipboardSecret } from "../../shared/clipboard";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    copiedMessage: {
      id: "onboarding.privateKey.copiedMessage",
      defaultMessage:
        "Private key copied. Paste it somewhere safe now: Colmenis tries to clear it from your clipboard in a minute.",
    },
    copyFailed: {
      id: "onboarding.privateKey.copyFailed",
      defaultMessage:
        "Couldn’t copy your private key. Reveal it to copy manually, or retry.",
    },
    revealFailed: {
      id: "onboarding.privateKey.revealFailed",
      defaultMessage:
        "Couldn’t reveal your private key. Retry when secure storage is available.",
    },
    label: {
      id: "onboarding.privateKey.label",
      defaultMessage: "Private key (nsec)",
    },
    actions: {
      id: "onboarding.privateKey.actions",
      defaultMessage: "Private key actions",
    },
    menuTitle: {
      id: "onboarding.privateKey.menuTitle",
      defaultMessage: "Private key",
    },
    copyKey: {
      id: "onboarding.privateKey.copyKey",
      defaultMessage: "Copy private key",
    },
    copy: { id: "onboarding.privateKey.copy", defaultMessage: "Copy" },
    hideKey: {
      id: "onboarding.privateKey.hideKey",
      defaultMessage: "Hide private key",
    },
    revealKey: {
      id: "onboarding.privateKey.revealKey",
      defaultMessage: "Reveal private key",
    },
    hide: { id: "onboarding.privateKey.hide", defaultMessage: "Hide" },
    reveal: { id: "onboarding.privateKey.reveal", defaultMessage: "Reveal" },
    cancel: { id: "onboarding.privateKey.cancel", defaultMessage: "Cancel" },
    warning: {
      id: "onboarding.privateKey.warning",
      defaultMessage: "Anyone with this key can act as you. Never share it.",
    },
    toastTitle: {
      id: "onboarding.privateKey.toastTitle",
      defaultMessage: "Private key copied",
    },
    toastDescription: {
      id: "onboarding.privateKey.toastDescription",
      defaultMessage:
        "Paste it somewhere safe now: Colmenis tries to clear it from your clipboard in a minute.",
    },
  }),
);

// Mount only while Profile is active. Late native results must never repopulate a hidden key.
export function PrivateKey({
  identity,
  onInteraction,
  children,
  presentation = "default",
}: {
  identity: Identity;
  /** Called once the key was revealed or copied, e.g. to gate Sign out. */
  onInteraction?: () => void;
  presentation?: "default" | "magnetic";
  /** Place the existing field and controls without moving key access or state. */
  children?: (parts: {
    input: ReactNode;
    warning: ReactNode;
    actions: ReactNode;
    feedback: ReactNode;
  }) => ReactNode;
}) {
  const intl = activeIntl();
  const warningId = useId();
  const fieldRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const focusReveal = useRef(false);
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);
  useLayoutEffect(() => {
    // A late reveal replaces the trigger after the menu already returned focus.
    if (
      secret &&
      focusReveal.current &&
      document.activeElement === document.body
    )
      fieldRef.current?.focus();
    focusReveal.current = false;
  }, [secret]);
  useEffect(() => {
    const clear = () => {
      generation.current++;
      setSecret("");
      setBusy(false);
      setMessage("");
    };
    const visibility = () => {
      if (document.hidden) clear();
    };
    const blur = (event: FocusEvent) => {
      // Focus returning from a menu stays inside this document.
      if (
        event.relatedTarget instanceof Node &&
        document.contains(event.relatedTarget)
      )
        return;
      clear();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", blur);
    return () => {
      generation.current++;
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", blur);
    };
  }, []);
  function hide() {
    generation.current++;
    setSecret("");
    setBusy(false);
    setMessage("");
  }
  async function access(copy: boolean) {
    const current = ++generation.current;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const value = secret || (await identity.exportKey());
      if (current !== generation.current) return;
      if (copy) {
        await writeClipboardSecret(value);
        if (current === generation.current)
          setMessage(intl.formatMessage(messages.copiedMessage));
      } else {
        focusReveal.current =
          presentation === "magnetic" &&
          document.activeElement === triggerRef.current;
        setSecret(value);
      }
      if (current === generation.current) onInteraction?.();
    } catch {
      if (current === generation.current) {
        setFailed(true);
        setMessage(
          copy
            ? intl.formatMessage(messages.copyFailed)
            : intl.formatMessage(messages.revealFailed),
        );
      }
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }
  const preventEdit = (event: SyntheticEvent) => event.preventDefault();
  const field = (
    <Input
      ref={fieldRef}
      id="identity-private-key"
      aria-label={intl.formatMessage(messages.label)}
      aria-describedby={warningId}
      readOnly={presentation !== "magnetic" || !secret}
      aria-readonly="true"
      spellCheck={false}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      onBeforeInput={preventEdit}
      onPaste={preventEdit}
      onCut={preventEdit}
      onDrop={preventEdit}
      onValueChange={() => undefined}
      value={secret || "••••••••••••••••"}
      onFocus={(event) => {
        if (secret && presentation === "default") event.currentTarget.select();
      }}
    />
  );
  const input =
    presentation === "magnetic" ? (
      <MenuRoot>
        {!secret ? (
          <MenuTrigger
            render={
              <FieldButton
                ref={triggerRef}
                appearance="masked"
                prefix="nsec"
                aria-label={intl.formatMessage(messages.actions)}
                aria-describedby={warningId}
              />
            }
          >
            <span aria-hidden="true">••••••••••••••••</span>
          </MenuTrigger>
        ) : (
          <InputGroup
            trailing={
              <MenuTrigger
                render={
                  <IconButton
                    ref={triggerRef}
                    type="button"
                    aria-label={intl.formatMessage(messages.actions)}
                    icon={<CaretDownIcon aria-hidden="true" />}
                  />
                }
              />
            }
          >
            {field}
          </InputGroup>
        )}
        <MenuPopup
          align="end"
          size="compact"
          finalFocus={secret ? fieldRef : triggerRef}
        >
          <MenuGroup>
            <MenuGroupLabel>
              {intl.formatMessage(messages.menuTitle)}
            </MenuGroupLabel>
            <MenuItem
              aria-label={intl.formatMessage(messages.copyKey)}
              disabled={busy}
              onClick={() => void access(true)}
            >
              {intl.formatMessage(messages.copy)}
            </MenuItem>
            <MenuItem
              aria-label={intl.formatMessage(
                secret ? messages.hideKey : messages.revealKey,
              )}
              disabled={busy && !secret}
              onClick={() => (secret ? hide() : void access(false))}
            >
              {intl.formatMessage(secret ? messages.hide : messages.reveal)}
            </MenuItem>
            {busy && (
              <MenuItem onClick={hide}>
                {intl.formatMessage(messages.cancel)}
              </MenuItem>
            )}
          </MenuGroup>
        </MenuPopup>
      </MenuRoot>
    ) : (
      field
    );
  const warning = (
    <p id={warningId} className="text-body-sm text-muted">
      {intl.formatMessage(messages.warning)}
    </p>
  );
  const actions =
    presentation === "magnetic" ? null : (
      <div className="mt-3 flex flex-wrap gap-3">
        <Button
          type="button"
          aria-label={intl.formatMessage(
            secret ? messages.hideKey : messages.revealKey,
          )}
          disabled={busy && !secret}
          onClick={() => (secret ? hide() : void access(false))}
        >
          {intl.formatMessage(secret ? messages.hideKey : messages.revealKey)}
        </Button>
        <Button
          type="button"
          aria-label={intl.formatMessage(messages.copyKey)}
          disabled={busy}
          onClick={() => void access(true)}
        >
          {intl.formatMessage(messages.copyKey)}
        </Button>
        {busy && (
          <Button type="button" onClick={hide}>
            {intl.formatMessage(messages.cancel)}
          </Button>
        )}
      </div>
    );
  const feedback = message ? (
    presentation === "magnetic" && !failed ? (
      <ToastNotice
        title={intl.formatMessage(messages.toastTitle)}
        description={intl.formatMessage(messages.toastDescription)}
        tone="success"
        timeout={5000}
        onDismiss={() => setMessage("")}
      />
    ) : (
      <p role={failed ? "alert" : "status"}>{message}</p>
    )
  ) : null;
  if (children) return children({ input, warning, actions, feedback });
  return (
    <div>
      <label
        className="mb-2 block text-label-sm"
        htmlFor="identity-private-key"
      >
        {intl.formatMessage(messages.label)}
      </label>
      {warning}
      {input}
      {actions}
      {feedback}
    </div>
  );
}
