import { useActiveLocale } from "../i18n/locale";
import { useRef, useState } from "react";
import type { PluginInfo } from "../plugins/types";
import type { PluginManager } from "../plugins/manager";
import { DotsThreeIcon } from "../shared/design-system/icons";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuCheckboxItem,
} from "../shared/design-system/ui/Menu";
import { IconButton } from "../shared/design-system/ui/IconButton";
import { Button } from "../shared/design-system/ui/Button";
import { AlertDialog } from "../shared/design-system/ui/AlertDialog";
import { Dialog } from "../shared/design-system/ui/Dialog";
import { PluginAccessReview } from "./PluginAccessReview";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    pluginsMenuMore: {
      id: "plugins.menu.more",
      defaultMessage: "More plugin actions",
    },
    pluginsMenuActions: {
      id: "plugins.menu.actions",
      defaultMessage: "Plugin actions",
    },
    pluginsMenuReview: {
      id: "plugins.menu.review",
      defaultMessage: "Review access",
    },
    pluginsMenuAutoUpdate: {
      id: "plugins.menu.autoUpdate",
      defaultMessage: "Check for updates automatically",
    },
    pluginsMenuRollBack: {
      id: "plugins.menu.rollBack",
      defaultMessage: "Roll back",
    },
    pluginsMenuDelete: { id: "plugins.menu.delete", defaultMessage: "Delete" },
    pluginsMenuWhatCanDo: {
      id: "plugins.menu.whatCanDo",
      defaultMessage: "What this plugin can do",
    },
    pluginsMenuDone: { id: "plugins.menu.done", defaultMessage: "Done" },
    pluginsMenuRollbackTitle: {
      id: "plugins.menu.rollbackTitle",
      defaultMessage: "Roll back {name}?",
    },
    pluginsMenuRollbackDescription: {
      id: "plugins.menu.rollbackDescription",
      defaultMessage:
        "Restore the previous installed version. You can update again from the source folder or repository.",
    },
    pluginsMenuCancel: { id: "plugins.menu.cancel", defaultMessage: "Cancel" },
    pluginsMenuRollbackFailed: {
      id: "plugins.menu.rollbackFailed",
      defaultMessage: "Plugin rollback wasn’t confirmed. Try again.",
    },
    pluginsMenuDeleteTitle: {
      id: "plugins.menu.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    pluginsMenuDeleteDescription: {
      id: "plugins.menu.deleteDescription",
      defaultMessage:
        "Removes this plugin and its rollback history from Colmenis. You can install it again later.",
    },
    pluginsMenuDeleteFailed: {
      id: "plugins.menu.deleteFailed",
      defaultMessage: "Plugin deletion wasn’t confirmed. Try again.",
    },
    pluginsMenuDeletePlugin: {
      id: "plugins.menu.deletePlugin",
      defaultMessage: "Delete plugin",
    },
  }),
);

