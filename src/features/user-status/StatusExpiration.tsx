import { Popover } from "@base-ui/react/popover";
import { useState } from "react";
import { Calendar } from "../../shared/design-system/ui/Calendar";
import { FieldButton } from "../../shared/design-system/ui/FieldButton";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
} from "../../shared/design-system/ui/Menu";
import styles from "./Status.module.css";
import { formatDate } from "../../i18n/format";
import { activeLanguage } from "../../i18n/locale";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    label: {
      id: "status.expiration.label",
      defaultMessage: "Status expiration",
    },
    until: { id: "status.expiration.until", defaultMessage: "Until" },
    dateLabel: { id: "status.expiration.date", defaultMessage: "{label} date" },
    timeLabel: { id: "status.expiration.time", defaultMessage: "{label} time" },
    chooseDate: {
      id: "status.expiration.chooseDate",
      defaultMessage: "Choose expiration date",
    },
    expirationTime: {
      id: "status.expiration.expirationTime",
      defaultMessage: "Expiration time",
    },
  }),
);

/** Half-hour choices. English keeps its 12-hour "9:30 AM"; Spanish follows its locale. */
const timeOptions = () =>
  Array.from({ length: 48 }, (_, index) => {
    const hour = Math.floor(index / 2);
    const minute = index % 2 ? "30" : "00";
    return {
      value: `${hour.toString().padStart(2, "0")}:${minute}`,
      label:
        activeLanguage() === "es"
          ? formatDate(new Date(2000, 0, 1, hour, Number(minute)), {
              hour: "numeric",
              minute: "2-digit",
            })
          : `${hour % 12 || 12}:${minute} ${hour < 12 ? "AM" : "PM"}`,
    };
  });

export function StatusExpiration({
  value,
  onChange,
  disabled,
  label = activeIntl().formatMessage(copy.label),
}: {
  value: Date;
  onChange(value: Date): void;
  disabled: boolean;
  /** Names the date and time controls, e.g. "Focus end". */
  label?: string;
}) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const time = `${value.getHours().toString().padStart(2, "0")}:${value.getMinutes().toString().padStart(2, "0")}`;
  return (
    <div className={styles.expiration}>
      <span className="text-label-sm text-subtle">
        {activeIntl().formatMessage(copy.until)}
      </span>
      <div className={styles.expirationFields}>
        <Popover.Root open={calendarOpen} onOpenChange={setCalendarOpen}>
          <Popover.Trigger
            disabled={disabled}
            render={
              <FieldButton
                aria-label={activeIntl().formatMessage(copy.dateLabel, {
                  label,
                })}
              />
            }
          >
            {formatDate(value, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              sideOffset={4}
              align="start"
              collisionPadding={16}
              className={styles.calendarPositioner}
            >
              <Popover.Popup
                className={styles.calendarPopup}
                aria-label={activeIntl().formatMessage(copy.chooseDate)}
              >
                <Calendar
                  mode="single"
                  required
                  autoFocus
                  selected={value}
                  defaultMonth={value}
                  disabled={{ before: today }}
                  onSelect={(day) => {
                    const next = new Date(day);
                    next.setHours(
                      value.getHours(),
                      value.getMinutes(),
                      value.getSeconds(),
                      0,
                    );
                    onChange(next);
                    setCalendarOpen(false);
                  }}
                />
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
        <MenuRoot>
          <MenuTrigger
            disabled={disabled}
            render={
              <FieldButton
                aria-label={activeIntl().formatMessage(copy.timeLabel, {
                  label,
                })}
              />
            }
          >
            {timeOptions().find((option) => option.value === time)?.label ??
              formatDate(value, {
                hour: "numeric",
                minute: "2-digit",
              })}
          </MenuTrigger>
          <MenuPopup align="end" data-status-menu>
            <div className={styles.timeOptions}>
              <MenuRadioGroup
                value={time}
                aria-label={activeIntl().formatMessage(copy.expirationTime)}
                onValueChange={(timeValue) => {
                  const hour = Number(timeValue.slice(0, 2));
                  const minute = Number(timeValue.slice(3));
                  const next = new Date(value);
                  next.setHours(hour, minute, 0, 0);
                  onChange(next);
                }}
              >
                {timeOptions().map((option) => (
                  <MenuRadioItem
                    key={option.value}
                    value={option.value}
                    closeOnClick
                  >
                    {option.label}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </div>
          </MenuPopup>
        </MenuRoot>
      </div>
    </div>
  );
}
