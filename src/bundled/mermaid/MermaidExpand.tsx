import { useRef, useState } from "react";
import { ArrowsOutIcon, CopyIcon } from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { MermaidDiagram } from "./MermaidDiagram";
import { writeClipboardText } from "../../shared/clipboard";
import { CopyLabel, useCopyFeedback } from "../../shared/CopyFeedback";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    expand: { id: "charts.mermaidExpand", defaultMessage: "Expand diagram" },
    title: { id: "charts.mermaidTitle", defaultMessage: "Mermaid diagram" },
    close: { id: "charts.mermaidClose", defaultMessage: "Close diagram" },
    copy: { id: "charts.mermaidCopyCode", defaultMessage: "Copy code" },
  }),
);

/** Opens a complex diagram at full size, with its source a click away. */
export function MermaidExpand({ code }: { code: string }) {
  const [open, setOpen] = useState(false);
  const expand = useRef<HTMLButtonElement>(null);
  return (
    <>
      <IconButton
        hint="familiar"
        ref={expand}
        aria-label={activeIntl().formatMessage(messages.expand)}
        title={activeIntl().formatMessage(messages.expand)}
        icon={<ArrowsOutIcon />}
        onClick={() => setOpen(true)}
      />
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={activeIntl().formatMessage(messages.title)}
        size="expanded"
        closeLabel={activeIntl().formatMessage(messages.close)}
        finalFocus={expand}
        leadingActions={<CopyCode code={code} />}
      >
        <MermaidDiagram code={code} expanded />
      </Dialog>
    </>
  );
}

/** The dialog's Copy code button, which shows its own result. It mounts with
 * the dialog, so a refusal it is still showing does not outlast a close. */
function CopyCode({ code }: { code: string }) {
  const [copying, setCopying] = useState(false);
  const { copied, failed, copy, status } = useCopyFeedback({
    reportsRefusal: true,
  });
  return (
    <>
      <Button
        aria-label={activeIntl().formatMessage(messages.copy)}
        disabled={copying}
        focusableWhenDisabled
        onClick={() => {
          setCopying(true);
          void copy(() => writeClipboardText(code)).then(() =>
            setCopying(false),
          );
        }}
      >
        <CopyLabel
          label={activeIntl().formatMessage(messages.copy)}
          icon={<CopyIcon size={16} aria-hidden="true" />}
          copied={copied}
          failed={failed}
        />
      </Button>
      {status}
    </>
  );
}