export function PluginMenu({
  plugin,
  plugins,
  busy,
  label = activeIntl().formatMessage(messages.pluginsMenuMore),
  toggle,
  onRemoved,
  openUpdateSettings = false,
}: {
  plugin: PluginInfo;
  plugins: PluginManager;
  busy: boolean;
  label?: string;
  onRemoved?: () => void;
  toggle?: { label: string; disabled: boolean; run(): void };
  openUpdateSettings?: boolean;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const cancelDelete = useRef<HTMLButtonElement>(null);
  const rollBack = useRef<HTMLButtonElement>(null);
  const updateChoice = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmRollback, setConfirmRollback] = useState(false);
  const [rollingBack, setRollingBack] = useState(false);
  const [rollbackError, setRollbackError] = useState<string | null>(null);
  const [showAccess, setShowAccess] = useState(false);
  if (plugin.source !== "external") return null;
  return (
    <>
      <MenuRoot
        defaultOpen={openUpdateSettings}
        onOpenChangeComplete={(open) => {
          if (open && openUpdateSettings) updateChoice.current?.focus();
        }}
      >
        <MenuTrigger
          render={
            <IconButton
              ref={deleteTrigger}
              aria-label={label}
              size="sm"
              disabled={busy}
              icon={<DotsThreeIcon size={16} aria-hidden="true" />}
            />
          }
        />
        <MenuPopup
          align="end"
          aria-label={intl.formatMessage(messages.pluginsMenuActions)}
          finalFocus={
            confirmDelete || confirmRollback || showAccess
              ? false
              : deleteTrigger
          }
        >
          <MenuItem onClick={() => setShowAccess(true)}>
            {intl.formatMessage(messages.pluginsMenuReview)}
          </MenuItem>
          {plugin.manifest.updates &&
            plugin.updateSource &&
            "repository" in plugin.updateSource && (
              <MenuCheckboxItem
                ref={updateChoice}
                checked={
                  plugin.updateChecks ?? plugin.manifest.updates.defaultEnabled
                }
                disabled={busy}
                onCheckedChange={(checked) =>
                  void plugins.change(
                    checked ? "enable-update-checks" : "disable-update-checks",
                    plugin.manifest.id,
                  )
                }
              >
                {intl.formatMessage(messages.pluginsMenuAutoUpdate)}
              </MenuCheckboxItem>
            )}
          {toggle && (
            <MenuItem disabled={toggle.disabled} onClick={toggle.run}>
              {toggle.label}
            </MenuItem>
          )}
          {plugin.source === "external" && plugin.previous && (
            <MenuItem
              disabled={busy || !!plugin.rollbackBlockedReason}
              onClick={() => {
                setRollbackError(null);
                setConfirmRollback(true);
              }}
            >
              {intl.formatMessage(messages.pluginsMenuRollBack)}
            </MenuItem>
          )}
          {plugin.source === "external" && (
            <MenuItem
              tone="danger"
              disabled={busy}
              onClick={() => {
                setDeleteError(null);
                setConfirmDelete(true);
              }}
            >
              {intl.formatMessage(messages.pluginsMenuDelete)}
            </MenuItem>
          )}
        </MenuPopup>
      </MenuRoot>
      <Dialog
        open={showAccess}
        onOpenChange={setShowAccess}
        title={intl.formatMessage(messages.pluginsMenuWhatCanDo)}
        finalFocus={deleteTrigger}
        actions={
          <Button onClick={() => setShowAccess(false)}>
            {intl.formatMessage(messages.pluginsMenuDone)}
          </Button>
        }
      >
        <PluginAccessReview manifest={plugin.manifest} />
      </Dialog>
      {confirmRollback && (
        <AlertDialog
          title={intl.formatMessage(messages.pluginsMenuRollbackTitle, {
            name: plugin.manifest.name,
          })}
          description={intl.formatMessage(
            messages.pluginsMenuRollbackDescription,
          )}
          pending={busy || rollingBack}
          initialFocus={rollBack}
          finalFocus={deleteTrigger}
          onClose={() => setConfirmRollback(false)}
          actions={
            <>
              <Button
                disabled={busy || rollingBack}
                onClick={() => setConfirmRollback(false)}
              >
                {intl.formatMessage(messages.pluginsMenuCancel)}
              </Button>
              <Button
                ref={rollBack}
                variant="prominent"
                disabled={
                  busy ||
                  rollingBack ||
                  !plugin.previous ||
                  !!plugin.rollbackBlockedReason
                }
                onClick={async () => {
                  if (
                    busy ||
                    rollingBack ||
                    !plugin.previous ||
                    plugin.rollbackBlockedReason
                  )
                    return;
                  setRollingBack(true);
                  setRollbackError(null);
                  try {
                    if (await plugins.change("rollback", plugin.manifest.id))
                      setConfirmRollback(false);
                    else
                      setRollbackError(
                        plugins.snapshot().error ??
                          intl.formatMessage(
                            messages.pluginsMenuRollbackFailed,
                          ),
                      );
                  } finally {
                    setRollingBack(false);
                  }
                }}
              >
                {intl.formatMessage(messages.pluginsMenuRollBack)}
              </Button>
            </>
          }
        >
          {rollbackError && (
            <p role="alert" className="error text-body-sm">
              {rollbackError}
            </p>
          )}
        </AlertDialog>
      )}
      {confirmDelete && (
        <AlertDialog
          title={intl.formatMessage(messages.pluginsMenuDeleteTitle, {
            name: plugin.manifest.name,
          })}
          description={intl.formatMessage(
            messages.pluginsMenuDeleteDescription,
          )}
          pending={busy || deleting}
          finalFocus={deleteTrigger}
          initialFocus={cancelDelete}
          onClose={() => setConfirmDelete(false)}
          actions={
            <>
              <Button
                ref={cancelDelete}
                disabled={busy || deleting}
                onClick={() => setConfirmDelete(false)}
              >
                {intl.formatMessage(messages.pluginsMenuCancel)}
              </Button>
              <Button
                variant="destructive"
                disabled={busy || deleting}
                onClick={async () => {
                  if (busy || deleting) return;
                  setDeleting(true);
                  setDeleteError(null);
                  try {
                    if (await plugins.change("remove", plugin.manifest.id)) {
                      setConfirmDelete(false);
                      onRemoved?.();
                    } else
                      setDeleteError(
                        plugins.snapshot().error ??
                          intl.formatMessage(messages.pluginsMenuDeleteFailed),
                      );
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                {intl.formatMessage(messages.pluginsMenuDeletePlugin)}
              </Button>
            </>
          }
        >
          {deleteError && (
            <p role="alert" className="error text-body-sm">
              {deleteError}
            </p>
          )}
        </AlertDialog>
      )}
    </>
  );
}
