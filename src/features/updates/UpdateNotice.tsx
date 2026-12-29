import { useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import type { Updates } from "./updates";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    checking: {
      id: "updates.notice.checking",
      defaultMessage: "Checking for updates...",
    },
    preparing: {
      id: "updates.notice.preparing",
      defaultMessage: "Preparing update...",
    },
    downloading: {
      id: "updates.notice.downloading",
      defaultMessage: "Downloading update...",
    },
    upToDate: {
      id: "updates.notice.upToDate",
      defaultMessage: "You're on the latest version.",
    },
    unavailable: {
      id: "updates.notice.unavailable",
      defaultMessage:
        "Automatic updates aren't available on this build. Download the latest release manually.",
    },
    failed: { id: "updates.notice.failed", defaultMessage: "Update failed" },
    title: { id: "updates.notice.title", defaultMessage: "Software Updates" },
    dismiss: {
      id: "updates.notice.dismiss",
      defaultMessage: "Dismiss update notification",
    },
    retry: { id: "updates.notice.retry", defaultMessage: "Retry" },
  }),
);

/** Reports a failed install and its retry outside Settings; the top-bar action offers ready updates. */
export function UpdateNotice({ updates }: { updates: Updates }) {
  const status = useSyncExternalStore(
    updates.subscribe,
    updates.snapshot,
    updates.snapshot,
  );
  const inline = useSyncExternalStore(
    updates.subscribe,
    updates.inlineVisible,
    updates.inlineVisible,
  );
  const recovery = useSyncExternalStore(
    updates.subscribe,
    updates.noticeRecovery,
    updates.noticeRecovery,
  );
  if (!recovery || inline) return null;
  const intl = activeIntl();
  const { state } = status;
  const descriptions = {
    idle: "",
    ready: "",
    installing: "",
    checking: intl.formatMessage(messages.checking),
    available: intl.formatMessage(messages.preparing),
    downloading: intl.formatMessage(messages.downloading),
    "up-to-date": intl.formatMessage(messages.upToDate),
    unavailable: intl.formatMessage(messages.unavailable),
    error: "",
  };
  return (
    <ToastNotice
      title={intl.formatMessage(
        state === "error" ? messages.failed : messages.title,
      )}
      description={
        status.state === "error" ? status.message : descriptions[state]
      }
      tone={state === "error" ? "error" : "info"}
      onDismiss={updates.dismissNotice}
      closeLabel={intl.formatMessage(messages.dismiss)}
    >
      <Button
        type="button"
        size="sm"
        loading={["checking", "available", "downloading"].includes(state)}
        onClick={() => void updates.checkForUpdate()}
      >
        {intl.formatMessage(messages.retry)}
      </Button>
    </ToastNotice>
  );
}
