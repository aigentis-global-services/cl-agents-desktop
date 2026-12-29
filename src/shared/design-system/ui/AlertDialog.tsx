import { AlertDialog as BaseAlertDialog } from "@base-ui/react/alert-dialog";
import { XIcon } from "../icons";
import { IconButton } from "./IconButton";
import { useModalWindowDrag } from "./ModalWindowDrag";
import { useState, type ComponentProps, type ReactNode } from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const copy = plain(
  defineMessages({
    close: { id: "common.close", defaultMessage: "Close" },
  }),
);

/** Confirmations keep alert-dialog semantics and focus behavior owned by Base UI. */
export function AlertDialog({
  title,
  description,
  children,
  actions,
  onClose,
  pending = false,
  finalFocus,
  initialFocus,
}: {
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
  onClose(): void;
  pending?: boolean;
  initialFocus?: ComponentProps<typeof BaseAlertDialog.Popup>["initialFocus"];
  finalFocus?: ComponentProps<typeof BaseAlertDialog.Popup>["finalFocus"];
}) {
  const windowDrag = useModalWindowDrag();
  // Preserve Base UI’s body/action default; Close joins the tab order afterward.
  const [focusEntered, setFocusEntered] = useState(false);
  return (
    <BaseAlertDialog.Root
      open
      onOpenChange={(open, details) => {
        if (!open && pending) details.cancel();
        else if (!open) onClose();
      }}
    >
      <BaseAlertDialog.Portal>
        <BaseAlertDialog.Backdrop
          forceRender
          onPointerDown={windowDrag.onPointerDown}
          onPointerMove={windowDrag.onPointerMove}
          onPointerUp={windowDrag.onPointerUp}
          onPointerCancel={windowDrag.onPointerCancel}
          onLostPointerCapture={windowDrag.onLostPointerCapture}
          data-colmenis-ui=""
          data-alert-dialog=""
          className="colmenis-dialog-backdrop"
          data-motion="default"
        />
        <BaseAlertDialog.Popup
          data-colmenis-ui=""
          className="colmenis-dialog gap-0"
          data-size="compact"
          data-height="content"
          data-motion="default"
          aria-modal="true"
          finalFocus={finalFocus}
          initialFocus={initialFocus}
          onFocusCapture={() => setFocusEntered(true)}
        >
          <header className="colmenis-dialog-header">
            <div className="colmenis-dialog-heading">
              <BaseAlertDialog.Title className="text-label">
                {title}
              </BaseAlertDialog.Title>
              <BaseAlertDialog.Description className="colmenis-dialog-description">
                {description}
              </BaseAlertDialog.Description>
            </div>
            <BaseAlertDialog.Close
              render={
                <IconButton
                  aria-label={activeIntl().formatMessage(copy.close)}
                  tabIndex={
                    initialFocus === undefined && !focusEntered ? -1 : 0
                  }
                  variant="subtle"
                  size="compact"
                  disabled={pending}
                  icon={<XIcon size={16} aria-hidden="true" />}
                />
              }
              disabled={pending}
            />
          </header>
          {children && (
            <div className="colmenis-dialog-body colmenis-dialog-content flex flex-col gap-4">
              {children}
            </div>
          )}
          <div className="colmenis-dialog-actions">{actions}</div>
        </BaseAlertDialog.Popup>
      </BaseAlertDialog.Portal>
    </BaseAlertDialog.Root>
  );
}
