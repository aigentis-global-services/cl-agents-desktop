import { useState, useSyncExternalStore } from "react";
import { TelescopeIcon } from "../../shared/design-system/icons/index";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { FieldButton } from "../../shared/design-system/ui/FieldButton";
import {
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRoot,
  MenuTrigger,
} from "../../shared/design-system/ui/Menu";
import { StatusExpiration } from "../../features/user-status/StatusExpiration";
import { statusDeadline } from "../../features/user-status/status-duration";
import {
  type FocusLength,
  focusLengthOptions,
  type Preferences,
} from "./preferences";
import type { Focus } from "./state";
import styles from "./Focus.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";
import { formatDate } from "../../i18n/format";

const messages = plain(
  defineMessages({
    custom: { id: "focus.durationCustom", defaultMessage: "Custom" },
    until: {
      id: "focus.focusingUntil",
      defaultMessage: "Focusing until {time}",
    },
    end: { id: "focus.end", defaultMessage: "End" },
    title: { id: "focus.title", defaultMessage: "Focus" },
    close: { id: "focus.close", defaultMessage: "Close Focus" },
    soloOnly: {
      id: "focus.soloOnly",
      defaultMessage: "Only Solo chats show and alert you until Focus ends.",
    },
    endFocus: { id: "focus.endFocus", defaultMessage: "End focus" },
    startFocus: { id: "focus.startFocus", defaultMessage: "Start focus" },
    duration: { id: "focus.duration", defaultMessage: "Duration" },
    durationNamed: {
      id: "focus.durationNamed",
      defaultMessage: "Duration: {label}",
    },
    focusEnd: { id: "focus.focusEnd", defaultMessage: "Focus end" },
  }),
);

const focusDurations = (): readonly (readonly [Duration, string])[] => [
  ...focusLengthOptions(),
  ["custom", activeIntl().formatMessage(messages.custom)],
];
type Duration = FocusLength | "custom";
/** Start Focus for a preset; the shortcut and the dialog share it. */
export function startFocus(focus: Focus, length: FocusLength) {
  focus.start(statusDeadline(length, Math.floor(Date.now() / 1000)));
}

export function useFocus(focus: Focus) {
  return useSyncExternalStore(focus.subscribe, focus.snapshot);
}

/** "3:30 PM" today, otherwise "Tue 3:30 PM". */
export function focusUntilLabel(until: number, now = new Date()) {
  const date = new Date(until * 1000);
  const time = formatDate(date, { hour: "numeric", minute: "2-digit" });
  return date.toDateString() === now.toDateString()
    ? time
    : `${formatDate(date, { weekday: "short" })} ${time}`;
}

/** Sidebar banner while Focus is on: until when, and End. */
export function FocusBanner({ focus }: { focus: Focus }) {
  const { until } = useFocus(focus);
  if (until === undefined) return null;
  return (
    <div className={styles.banner}>
      <span className={`${styles.label} text-label-sm`}>
        <TelescopeIcon size={16} aria-hidden="true" />
        {activeIntl().formatMessage(messages.until, {
          time: focusUntilLabel(until),
        })}
      </span>
      <Button size="sm" variant="ghost" onClick={focus.end}>
        {activeIntl().formatMessage(messages.end)}
      </Button>
    </div>
  );
}

/** The profile-menu action: start Focus for a duration, or end it early. */
export function FocusDialog({
  open,
  onOpenChange,
  focus,
  preferences,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  focus: Focus;
  preferences: Preferences;
}) {
  const state = useFocus(focus);
  // Each opening starts from the default in Settings.
  const [duration, setDuration] = useState<Duration>(
    () => preferences.snapshot().length,
  );
  const [custom, setCustom] = useState(() => {
    const date = new Date(Date.now() + 3600_000);
    date.setMinutes(date.getMinutes() < 30 ? 30 : 60, 0, 0);
    return date;
  });
  const [error, setError] = useState("");
  const close = () => onOpenChange(false);
  const on = state.until !== undefined;
  const start = () => {
    try {
      if (duration === "custom")
        focus.start(Math.floor(custom.getTime() / 1000));
      else startFocus(focus, duration);
      close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };
  const durationLabel =
    focusDurations().find(([value]) => value === duration)?.[1] ?? "";
  return (
    <Dialog
      size="compact"
      open={open}
      onOpenChange={onOpenChange}
      title={activeIntl().formatMessage(messages.title)}
      closeLabel={activeIntl().formatMessage(messages.close)}
      description={
        on
          ? activeIntl().formatMessage(messages.until, {
              time: focusUntilLabel(state.until as number),
            })
          : activeIntl().formatMessage(messages.soloOnly)
      }
      actions={
        on ? (
          <Button
            variant="prominent"
            onClick={() => {
              focus.end();
              close();
            }}
          >
            {activeIntl().formatMessage(messages.endFocus)}
          </Button>
        ) : (
          <Button variant="prominent" onClick={start}>
            {activeIntl().formatMessage(messages.startFocus)}
          </Button>
        )
      }
    >
      {!on && (
        <div className={styles.fields}>
          <div className={styles.section}>
            <span className="text-label-sm text-subtle">
              {activeIntl().formatMessage(messages.duration)}
            </span>
            <MenuRoot>
              <MenuTrigger
                aria-label={activeIntl().formatMessage(messages.durationNamed, {
                  label: durationLabel,
                })}
                render={<FieldButton />}
              >
                {durationLabel}
              </MenuTrigger>
              <MenuPopup align="end">
                <MenuRadioGroup
                  value={duration}
                  onValueChange={(value) => {
                    setDuration(value as Duration);
                    setError("");
                  }}
                  aria-label={activeIntl().formatMessage(messages.duration)}
                >
                  {focusDurations().map(([value, label]) => (
                    <MenuRadioItem key={value} value={value} closeOnClick>
                      {label}
                    </MenuRadioItem>
                  ))}
                </MenuRadioGroup>
              </MenuPopup>
            </MenuRoot>
          </div>
          {duration === "custom" && (
            <StatusExpiration
              label={activeIntl().formatMessage(messages.focusEnd)}
              value={custom}
              disabled={false}
              onChange={(next) => {
                setCustom(next);
                setError("");
              }}
            />
          )}
        </div>
      )}
      {(error || state.error) && (
        <p role="alert" className="text-body-sm text-danger">
          {error || state.error}
        </p>
      )}
    </Dialog>
  );
}
