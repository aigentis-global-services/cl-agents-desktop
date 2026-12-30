import { useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Field } from "../../shared/design-system/ui/Field";
import { Textarea } from "../../shared/design-system/ui/Textarea";
import { DiscardChanges } from "../agents/AgentSaveButton";
import { workspaceCanvas, type Workspace } from "./workspace";
import { WorkspaceFields } from "./WorkspaceFields";
import styles from "./WorkspaceSettings.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    editChat: { id: "solo.settings.editChat", defaultMessage: "Edit chat" },
    saveChanges: {
      id: "solo.settings.saveChanges",
      defaultMessage: "Save changes",
    },
    cancel: { id: "solo.settings.cancel", defaultMessage: "Cancel" },
    unsaved: {
      id: "solo.settings.unsaved",
      defaultMessage: "Your settings have unsaved changes.",
    },
    instructions: {
      id: "solo.settings.instructions",
      defaultMessage: "Instructions",
    },
    customSetup: {
      id: "solo.settings.customSetup",
      defaultMessage:
        "These instructions have custom workspace setup. Edit them directly to keep it.",
    },
  }),
);

/** One settings surface for drafts, chats and projects; callers own loading and saving. */
export function ChatSettingsDialog({
  title = activeIntl().formatMessage(copy.editChat),
  finalFocus,
  close,
  busy = false,
  saveLabel = activeIntl().formatMessage(copy.saveChanges),
  saveDisabled = false,
  saveLoading = false,
  dismissOnOutsideClick = true,
  dirty = false,
  onSave,
  children,
}: {
  title?: string | undefined;
  finalFocus?: ComponentProps<typeof Dialog>["finalFocus"];
  close(): void;
  /** A pending save blocks dismissal and edits. */
  busy?: boolean;
  saveLabel?: string;
  saveDisabled?: boolean;
  saveLoading?: boolean;
  dismissOnOutsideClick?: boolean;
  /** Escape, Close and outside clicks ask before dropping edits; Cancel discards. */
  dirty?: boolean;
  onSave(): void;
  children: ReactNode;
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  return (
    <Dialog
      open
      finalFocus={finalFocus}
      onOpenChange={(open) => {
        if (open) return;
        if (dirty) setConfirmDiscard(true);
        else close();
      }}
      preventClose={busy}
      dismissOnOutsideClick={dismissOnOutsideClick}
      size="wide"
      title={title}
      actions={
        <>
          <Button disabled={busy} onClick={close}>
            {activeIntl().formatMessage(copy.cancel)}
          </Button>
          <Button
            variant="prominent"
            loading={saveLoading}
            disabled={saveDisabled}
            onClick={onSave}
          >
            {saveLabel}
          </Button>
        </>
      }
    >
      <div className={styles.sections} inert={busy}>
        {children}
      </div>
      {confirmDiscard && (
        <DiscardChanges
          description={activeIntl().formatMessage(copy.unsaved)}
          onKeep={() => setConfirmDiscard(false)}
          onDiscard={close}
        />
      )}
    </Dialog>
  );
}

/** The Canvas ChatInstructions would save; undefined while it's invalid. */
export function instructionsCanvas(
  workspace: Workspace,
  raw: string | undefined,
) {
  try {
    return raw ?? workspaceCanvas(workspace);
  } catch {
    return undefined;
  }
}

/** Structured workspace fields, or the raw Canvas when it can't be parsed. */
export function ChatInstructions({
  workspace,
  onWorkspaceChange,
  raw,
  onRawChange,
  instructionScope = "chat",
}: {
  workspace: Workspace;
  onWorkspaceChange(value: Workspace): void;
  raw: string | undefined;
  onRawChange(value: string): void;
  instructionScope?: "chat" | "workspace";
}) {
  return raw === undefined ? (
    <WorkspaceFields
      value={workspace}
      onChange={onWorkspaceChange}
      instructionRows={10}
      instructionScope={instructionScope}
    />
  ) : (
    <Field
      label={activeIntl().formatMessage(copy.instructions)}
      description={activeIntl().formatMessage(copy.customSetup)}
    >
      <Textarea
        rows={12}
        value={raw}
        onChange={(event) => onRawChange(event.target.value)}
      />
    </Field>
  );
}
