import { useRef, useState } from "react";
import { ArrowsOutIcon } from "../../shared/design-system/icons";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Chart } from "./Chart";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    expand: { id: "charts.expand", defaultMessage: "Expand chart" },
    title: { id: "charts.title", defaultMessage: "Chart" },
    close: { id: "charts.close", defaultMessage: "Close chart" },
  }),
);

/** Opens a chart at full size. The host's copy button copies its fenced JSON. */
export function ChartExpand({ code }: { code: string }) {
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
      >
        <Chart code={code} expanded />
      </Dialog>
    </>
  );
}
