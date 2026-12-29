import type { RefObject } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { CircleIcon } from "../../shared/design-system/icons";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuGroup,
  MenuGroupLabel,
  MenuSeparator,
} from "../../shared/design-system/ui/Menu";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    attention: { id: "watching.attention", defaultMessage: "Attention" },
    active: { id: "watching.active", defaultMessage: "Active" },
    paused: { id: "watching.paused", defaultMessage: "Paused" },
    pause: { id: "watching.pause", defaultMessage: "Pause" },
    resume: { id: "watching.resume", defaultMessage: "Resume" },
    delete: { id: "watching.delete", defaultMessage: "Delete" },
    statusFor: {
      id: "watching.attentionStatusFor",
      defaultMessage: "Attention status for {name}",
    },
  }),
);

export function AttentionStatus({
  name,
  heading = activeIntl().formatMessage(messages.attention),
  active,
  pending,
  onChange,
  onDelete,
  triggerRef,
  returnFocus,
  popupRef,
  deleteConfirms = false,
  label = activeIntl().formatMessage(messages.statusFor, { name }),
}: {
  name: string;
  heading?: string;
  popupRef?: RefObject<HTMLDivElement | null>;
  deleteConfirms?: boolean;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  returnFocus?: RefObject<HTMLElement | null>;
  label?: string;
  onDelete?(): void;
  active: boolean;
  pending: boolean;
  onChange(active: boolean): void;
}) {
  return (
    <MenuRoot>
      <MenuTrigger
        render={
          <Button
            ref={triggerRef}
            variant="subtle"
            size="xs"
            aria-label={label}
          >
            <CircleIcon
              data-accent={active ? "citrus" : undefined}
              data-color-mode={active ? "light" : undefined}
              size={12}
              fill="currentColor"
              strokeWidth={0}
              aria-hidden="true"
              style={{
                color: active
                  ? "var(--affordance-accent-prominent)"
                  : "var(--text-subtle)",
              }}
            />
            {active
              ? activeIntl().formatMessage(messages.active)
              : activeIntl().formatMessage(messages.paused)}
          </Button>
        }
      />
      <MenuPopup
        ref={popupRef}
        finalFocus={() =>
          triggerRef?.current?.isConnected
            ? triggerRef.current
            : (returnFocus?.current ?? true)
        }
        size="compact"
        align="end"
        aria-label={label}
      >
        <MenuGroup>
          <MenuGroupLabel>{heading}</MenuGroupLabel>
          <MenuItem
            disabled={pending}
            closeOnClick={false}
            onClick={() => onChange(!active)}
          >
            {active
              ? activeIntl().formatMessage(messages.pause)
              : activeIntl().formatMessage(messages.resume)}
          </MenuItem>
          {onDelete && <MenuSeparator />}
          {onDelete && (
            <MenuItem
              tone="danger"
              disabled={pending}
              closeOnClick={deleteConfirms}
              onClick={onDelete}
            >
              {activeIntl().formatMessage(messages.delete)}
            </MenuItem>
          )}
        </MenuGroup>
      </MenuPopup>
    </MenuRoot>
  );
}
