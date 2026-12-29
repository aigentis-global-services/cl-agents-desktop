import { useId, useRef, useState, type RefObject } from "react";
import { Dialog, type DialogProps } from "../../shared/design-system/ui/Dialog";
import { Button } from "../../shared/design-system/ui/Button";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import type { ComposerInputElement, ComposerLinkEdit } from "./composer-dom";
import { Combobox } from "../../shared/design-system/ui/Combobox";
import { composerLinkUrl } from "./composer-link";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    invalidUrl: {
      id: "messages.linkDialog.invalidUrl",
      defaultMessage: "Use an HTTP(S) URL or a valid colmenis:// link.",
    },
    oneLine: {
      id: "messages.linkDialog.oneLine",
      defaultMessage: "Link text must stay on one line.",
    },
    changedLimit: {
      id: "messages.linkDialog.changedLimit",
      defaultMessage:
        "The draft changed or this link exceeds the {limit} limit. Close and try again.",
    },
    edit: { id: "messages.linkDialog.edit", defaultMessage: "Edit link" },
    add: { id: "messages.linkDialog.add", defaultMessage: "Add link" },
    changed: {
      id: "messages.linkDialog.changed",
      defaultMessage: "The draft changed. Close and try again.",
    },
    remove: { id: "messages.linkDialog.remove", defaultMessage: "Remove link" },
    cancel: { id: "messages.linkDialog.cancel", defaultMessage: "Cancel" },
    save: { id: "messages.linkDialog.save", defaultMessage: "Save" },
    destination: {
      id: "messages.linkDialog.destination",
      defaultMessage: "Link destination",
    },
    browse: {
      id: "messages.linkDialog.browse",
      defaultMessage: "Browse destinations",
    },
    search: {
      id: "messages.linkDialog.search",
      defaultMessage: "Search destinations…",
    },
    empty: {
      id: "messages.linkDialog.empty",
      defaultMessage: "No destinations match.",
    },
    text: { id: "messages.linkDialog.text", defaultMessage: "Text" },
    url: { id: "messages.linkDialog.url", defaultMessage: "URL" },
  }),
);

export function ComposerLinkDialog({
  edit,
  input,
  finalFocus = input,
  disabled,
  close,
  destinations,
  limitLabel = "message",
}: {
  destinations?: readonly { label: string; href: string }[] | undefined;
  limitLabel?: string;
  edit: ComposerLinkEdit;
  input: RefObject<ComposerInputElement | null>;
  finalFocus?: DialogProps["finalFocus"];
  disabled: boolean;
  close(): void;
}) {
  const formId = useId();
  const textInput = useRef<HTMLInputElement>(null);
  const urlInput = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(edit.text);
  const [url, setUrl] = useState(edit.href);
  const [error, setError] = useState("");
  const save = () => {
    if (disabled) return;
    const href = composerLinkUrl(url);
    if (!href) {
      setError(activeIntl().formatMessage(uiText.invalidUrl));
      return;
    }
    if (/[\r\n]/.test(text)) {
      setError(activeIntl().formatMessage(uiText.oneLine));
      return;
    }
    if (!edit.save(text, href)) {
      setError(
        activeIntl().formatMessage(uiText.changedLimit, { limit: limitLabel }),
      );
      return;
    }
    close();
  };
  return (
    <Dialog
      size="compact"
      open
      dismissOnOutsideClick={false}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={
        edit.existing
          ? activeIntl().formatMessage(uiText.edit)
          : activeIntl().formatMessage(uiText.add)
      }
      initialFocus={edit.text ? urlInput : textInput}
      finalFocus={finalFocus}
      actions={
        <>
          {edit.existing && (
            <Button
              disabled={disabled}
              onClick={() => {
                if (edit.remove()) close();
                else setError(activeIntl().formatMessage(uiText.changed));
              }}
            >
              {activeIntl().formatMessage(uiText.remove)}
            </Button>
          )}
          <Button onClick={close}>
            {activeIntl().formatMessage(uiText.cancel)}
          </Button>
          <Button
            variant="prominent"
            type="submit"
            form={formId}
            disabled={disabled || !url.trim()}
          >
            {activeIntl().formatMessage(uiText.save)}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          save();
        }}
      >
        {destinations && (
          <Combobox.Root<{ label: string; href: string }>
            items={[...destinations]}
            itemToStringLabel={(item) => item.label}
            itemToStringValue={(item) => item.href}
            onValueChange={(item) => {
              if (!item) return;
              setUrl(item.href);
              if (!text.trim()) setText(item.label);
              setError("");
            }}
          >
            <Combobox.Control
              label={activeIntl().formatMessage(uiText.destination)}
              triggerLabel={activeIntl().formatMessage(uiText.browse)}
              placeholder={activeIntl().formatMessage(uiText.search)}
            />
            <Combobox.Popup empty={activeIntl().formatMessage(uiText.empty)}>
              <Combobox.List>
                {(item) => (
                  <Combobox.Item key={item.href} value={item}>
                    {item.label}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Root>
        )}
        <Field label={activeIntl().formatMessage(uiText.text)}>
          <Input
            ref={textInput}
            value={text}
            onValueChange={setText}
            disabled={disabled}
            autoComplete="off"
          />
        </Field>
        <Field
          label={activeIntl().formatMessage(uiText.url)}
          error={error || undefined}
        >
          <Input
            ref={urlInput}
            value={url}
            onValueChange={(value) => {
              setUrl(value);
              setError("");
            }}
            disabled={disabled}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </Field>
      </form>
    </Dialog>
  );
}
