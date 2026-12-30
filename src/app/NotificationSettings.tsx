import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";
import { ToastNotice } from "../shared/design-system/ui/Toast";
import { SwitchPreferenceRow } from "../shared/design-system/ui/SwitchPreferenceRow";
import { Button } from "../shared/design-system/ui/Button";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { Select } from "../shared/design-system/ui/Select";
import { UnreadIndicatorSettings } from "./UnreadIndicatorSettings";
import { usePermissionCheck } from "./usePermissionCheck";
import { useActiveLocale } from "../i18n/locale";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import type { NotificationsService } from "../features/notifications/service";
import type { NotificationCategory } from "../features/notifications/preferences";
import {
  CATEGORY_SOUND_LABELS,
  RECOMMENDED_SOUND_BY_CATEGORY,
  SOUND_NAMES,
  type SoundName,
  type NotificationSoundPlayback,
  createNotificationSoundPlayback,
} from "../features/notifications/sound";
import styles from "./NotificationSettings.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsNotificationsSilent: {
      id: "settings.notifications.silent",
      defaultMessage: "Silent",
    },
    settingsNotificationsRecommended: {
      id: "settings.notifications.recommended",
      defaultMessage: "{name} rec.",
    },
    settingsNotificationsDevPaused: {
      id: "settings.notifications.devPaused",
      defaultMessage:
        "Notifications are paused by your local development setting. Remove COLMENIS_DEV_NOTIFICATIONS=0 from .env.local and restart the dev server to resume normal behavior. Your saved alert choices are unchanged.",
    },
    settingsNotificationsWaiting: {
      id: "settings.notifications.waiting",
      defaultMessage: "Waiting for system permission…",
    },
    settingsNotificationsDenied: {
      id: "settings.notifications.denied",
      defaultMessage:
        "Notifications are off. Turn them on in your browser or system settings.",
    },
    settingsNotificationsUnsupported: {
      id: "settings.notifications.unsupported",
      defaultMessage: "This build can’t show system notifications.",
    },
    settingsNotificationsAllowPrompt: {
      id: "settings.notifications.allowPrompt",
      defaultMessage: "Allow notifications to receive alerts.",
    },
    settingsNotificationsTitle: {
      id: "settings.notifications.title",
      defaultMessage: "Notifications",
    },
    settingsNotificationsNotifyAbout: {
      id: "settings.notifications.notifyAbout",
      defaultMessage: "Notify me about",
    },
    settingsNotificationsDeliveryLabel: {
      id: "settings.notifications.deliveryLabel",
      defaultMessage: "Desktop delivery",
    },
    settingsNotificationsDelivery: {
      id: "settings.notifications.delivery",
      defaultMessage: "Delivery",
    },
    settingsNotificationsDesktopAlerts: {
      id: "settings.notifications.desktopAlerts",
      defaultMessage: "Desktop alerts",
    },
    settingsNotificationsAllow: {
      id: "settings.notifications.allow",
      defaultMessage: "Allow notifications",
    },
    settingsNotificationsCheck: {
      id: "settings.notifications.check",
      defaultMessage: "Check permission",
    },
    settingsNotificationsViewing: {
      id: "settings.notifications.viewing",
      defaultMessage: "Notify while viewing",
    },
    settingsNotificationsViewingDescription: {
      id: "settings.notifications.viewingDescription",
      defaultMessage:
        "Include direct messages in the conversation you’re viewing.",
    },
    settingsNotificationsSound: {
      id: "settings.notifications.sound",
      defaultMessage: "Sound",
    },
    settingsNotificationsSoundDescription: {
      id: "settings.notifications.soundDescription",
      defaultMessage: "Choose a sound to preview it.",
    },
    settingsNotificationsUnsaved: {
      id: "settings.notifications.unsaved",
      defaultMessage: "Notification choices weren’t saved",
    },
    settingsNotificationsRetry: {
      id: "settings.notifications.retry",
      defaultMessage: "Retry saving choices",
    },
    settingsNotificationsReload: {
      id: "settings.notifications.reload",
      defaultMessage: "Reload saved choices",
    },
    settingsNotificationsSendFailed: {
      id: "settings.notifications.sendFailed",
      defaultMessage: "Colmenis couldn’t send the notification",
    },
  }),
);

