import { useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { DownloadIcon } from "../../shared/design-system/icons";
import type { Updates } from "./updates";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    ready: {
      id: "updates.action.ready",
      defaultMessage: "Update ready. Restart Colmenis to install",
    },
    updating: {
      id: "updates.action.updating",
      defaultMessage: "Updating Colmenis",
    },
    update: { id: "updates.action.update", defaultMessage: "Update" },
  }),
);

/** Top-bar restart action, shown while a downloaded update is ready or installing. */
export function UpdateAction({ updates }: { updates: Updates }) {
  const { state } = useSyncExternalStore(
    updates.subscribe,
    updates.snapshot,
    updates.snapshot,
  );
  if (state !== "ready" && state !== "installing") return null;
  const intl = activeIntl();
  const label = intl.formatMessage(
    state === "ready" ? messages.ready : messages.updating,
  );
  return (
    <Button
      type="button"
      size="sm"
      variant="prominent"
      aria-label={label}
      title={label}
      loading={state === "installing"}
      onClick={() => void updates.installAndRelaunch()}
    >
      <DownloadIcon size={16} />
      {intl.formatMessage(messages.update)}
    </Button>
  );
}
