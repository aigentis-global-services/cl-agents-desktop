import { useState } from "react";
import { writeClipboardText } from "../../shared/clipboard";
import { CopyIcon } from "../../shared/design-system/icons/index";
import { Button } from "../../shared/design-system/ui/Button";
import { WireframePanel } from "./Wireframe";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    heading: {
      id: "onboarding.publicKey.heading",
      defaultMessage: "Your public key (npub)",
    },
    copyNpub: {
      id: "onboarding.publicKey.copyNpub",
      defaultMessage: "Copy npub",
    },
    copied: {
      id: "onboarding.publicKey.copied",
      defaultMessage: "Public key copied.",
    },
    copyFailed: {
      id: "onboarding.publicKey.copyFailed",
      defaultMessage: "Could not copy. Select the key above to copy it.",
    },
    copy: { id: "onboarding.publicKey.copy", defaultMessage: "Copy" },
    safe: {
      id: "onboarding.publicKey.safe",
      defaultMessage: "This is your public identity — it’s safe to share.",
    },
  }),
);

/**
 * A full npub — never hex or an abbreviation — with Copy and inline copy
 * feedback, for first-run pages that render outside ToastProvider. The
 * Profile panel's public-key recipe.
 */
export function PublicKeyPanel({
  publicKey,
  heading,
}: {
  publicKey: string;
  heading?: string;
}) {
  const intl = activeIntl();
  const [copyStatus, setCopyStatus] = useState("");
  return (
    <WireframePanel>
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-body text-subtle">
          {heading ?? intl.formatMessage(messages.heading)}
        </h2>
        <Button
          size="sm"
          variant="ghost"
          aria-label={intl.formatMessage(messages.copyNpub)}
          onClick={() => {
            setCopyStatus("");
            writeClipboardText(publicKey).then(
              () => setCopyStatus(intl.formatMessage(messages.copied)),
              () => setCopyStatus(intl.formatMessage(messages.copyFailed)),
            );
          }}
        >
          <CopyIcon size={16} aria-hidden="true" />
          {intl.formatMessage(messages.copy)}
        </Button>
      </div>
      <code className="block select-text break-all font-mono text-mono">
        {publicKey}
      </code>
      <p className="m-0 text-body-sm text-subtle">
        {intl.formatMessage(messages.safe)}
      </p>
      <span role="status" className="text-body-sm text-subtle">
        {copyStatus}
      </span>
    </WireframePanel>
  );
}