// Reference row order: direct messages, mentions, thread replies.
const SOUND_ROWS: readonly NotificationCategory[] = [
  "direct",
  "mention",
  "thread",
  "agent",
];

function AlertSoundRow({
  category,
  value,
  disabled,
  onChange,
}: {
  category: NotificationCategory;
  value: SoundName;
  disabled: boolean;
  onChange: (next: SoundName) => void;
}) {
  const intl = activeIntl();
  const recommended = RECOMMENDED_SOUND_BY_CATEGORY[category];

  const names = [
    "silent",
    recommended,
    ...SOUND_NAMES.filter((name) => name !== recommended).sort(),
  ];
  return (
    <PreferenceRow
      title={CATEGORY_SOUND_LABELS[category]}
      disabled={disabled}
      trailing={
        <Select
          label={CATEGORY_SOUND_LABELS[category]}
          variant="compact"
          disabled={disabled}
          value={value}
          valueLabel={
            value === "silent"
              ? intl.formatMessage(messages.settingsNotificationsSilent)
              : value
          }
          groups={[
            {
              label: "",
              options: names.map((name) => ({
                value: name,
                label:
                  name === "silent"
                    ? intl.formatMessage(messages.settingsNotificationsSilent)
                    : name === recommended
                      ? intl.formatMessage(
                          messages.settingsNotificationsRecommended,
                          { name },
                        )
                      : name,
              })),
            },
          ]}
          onValueChange={(next) => onChange(next as SoundName)}
        />
      }
    />
  );
}

