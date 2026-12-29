import { useState } from "react";
import { activeIntl } from "../../i18n/intl";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ArrowsOutIcon,
  MinusIcon,
  XIcon,
} from "../../shared/design-system/icons";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";

const copy = plain(
  defineMessages({
    failed: {
      id: "shell.window.failed",
      defaultMessage: "Window action failed. Try again.",
    },
    controls: {
      id: "shell.window.controls",
      defaultMessage: "Window controls",
    },
    minimize: {
      id: "shell.window.minimize",
      defaultMessage: "Minimize window",
    },
    maximize: {
      id: "shell.window.maximize",
      defaultMessage: "Maximize or restore window",
    },
    close: { id: "shell.window.close", defaultMessage: "Close window" },
  }),
);

declare global {
  interface Window {
    /** Native document-start policy; absent in browser previews. */
    __COLMENIS_WINDOW_CONTROLS__?: { minimize: boolean; maximize: boolean };
  }
}

export function hasIntegratedWindowControls() {
  return isTauri() && /^(Linux|Win)/i.test(navigator.platform);
}

/** App-owned chrome shared by the shell and pre-identity screen. */
export function WindowControls() {
  const [error, setError] = useState<string>();
  if (!hasIntegratedWindowControls()) return null;
  const run = async (action: () => Promise<void>) => {
    setError(undefined);
    try {
      await action();
    } catch {
      setError(activeIntl().formatMessage(copy.failed));
    }
  };
  return (
    <fieldset
      className="flex shrink-0 items-center gap-1"
      aria-label={activeIntl().formatMessage(copy.controls)}
    >
      {error && (
        <span role="alert" className="text-body-sm">
          {error}
        </span>
      )}
      {window.__COLMENIS_WINDOW_CONTROLS__?.minimize !== false && (
        <IconButton
          hint="familiar"
          aria-label={activeIntl().formatMessage(copy.minimize)}
          title={activeIntl().formatMessage(copy.minimize)}
          size="toolbar"
          icon={<MinusIcon size={16} />}
          onClick={() => void run(() => getCurrentWindow().minimize())}
        />
      )}
      {window.__COLMENIS_WINDOW_CONTROLS__?.maximize !== false && (
        <IconButton
          hint="familiar"
          aria-label={activeIntl().formatMessage(copy.maximize)}
          title={activeIntl().formatMessage(copy.maximize)}
          size="toolbar"
          icon={<ArrowsOutIcon size={16} />}
          onClick={() => void run(() => getCurrentWindow().toggleMaximize())}
        />
      )}
      <IconButton
        hint="familiar"
        aria-label={activeIntl().formatMessage(copy.close)}
        title={activeIntl().formatMessage(copy.close)}
        size="toolbar"
        icon={<XIcon size={16} />}
        onClick={() => void run(() => getCurrentWindow().close())}
      />
    </fieldset>
  );
}
