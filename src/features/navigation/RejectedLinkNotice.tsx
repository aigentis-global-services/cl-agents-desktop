import { useSyncExternalStore } from "react";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import type { RejectedLinks } from "./deep-links";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    title: {
      id: "navigation.rejectedLink.title",
      defaultMessage: "This link doesn’t work",
    },
    description: {
      id: "navigation.rejectedLink.description",
      defaultMessage:
        "It may be incomplete or out of date. Ask whoever shared it for a new link.",
    },
  }),
);

/** Explains why an incoming link opened Inbox instead of its destination. */
export function RejectedLinkNotice({ links }: { links: RejectedLinks }) {
  const id = useSyncExternalStore(
    links.subscribe,
    links.snapshot,
    links.snapshot,
  );
  return id === undefined ? null : (
    <ToastNotice
      key={id}
      title={activeIntl().formatMessage(copy.title)}
      description={activeIntl().formatMessage(copy.description)}
      tone="warning"
      timeout={8000}
      onDismiss={() => links.clear(id)}
    />
  );
}
