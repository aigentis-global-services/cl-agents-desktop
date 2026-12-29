import { Button } from "../shared/design-system/ui/Button";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: {
      id: "app.recovery.title",
      defaultMessage: "Couldn’t open Colmenis",
    },
    intro: {
      id: "app.recovery.intro",
      defaultMessage: "Colmenis couldn’t read its plugin configuration.",
    },
    details: { id: "app.recovery.details", defaultMessage: "Error details" },
    retry: { id: "app.recovery.retry", defaultMessage: "Try again" },
    resetNote: {
      id: "app.recovery.resetNote",
      defaultMessage:
        "Resetting saves a backup and restores bundled defaults. Installed plugin files remain on disk and can be reinstalled.",
    },
    reset: {
      id: "app.recovery.reset",
      defaultMessage: "Back up & reset settings",
    },
    restart: {
      id: "app.recovery.restart",
      defaultMessage:
        "If retrying does not help, restart Colmenis. Share the error details with the Colmenis team if it still cannot open.",
    },
  }),
);

// FOUNDATION: Recovery must remain usable without executing any plugin.
import { useSyncExternalStore } from "react";
import type { PluginManager } from "../plugins/manager";

export function RecoveryScreen({ plugins }: { plugins: PluginManager }) {
  const intl = activeIntl();
  const { configuration, busy, error } = useSyncExternalStore(
    plugins.subscribe,
    plugins.snapshot,
  );
  if (configuration.status !== "recovery") return null;
  const { reason, canReset } = configuration;
  return (
    <section className="rounded-3xl border border-line bg-surface p-8 shadow-surface">
      <h1>{intl.formatMessage(messages.title)}</h1>
      <p>{intl.formatMessage(messages.intro)}</p>
      <details>
        <summary>{intl.formatMessage(messages.details)}</summary>
        <p>{reason}</p>
      </details>
      <Button type="button" disabled={busy} onClick={plugins.retry}>
        {intl.formatMessage(messages.retry)}
      </Button>
      {canReset ? (
        <>
          <p>{intl.formatMessage(messages.resetNote)}</p>
          <Button
            variant="destructive"
            type="button"
            disabled={busy}
            onClick={plugins.recover}
          >
            {intl.formatMessage(messages.reset)}
          </Button>
        </>
      ) : (
        <p>{intl.formatMessage(messages.restart)}</p>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
