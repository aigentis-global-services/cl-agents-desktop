import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { InlineHeader } from "../shared/design-system/ui/Header";
import { ToastNotice } from "../shared/design-system/ui/Toast";
import { useSyncExternalStore } from "react";
import type { UnreadIndicator } from "../features/notifications/indicator";
import { Button } from "../shared/design-system/ui/Button";
import { usePermissionCheck } from "./usePermissionCheck";
import { useActiveLocale } from "../i18n/locale";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsUnreadIndicatorTitle: {
      id: "settings.unreadIndicator.title",
      defaultMessage: "Dock unread badge",
    },
    settingsUnreadIndicatorUnavailable: {
      id: "settings.unreadIndicator.unavailable",
      defaultMessage:
        "Dock badges require a bundled macOS app and aren’t available from the development server.",
    },
    settingsUnreadIndicatorAbout: {
      id: "settings.unreadIndicator.about",
      defaultMessage:
        "Shows a dot for unread activity in the selected community. It doesn’t show a message count.",
    },
    settingsUnreadIndicatorWaiting: {
      id: "settings.unreadIndicator.waiting",
      defaultMessage: "Waiting for system permission…",
    },
    settingsUnreadIndicatorDefault: {
      id: "settings.unreadIndicator.default",
      defaultMessage: "Allow notifications and badges to show the unread dot.",
    },
    settingsUnreadIndicatorSetup: {
      id: "settings.unreadIndicator.setup",
      defaultMessage: "Set up Dock badges to show the unread dot.",
    },
    settingsUnreadIndicatorEnabled: {
      id: "settings.unreadIndicator.enabled",
      defaultMessage: "Colmenis can show Dock badges.",
    },
    settingsUnreadIndicatorDisabled: {
      id: "settings.unreadIndicator.disabled",
      defaultMessage:
        "Dock badges are off. Turn them on in macOS System Settings.",
    },
    settingsUnreadIndicatorDenied: {
      id: "settings.unreadIndicator.denied",
      defaultMessage:
        "Notifications are off. Turn them on in macOS System Settings.",
    },
    settingsUnreadIndicatorSetupButton: {
      id: "settings.unreadIndicator.setupButton",
      defaultMessage: "Set up Dock badges",
    },
    settingsUnreadIndicatorAllowButton: {
      id: "settings.unreadIndicator.allowButton",
      defaultMessage: "Allow notifications and badges",
    },
    settingsUnreadIndicatorCheck: {
      id: "settings.unreadIndicator.check",
      defaultMessage: "Check Dock permission",
    },
    settingsUnreadIndicatorErrorTitle: {
      id: "settings.unreadIndicator.errorTitle",
      defaultMessage: "Dock badge unavailable",
    },
  }),
);

export function UnreadIndicatorSettings({
  indicator,
  active = true,
}: {
  indicator: UnreadIndicator;
  active?: boolean;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const state = useSyncExternalStore(indicator.subscribe, indicator.snapshot);
  const [checking, checkPermission] = usePermissionCheck(indicator.refresh);
  if (!indicator.available) return null;
  return (
    <div className="space-y-3">
      <InlineHeader
        title={intl.formatMessage(messages.settingsUnreadIndicatorTitle)}
      />
      <SettingsGroup layout="form">
        <p className="text-body-sm text-subtle">
          {state.permission === "unavailable"
            ? intl.formatMessage(messages.settingsUnreadIndicatorUnavailable)
            : intl.formatMessage(messages.settingsUnreadIndicatorAbout)}
        </p>
        {state.permission !== "unavailable" && (
          <p role="status" className="text-body-sm text-muted">
            {state.requesting
              ? intl.formatMessage(messages.settingsUnreadIndicatorWaiting)
              : {
                  default: intl.formatMessage(
                    messages.settingsUnreadIndicatorDefault,
                  ),
                  setup: intl.formatMessage(
                    messages.settingsUnreadIndicatorSetup,
                  ),
                  enabled: intl.formatMessage(
                    messages.settingsUnreadIndicatorEnabled,
                  ),
                  disabled: intl.formatMessage(
                    messages.settingsUnreadIndicatorDisabled,
                  ),
                  denied: intl.formatMessage(
                    messages.settingsUnreadIndicatorDenied,
                  ),
                }[state.permission]}
          </p>
        )}
        {state.permission !== "unavailable" && (
          <div className="flex flex-wrap gap-2">
            {(state.permission === "default" ||
              state.permission === "setup") && (
              <Button
                type="button"
                disabled={state.requesting}
                onClick={() => void indicator.request()}
              >
                {state.permission === "setup"
                  ? intl.formatMessage(
                      messages.settingsUnreadIndicatorSetupButton,
                    )
                  : intl.formatMessage(
                      messages.settingsUnreadIndicatorAllowButton,
                    )}
              </Button>
            )}
            <Button
              type="button"
              disabled={state.requesting}
              loading={checking}
              onClick={checkPermission}
            >
              {intl.formatMessage(messages.settingsUnreadIndicatorCheck)}
            </Button>
          </div>
        )}
      </SettingsGroup>
      {active && state.error && (
        <ToastNotice
          title={intl.formatMessage(messages.settingsUnreadIndicatorErrorTitle)}
          description={state.error}
        />
      )}
    </div>
  );
}
