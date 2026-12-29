import { npubEncode } from "nostr-tools/nip19";
import { useId, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "../design-system/icons";
import { IconButton } from "../design-system/ui/IconButton";
import { useToastNotification } from "../design-system/ui/Toast";
import { Avatar } from "../design-system/ui/Avatar";
import { ChoiceRow } from "../design-system/ui/ChoiceRow";
import { PreviewCard } from "../design-system/ui/PreviewCard";
import { formatPublicKey } from "./public-key";
import { writeClipboardText } from "../clipboard";
import { useCopyFeedback } from "../CopyFeedback";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const labels = plain(
  defineMessages({
    hint: {
      id: "common.identity.hint",
      defaultMessage:
        "Identity preview opens on focus. When open, press Tab to reach Copy npub, or Escape to dismiss the preview.",
    },
    identity: {
      id: "common.identity.named",
      defaultMessage: "{name} identity",
    },
    preview: {
      id: "common.identity.preview",
      defaultMessage: "Preview {name} identity",
    },
    agent: { id: "common.identity.agent", defaultMessage: "Agent" },
    agentDot: { id: "common.identity.agentDot", defaultMessage: "Agent · " },
    person: { id: "common.identity.person", defaultMessage: "Person" },
    copy: { id: "common.identity.copy", defaultMessage: "Copy npub" },
    copyFailed: {
      id: "common.identity.copyFailed",
      defaultMessage: "Couldn’t copy npub. Select the text to copy it.",
    },
  }),
);

/** Shared identity presentation. The caller retains selection and action behavior. */
export function IdentityRow({
  pubkey,
  name,
  picture,
  isAgent = false,
  keyLabel = formatPublicKey(pubkey),
  detail,
}: {
  pubkey: string;
  name: string;
  picture?: string | undefined;
  isAgent?: boolean | undefined;
  keyLabel?: string | undefined;
  detail?: string | undefined;
}) {
  const previewId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const notify = useToastNotification();
  const { copied, copy, status } = useCopyFeedback();
  const npub = npubEncode(pubkey);
  const content = (
    <span ref={anchor} className="inline-flex max-w-full align-middle">
      <ChoiceRow
        leading={
          <Avatar
            alt=""
            fallback={name}
            src={picture}
            size="small"
            shape={isAgent ? "squircle" : "circle"}
          />
        }
        label={<span className="block truncate text-body-sm">{name}</span>}
        description={
          <span className="block truncate text-caption">
            {isAgent ? activeIntl().formatMessage(labels.agentDot) : ""}
            {keyLabel}
            {detail ? ` · ${detail}` : ""}
          </span>
        }
      />
    </span>
  );
  return (
    <>
      <span id={descriptionId} className="sr-only">
        {activeIntl().formatMessage(labels.hint)}
      </span>
      <PreviewCard
        id={previewId}
        open={open}
        onOpenChange={setOpen}
        side="top"
        anchor={anchor}
        actionRef={copyButton}
        aria-label={activeIntl().formatMessage(labels.identity, { name })}
        trigger={
          <button
            type="button"
            className="flex min-w-0 flex-1 text-left"
            aria-label={activeIntl().formatMessage(labels.preview, { name })}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? previewId : undefined}
            aria-describedby={descriptionId}
            aria-details={open ? previewId : undefined}
            onClick={() => setOpen(true)}
          >
            {content}
          </button>
        }
      >
        <div className="flex min-w-0 items-center gap-3">
          <Avatar
            alt=""
            fallback={name}
            src={picture}
            size="large"
            shape={isAgent ? "squircle" : "circle"}
          />
          <div className="min-w-0">
            <div className="text-label wrap-anywhere">{name}</div>
            <div className="text-body-sm text-subtle">
              {isAgent
                ? activeIntl().formatMessage(labels.agent)
                : activeIntl().formatMessage(labels.person)}
              {detail ? ` · ${detail}` : ""}
            </div>
          </div>
        </div>
        <div className="mt-2 flex min-w-0 items-start gap-1">
          <span className="min-w-0 flex-1 text-mono-sm break-all select-text">
            {npub}
          </span>
          <IconButton
            ref={copyButton}
            size="xs"
            variant="ghost"
            aria-label={activeIntl().formatMessage(labels.copy)}
            icon={
              copied ? (
                <CheckIcon size={16} aria-hidden="true" />
              ) : (
                <CopyIcon size={16} aria-hidden="true" />
              )
            }
            onClick={() => {
              void copy(() => writeClipboardText(npub)).then((result) => {
                if (result === "failed")
                  notify(
                    activeIntl().formatMessage(labels.copyFailed),
                    "error",
                  );
              });
            }}
          />
          {status}
        </div>
      </PreviewCard>
    </>
  );
}