export function NotificationSettings({
  notifications,
  active = true,
}: {
  notifications: NotificationsService;
  active?: boolean;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const state = useSyncExternalStore(
    notifications.subscribe,
    notifications.snapshot,
  );
  const { preferences, permission } = state;
  // Only a read: the one automatic system prompt belongs to entering the app
  // and to a window focus, never to this button.
  const [checking, checkPermission] = usePermissionCheck(() =>
    notifications.refreshPermission({ ask: false }),
  );
  const preview = useRef<{
    category: NotificationCategory;
    name: SoundName;
  } | null>(null);
  const previewAudio = useRef<NotificationSoundPlayback | null>(null);
  const stopPreview = useCallback((owner?: NotificationSoundPlayback) => {
    const audio = previewAudio.current;
    if (owner && audio !== owner) return;
    previewAudio.current = null;
    audio?.stop();
    preview.current = null;
  }, []);
  const previewSound = useCallback(
    (category: NotificationCategory, name: SoundName) => {
      stopPreview();
      const audio = createNotificationSoundPlayback(name);
      if (!audio) return;
      previewAudio.current = audio;
      preview.current = { category, name };
      void audio.finished.then(() => stopPreview(audio));
    },
    [stopPreview],
  );
  useEffect(() => () => stopPreview(), [stopPreview]);
  useEffect(() => {
    if (
      preview.current &&
      (!active ||
        !preferences.enabled ||
        !preferences.sound ||
        preferences.categories[preview.current.category] === false ||
        preferences.sounds[preview.current.category] !== preview.current.name)
    )
      stopPreview();
  }, [active, preferences, stopPreview]);
  const desktopAlertsEnabled = !state.developmentPaused && preferences.enabled;
  const permissionStatus = state.developmentPaused
    ? intl.formatMessage(messages.settingsNotificationsDevPaused)
    : state.requesting
      ? intl.formatMessage(messages.settingsNotificationsWaiting)
      : permission === "denied"
        ? intl.formatMessage(messages.settingsNotificationsDenied)
        : permission === "unsupported"
          ? intl.formatMessage(messages.settingsNotificationsUnsupported)
          : permission === "default"
            ? intl.formatMessage(messages.settingsNotificationsAllowPrompt)
            : null;
  return (
    <section
      className={styles.root}
      aria-labelledby="notification-settings-title"
    >
      <Header
        id="notification-settings-title"
        title={intl.formatMessage(messages.settingsNotificationsTitle)}
      />
      <div className="grid grid-cols-1 gap-section-gap">
        <section aria-labelledby="notification-categories-title">
          <InlineHeader
            id="notification-categories-title"
            title={intl.formatMessage(
              messages.settingsNotificationsNotifyAbout,
            )}
          />
          <SettingsGroup>
            {state.categories.map(({ key, label }) => (
              <SwitchPreferenceRow
                key={key}
                label={label}
                checked={preferences.categories[key] !== false}
                onCheckedChange={(enabled) =>
                  notifications.updatePreferences({
                    categories: { ...preferences.categories, [key]: enabled },
                  })
                }
              />
            ))}
          </SettingsGroup>
        </section>
        <section
          id="setting-delivery"
          aria-label={intl.formatMessage(
            messages.settingsNotificationsDeliveryLabel,
          )}
        >
          <InlineHeader
            title={intl.formatMessage(messages.settingsNotificationsDelivery)}
          />
          <SettingsGroup>
            <SwitchPreferenceRow
              label={intl.formatMessage(
                messages.settingsNotificationsDesktopAlerts,
              )}
              checked={desktopAlertsEnabled}
              disabled={state.developmentPaused}
              onCheckedChange={(enabled) =>
                notifications.updatePreferences({ enabled })
              }
            />
            {(desktopAlertsEnabled || state.developmentPaused) &&
              (permissionStatus ||
                (!state.systemManaged && !state.developmentPaused)) && (
                <div
                  className={styles.permission}
                  data-warning={
                    state.developmentPaused ||
                    permission === "denied" ||
                    permission === "default" ||
                    permission === "unsupported" ||
                    undefined
                  }
                >
                  {permissionStatus && (
                    <p role="status" className="text-body-sm">
                      {permissionStatus}
                    </p>
                  )}
                  {!state.systemManaged && !state.developmentPaused && (
                    <div className={styles.actions}>
                      {permission === "default" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="link"
                          disabled={state.requesting}
                          onClick={() => void notifications.requestPermission()}
                        >
                          {intl.formatMessage(
                            messages.settingsNotificationsAllow,
                          )}
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="link"
                        disabled={state.requesting}
                        loading={checking}
                        onClick={checkPermission}
                      >
                        {intl.formatMessage(
                          messages.settingsNotificationsCheck,
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            {desktopAlertsEnabled && (
              <div className={styles.nestedPreferences}>
                <SwitchPreferenceRow
                  id="setting-viewing"
                  label={intl.formatMessage(
                    messages.settingsNotificationsViewing,
                  )}
                  description={intl.formatMessage(
                    messages.settingsNotificationsViewingDescription,
                  )}
                  checked={preferences.notifyWhileViewing}
                  onCheckedChange={(notifyWhileViewing) =>
                    notifications.updatePreferences({ notifyWhileViewing })
                  }
                />
                <SwitchPreferenceRow
                  id="setting-sound"
                  label={intl.formatMessage(
                    messages.settingsNotificationsSound,
                  )}
                  description={intl.formatMessage(
                    messages.settingsNotificationsSoundDescription,
                  )}
                  checked={preferences.sound}
                  onCheckedChange={(sound) =>
                    notifications.updatePreferences({ sound })
                  }
                />
                {preferences.sound && (
                  <div className={styles.soundRows}>
                    {SOUND_ROWS.map((category) => (
                      <AlertSoundRow
                        key={category}
                        category={category}
                        disabled={preferences.categories[category] === false}
                        value={preferences.sounds[category]}
                        onChange={(next) => {
                          if (next === preferences.sounds[category]) return;
                          notifications.updatePreferences({
                            sounds: {
                              ...preferences.sounds,
                              [category]: next,
                            },
                          });
                          previewSound(category, next);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </SettingsGroup>
        </section>
        <UnreadIndicatorSettings
          indicator={notifications.indicator}
          active={active}
        />
        {active && state.preferencesError && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsNotificationsUnsaved)}
            description={state.preferencesError}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => notifications.updatePreferences({})}
            >
              {intl.formatMessage(messages.settingsNotificationsRetry)}
            </Button>{" "}
            <Button
              type="button"
              size="sm"
              onClick={() => notifications.reloadPreferences()}
            >
              {intl.formatMessage(messages.settingsNotificationsReload)}
            </Button>
          </ToastNotice>
        )}
        {active && state.error && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsNotificationsSendFailed)}
            description={state.error}
          />
        )}
      </div>
    </section>
  );
}
