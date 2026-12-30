import {
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import { useListedChannel } from "../relay/listed-channel";
import type { RelaySession } from "../relay/session";
import {
  CloudUploadIcon,
  DownloadIcon,
  FileTextIcon,
  FolderPlusIcon,
  FolderSimpleIcon,
  PencilSimpleIcon,
  TrashIcon,
  XIcon,
} from "../../shared/design-system/icons";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../shared/design-system/ui/Badge";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { EmptyState } from "../../shared/design-system/ui/EmptyState";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Input } from "../../shared/design-system/ui/Input";
import { Select } from "../../shared/design-system/ui/Select";
import { Switch } from "../../shared/design-system/ui/Switch";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import { IndexBadge } from "./IndexBadge";
import { ChannelFilesError } from "./client";
import {
  baseName,
  breadcrumbs,
  formatSize,
  joinPath,
  listDirectory,
  nameProblem,
  parentOf,
  pathProblem,
  ROOT,
  within,
} from "./paths";
import { filePermissions } from "./permissions";
import { channelFileStore, useFileList, useFileSettings } from "./react";
import { saveSource } from "./save";
import type { FileEntry, FilesWrite } from "./types";
import { useUploads } from "./uploads";
import styles from "./FilesView.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    failedGeneric: {
      id: "channelFiles.view.failedGeneric",
      defaultMessage: "That did not work. Try again.",
    },
    uploadedNew: {
      id: "channelFiles.view.uploadedNew",
      defaultMessage:
        "{replaced, select, yes {Uploaded a new version of {name}} other {Uploaded {name}}}",
    },
    unavailable: {
      id: "channelFiles.view.unavailable",
      defaultMessage: "Files are unavailable",
    },
    noSupport: {
      id: "channelFiles.view.noSupport",
      defaultMessage: "This connection doesn’t support channel files.",
    },
    knowledgeOnly: {
      id: "channelFiles.view.knowledgeOnly",
      defaultMessage:
        "Agents reach channel files only through knowledge search.",
    },
    loading: {
      id: "channelFiles.view.loading",
      defaultMessage: "Loading files…",
    },
    couldntLoad: {
      id: "channelFiles.view.couldntLoad",
      defaultMessage: "Couldn’t load files",
    },
    tryAgain: { id: "channelFiles.view.tryAgain", defaultMessage: "Try again" },
    channelFiles: {
      id: "channelFiles.view.channelFiles",
      defaultMessage: "Channel files",
    },
    drop: {
      id: "channelFiles.view.drop",
      defaultMessage: "Drop files to upload to {where}",
    },
    rootName: { id: "channelFiles.view.rootName", defaultMessage: "Files" },
    folder: { id: "channelFiles.view.folder", defaultMessage: "Folder" },
    knowledgeActive: {
      id: "channelFiles.view.knowledgeActive",
      defaultMessage: "Knowledge active",
    },
    chooseFiles: {
      id: "channelFiles.view.chooseFiles",
      defaultMessage: "Choose files to upload",
    },
    upload: { id: "channelFiles.view.upload", defaultMessage: "Upload" },
    newFolder: {
      id: "channelFiles.view.newFolder",
      defaultMessage: "New folder",
    },
    archived: {
      id: "channelFiles.view.archived",
      defaultMessage: "This channel is archived, so its files are read-only.",
    },
    guests: {
      id: "channelFiles.view.guests",
      defaultMessage: "Guests can view and download files.",
    },
    adminsOnly: {
      id: "channelFiles.view.adminsOnly",
      defaultMessage: "Only channel admins can change files in this channel.",
    },
    lastList: {
      id: "channelFiles.view.lastList",
      defaultMessage: "Showing the last list. {message}",
    },
    fileSettings: {
      id: "channelFiles.view.fileSettings",
      defaultMessage: "File settings",
    },
    knowledge: {
      id: "channelFiles.view.knowledge",
      defaultMessage: "Knowledge",
    },
    knowledgeOn: {
      id: "channelFiles.view.knowledgeOn",
      defaultMessage:
        "Agents in this channel can search these files. Turning it off deletes the index; the files stay.",
    },
    knowledgeOff: {
      id: "channelFiles.view.knowledgeOff",
      defaultMessage:
        "Turn on so agents in this channel can search these files.",
    },
    whoCanChange: {
      id: "channelFiles.view.whoCanChange",
      defaultMessage: "Who can change files",
    },
    membersAdmins: {
      id: "channelFiles.view.membersAdmins",
      defaultMessage: "Members and admins",
    },
    adminsOnlyOption: {
      id: "channelFiles.view.adminsOnlyOption",
      defaultMessage: "Admins only",
    },
    agentsSearch: {
      id: "channelFiles.view.agentsSearch",
      defaultMessage: "Agents in this channel can search these files.",
    },
    uploads: { id: "channelFiles.view.uploads", defaultMessage: "Uploads" },
    dismissUpload: {
      id: "channelFiles.view.dismissUpload",
      defaultMessage: "Dismiss {name}",
    },
    dismiss: { id: "channelFiles.view.dismiss", defaultMessage: "Dismiss" },
    waiting: { id: "channelFiles.view.waiting", defaultMessage: "Waiting" },
    uploading: {
      id: "channelFiles.view.uploading",
      defaultMessage: "Uploading…",
    },
    uploadingPct: {
      id: "channelFiles.view.uploadingPct",
      defaultMessage: "Uploading {percent}%",
    },
    noFiles: {
      id: "channelFiles.view.noFiles",
      defaultMessage: "No files yet",
    },
    folderEmpty: {
      id: "channelFiles.view.folderEmpty",
      defaultMessage: "This folder is empty",
    },
    uploadOrDrop: {
      id: "channelFiles.view.uploadOrDrop",
      defaultMessage: "Upload files, or drop them here.",
    },
    appearHere: {
      id: "channelFiles.view.appearHere",
      defaultMessage: "Files added to this channel appear here.",
    },
    files: { id: "channelFiles.view.files", defaultMessage: "Files" },
    renameMoveName: {
      id: "channelFiles.view.renameMoveName",
      defaultMessage: "Rename or move {name}",
    },
    renameMove: {
      id: "channelFiles.view.renameMove",
      defaultMessage: "Rename or move",
    },
    deleteName: {
      id: "channelFiles.view.deleteName",
      defaultMessage: "Delete {name}",
    },
    delete: { id: "channelFiles.view.delete", defaultMessage: "Delete" },
    downloadName: {
      id: "channelFiles.view.downloadName",
      defaultMessage: "Download {name}",
    },
    download: { id: "channelFiles.view.download", defaultMessage: "Download" },
    folderName: {
      id: "channelFiles.view.folderName",
      defaultMessage: "Folder name",
    },
    create: { id: "channelFiles.view.create", defaultMessage: "Create" },
    folderCreated: {
      id: "channelFiles.view.folderCreated",
      defaultMessage: "Folder created",
    },
    newPath: { id: "channelFiles.view.newPath", defaultMessage: "New path" },
    moveHelp: {
      id: "channelFiles.view.moveHelp",
      defaultMessage:
        "Use a new name to rename, or a different folder to move. Folders move with everything inside.",
    },
    save: { id: "channelFiles.view.save", defaultMessage: "Save" },
    differentPath: {
      id: "channelFiles.view.differentPath",
      defaultMessage: "Enter a different path.",
    },
    folderMoved: {
      id: "channelFiles.view.folderMoved",
      defaultMessage: "Folder moved",
    },
    fileMoved: {
      id: "channelFiles.view.fileMoved",
      defaultMessage: "File moved",
    },
    deleteTitle: {
      id: "channelFiles.view.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    deleteFolderBody: {
      id: "channelFiles.view.deleteFolderBody",
      defaultMessage:
        "This deletes the folder and everything in it for everyone in the channel.",
    },
    deleteFileBody: {
      id: "channelFiles.view.deleteFileBody",
      defaultMessage: "This deletes the file for everyone in the channel.",
    },
    cancel: { id: "channelFiles.view.cancel", defaultMessage: "Cancel" },
    deleted: {
      id: "channelFiles.view.deleted",
      defaultMessage: "Deleted {name}",
    },
  }),
);

type Target = Readonly<{ path: string; name: string; folder: boolean }>;
type Choice =
  | Readonly<{ kind: "folder" }>
  | Readonly<{ kind: "move"; target: Target }>
  | Readonly<{ kind: "delete"; target: Target }>;

const messageOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : activeIntl().formatMessage(uiText.failedGeneric);

/** A channel's file area: folders, upload, rename, move, delete, download,
 * each file's knowledge state, and (for channel admins) the knowledge and
 * write settings. The relay decides every permission; this only offers what
 * it would accept. */
export function FilesView({
  session,
  channelId,
}: {
  session: RelaySession;
  channelId: string;
}) {
  const files = session.channelFiles;
  const store = channelFileStore(session);
  const notify = useToastNotification();
  const role = useListedChannel(
    session.channels,
    channelId,
    (channel) => channel?.viewerRole,
  );
  const archived = useListedChannel(
    session.channels,
    channelId,
    (channel) => !!channel?.archived,
  );
  const list = useFileList(session, channelId);
  const settings = useFileSettings(session, channelId);
  const entries = list.value;
  const current = settings.status === "ready" ? settings.value : undefined;
  const permissions = filePermissions(
    { pubkey: session.viewer ?? "", role, archived },
    current,
  );

  const [directory, setDirectory] = useState(ROOT);
  const [dialog, setDialog] = useState<Choice>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const shown = useMemo(
    () => listDirectory(entries ?? [], directory),
    [entries, directory],
  );
  const known = (path: string) =>
    !!entries?.some((entry) => entry.path === path && !entry.folder);

  const reload = () => store?.list.reload(channelId);
  const uploads = useUploads(
    files,
    channelId,
    (entry, replaced) => {
      notify(
        activeIntl().formatMessage(uiText.uploadedNew, {
          replaced: replaced ? "yes" : "no",
          name: entry.name,
        }),
        "success",
      );
      reload();
    },
    known,
  );

  async function run(work: () => Promise<unknown>, success?: string) {
    setError(undefined);
    setBusy(true);
    try {
      await work();
      if (success) notify(success, "success");
      reload();
      return true;
    } catch (cause) {
      setError(messageOf(cause));
      // A refused write may mean the viewer's rights changed; read them again.
      if (cause instanceof ChannelFilesError && cause.kind === "forbidden")
        store?.settings.reload(channelId);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function download(target: FileEntry) {
    if (!files) return;
    setError(undefined);
    try {
      await saveSource(await files.source(channelId, target.path), target.name);
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  function choose(selected: FileList | readonly File[] | null) {
    const chosen = selected ? Array.from(selected) : [];
    if (permissions.write && chosen.length) uploads.add(chosen, directory);
  }

  const dragsFiles = (event: DragEvent) =>
    permissions.write && event.dataTransfer.types.includes("Files");

  if (!files || !store)
    return (
      <EmptyState
        icon={<FolderSimpleIcon />}
        title={activeIntl().formatMessage(uiText.unavailable)}
        description={activeIntl().formatMessage(uiText.noSupport)}
      />
    );
  if (role !== undefined && !permissions.read)
    return (
      <EmptyState
        icon={<FolderSimpleIcon />}
        title={activeIntl().formatMessage(uiText.unavailable)}
        description={activeIntl().formatMessage(uiText.knowledgeOnly)}
      />
    );
  if (list.status === "loading")
    return (
      <p role="status" className={styles.status}>
        {activeIntl().formatMessage(uiText.loading)}
      </p>
    );
  if (!entries)
    return (
      <EmptyState
        icon={<FolderSimpleIcon />}
        title={activeIntl().formatMessage(uiText.couldntLoad)}
        description={list.status === "error" ? list.message : undefined}
        action={
          <Button onClick={reload}>
            {activeIntl().formatMessage(uiText.tryAgain)}
          </Button>
        }
      />
    );

  const knowledge = current?.knowledge === true;
  return (
    <section
      aria-label={activeIntl().formatMessage(uiText.channelFiles)}
      className={styles.view}
      data-dragging={dragging || undefined}
      onDragEnter={(event) => {
        if (!dragsFiles(event)) return;
        event.preventDefault();
        setDragging(true);
      }}
      onDragOver={(event) => {
        if (!dragsFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(event) => {
        if (!dragsFiles(event)) return;
        event.preventDefault();
        setDragging(false);
        choose(event.dataTransfer.files);
      }}
    >
      {dragging && (
        <div className={styles.drop} role="status">
          <CloudUploadIcon size={16} aria-hidden="true" />
          {activeIntl().formatMessage(uiText.drop, {
            where:
              directory === ROOT
                ? activeIntl().formatMessage(uiText.rootName)
                : directory,
          })}
        </div>
      )}

      <div className={styles.toolbar}>
        <nav
          aria-label={activeIntl().formatMessage(uiText.folder)}
          className={styles.crumbs}
        >
          {breadcrumbs(directory).map((step, index, all) => (
            <span key={step.path} className={styles.crumb}>
              {index > 0 && <span aria-hidden="true">/</span>}
              {index === all.length - 1 ? (
                <strong aria-current="page">{step.name}</strong>
              ) : (
                <Button
                  size="inline"
                  variant="subtle"
                  onClick={() => setDirectory(step.path)}
                >
                  {step.name}
                </Button>
              )}
            </span>
          ))}
        </nav>
        {knowledge && (
          <Badge tone="success">
            {activeIntl().formatMessage(uiText.knowledgeActive)}
          </Badge>
        )}
        {permissions.write && (
          <>
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              aria-label={activeIntl().formatMessage(uiText.chooseFiles)}
              onChange={(event) => {
                choose(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
            <Button onClick={() => picker.current?.click()}>
              <CloudUploadIcon size={16} aria-hidden="true" />
              {activeIntl().formatMessage(uiText.upload)}
            </Button>
            <Button onClick={() => setDialog({ kind: "folder" })}>
              <FolderPlusIcon size={16} aria-hidden="true" />
              {activeIntl().formatMessage(uiText.newFolder)}
            </Button>
          </>
        )}
      </div>

      {archived && (
        <p className={styles.note}>
          {activeIntl().formatMessage(uiText.archived)}
        </p>
      )}
      {!archived && settings.status === "ready" && !permissions.write && (
        <p className={styles.note}>
          {role === "guest"
            ? activeIntl().formatMessage(uiText.guests)
            : activeIntl().formatMessage(uiText.adminsOnly)}
        </p>
      )}
      {list.status === "error" && (
        <p role="alert" className={styles.note}>
          {activeIntl().formatMessage(uiText.lastList, {
            message: list.message,
          })}{" "}
          <Button size="inline" variant="subtle" onClick={reload}>
            {activeIntl().formatMessage(uiText.tryAgain)}
          </Button>
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {permissions.manage && current && (
        <section
          aria-label={activeIntl().formatMessage(uiText.fileSettings)}
          className={styles.settings}
        >
          <Switch
            label={activeIntl().formatMessage(uiText.knowledge)}
            checked={current.knowledge}
            disabled={busy}
            onCheckedChange={(next) =>
              void run(async () =>
                store.settings.set(
                  channelId,
                  await files.updateSettings(channelId, { knowledge: next }),
                ),
              )
            }
          />
          <p className="text-body-sm text-subtle">
            {current.knowledge
              ? activeIntl().formatMessage(uiText.knowledgeOn)
              : activeIntl().formatMessage(uiText.knowledgeOff)}
          </p>
          <Select
            label={activeIntl().formatMessage(uiText.whoCanChange)}
            value={current.filesWrite}
            disabled={busy}
            groups={[
              {
                label: activeIntl().formatMessage(uiText.whoCanChange),
                options: [
                  {
                    value: "members",
                    label: activeIntl().formatMessage(uiText.membersAdmins),
                  },
                  {
                    value: "admins",
                    label: activeIntl().formatMessage(uiText.adminsOnlyOption),
                  },
                ],
              },
            ]}
            onValueChange={(value) =>
              void run(async () =>
                store.settings.set(
                  channelId,
                  await files.updateSettings(channelId, {
                    filesWrite: value as FilesWrite,
                  }),
                ),
              )
            }
          />
        </section>
      )}
      {!permissions.manage && knowledge && (
        <p className={styles.note}>
          {activeIntl().formatMessage(uiText.agentsSearch)}
        </p>
      )}

      {uploads.uploads.length > 0 && (
        <ul
          aria-label={activeIntl().formatMessage(uiText.uploads)}
          className={styles.uploads}
        >
          {uploads.uploads.map((upload) => (
            <li key={upload.id} className={styles.upload}>
              <span className={styles.name}>{upload.name}</span>
              {upload.status === "failed" ? (
                <>
                  <span role="alert" className={styles.error}>
                    {upload.error}
                  </span>
                  <IconButton
                    size="sm"
                    aria-label={activeIntl().formatMessage(
                      uiText.dismissUpload,
                      { name: upload.name },
                    )}
                    title={activeIntl().formatMessage(uiText.dismiss)}
                    icon={<XIcon size={14} aria-hidden="true" />}
                    onClick={() => uploads.dismiss(upload.id)}
                  />
                </>
              ) : (
                <span className="text-body-sm text-subtle">
                  {upload.status === "waiting"
                    ? activeIntl().formatMessage(uiText.waiting)
                    : upload.progress === undefined
                      ? activeIntl().formatMessage(uiText.uploading)
                      : activeIntl().formatMessage(uiText.uploadingPct, {
                          percent: Math.round(upload.progress * 100),
                        })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {shown.folders.length === 0 && shown.files.length === 0 ? (
        <EmptyState
          icon={<FolderSimpleIcon />}
          title={
            directory === ROOT
              ? activeIntl().formatMessage(uiText.noFiles)
              : activeIntl().formatMessage(uiText.folderEmpty)
          }
          description={
            permissions.write
              ? activeIntl().formatMessage(uiText.uploadOrDrop)
              : activeIntl().formatMessage(uiText.appearHere)
          }
        />
      ) : (
        <ul
          aria-label={activeIntl().formatMessage(uiText.files)}
          className={styles.list}
        >
          {directory !== ROOT && (
            <li className={styles.row}>
              <Button
                size="inline"
                variant="subtle"
                onClick={() => setDirectory(parentOf(directory))}
              >
                ..
              </Button>
            </li>
          )}
          {shown.folders.map((folder) => (
            <li key={folder.path} className={styles.row}>
              <FolderSimpleIcon size={18} aria-hidden="true" />
              <span className={styles.name}>
                <Button
                  size="inline"
                  variant="subtle"
                  onClick={() => setDirectory(folder.path)}
                >
                  {folder.name}
                </Button>
              </span>
              <span className={styles.actions}>
                {permissions.write && (
                  <IconButton
                    size="sm"
                    aria-label={activeIntl().formatMessage(
                      uiText.renameMoveName,
                      { name: folder.name },
                    )}
                    title={activeIntl().formatMessage(uiText.renameMove)}
                    icon={<PencilSimpleIcon size={16} aria-hidden="true" />}
                    onClick={() =>
                      setDialog({
                        kind: "move",
                        target: { ...folder, folder: true },
                      })
                    }
                  />
                )}
                {permissions.remove(
                  entries.filter((entry) => within(folder.path, entry.path)),
                ) && (
                  <IconButton
                    size="sm"
                    aria-label={activeIntl().formatMessage(uiText.deleteName, {
                      name: folder.name,
                    })}
                    title={activeIntl().formatMessage(uiText.delete)}
                    icon={<TrashIcon size={16} aria-hidden="true" />}
                    onClick={() =>
                      setDialog({
                        kind: "delete",
                        target: { ...folder, folder: true },
                      })
                    }
                  />
                )}
              </span>
            </li>
          ))}
          {shown.files.map((file) => (
            <li key={file.path} className={styles.row}>
              <FileTextIcon size={18} aria-hidden="true" />
              <span className={styles.file}>
                <span className={styles.name}>{file.name}</span>
                <span className="text-body-sm text-subtle">
                  {formatSize(file.size)}
                </span>
              </span>
              <span className={styles.state}>
                <IndexBadge entry={file} />
              </span>
              <span className={styles.actions}>
                <IconButton
                  size="sm"
                  aria-label={activeIntl().formatMessage(uiText.downloadName, {
                    name: file.name,
                  })}
                  title={activeIntl().formatMessage(uiText.download)}
                  icon={<DownloadIcon size={16} aria-hidden="true" />}
                  onClick={() => void download(file)}
                />
                {permissions.write && (
                  <IconButton
                    size="sm"
                    aria-label={activeIntl().formatMessage(
                      uiText.renameMoveName,
                      { name: file.name },
                    )}
                    title={activeIntl().formatMessage(uiText.renameMove)}
                    icon={<PencilSimpleIcon size={16} aria-hidden="true" />}
                    onClick={() =>
                      setDialog({
                        kind: "move",
                        target: {
                          path: file.path,
                          name: file.name,
                          folder: false,
                        },
                      })
                    }
                  />
                )}
                {permissions.remove([file]) && (
                  <IconButton
                    size="sm"
                    aria-label={activeIntl().formatMessage(uiText.deleteName, {
                      name: file.name,
                    })}
                    title={activeIntl().formatMessage(uiText.delete)}
                    icon={<TrashIcon size={16} aria-hidden="true" />}
                    onClick={() =>
                      setDialog({
                        kind: "delete",
                        target: {
                          path: file.path,
                          name: file.name,
                          folder: false,
                        },
                      })
                    }
                  />
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === "folder" && (
        <PathDialog
          title={activeIntl().formatMessage(uiText.newFolder)}
          label={activeIntl().formatMessage(uiText.folderName)}
          initial=""
          submit={activeIntl().formatMessage(uiText.create)}
          problem={(value) => nameProblem(value)}
          onCancel={() => setDialog(undefined)}
          onSubmit={async (value) => {
            const ok = await run(
              () => files.createFolder(channelId, joinPath(directory, value)),
              activeIntl().formatMessage(uiText.folderCreated),
            );
            if (ok) setDialog(undefined);
            return ok;
          }}
          error={error}
        />
      )}
      {dialog?.kind === "move" && (
        <PathDialog
          title={activeIntl().formatMessage(uiText.renameMoveName, {
            name: dialog.target.name,
          })}
          label={activeIntl().formatMessage(uiText.newPath)}
          description={activeIntl().formatMessage(uiText.moveHelp)}
          initial={dialog.target.path}
          submit={activeIntl().formatMessage(uiText.save)}
          problem={(value) =>
            pathProblem(value) ??
            (value === dialog.target.path
              ? activeIntl().formatMessage(uiText.differentPath)
              : undefined)
          }
          onCancel={() => setDialog(undefined)}
          onSubmit={async (value) => {
            const ok = await run(
              () => files.move(channelId, dialog.target.path, value),
              dialog.target.folder
                ? activeIntl().formatMessage(uiText.folderMoved)
                : activeIntl().formatMessage(uiText.fileMoved),
            );
            if (ok) setDialog(undefined);
            return ok;
          }}
          error={error}
        />
      )}
      {dialog?.kind === "delete" && (
        <AlertDialog
          title={activeIntl().formatMessage(uiText.deleteTitle, {
            name: dialog.target.name,
          })}
          description={
            dialog.target.folder
              ? activeIntl().formatMessage(uiText.deleteFolderBody)
              : activeIntl().formatMessage(uiText.deleteFileBody)
          }
          pending={busy}
          onClose={() => setDialog(undefined)}
          actions={
            <>
              <Button onClick={() => setDialog(undefined)}>
                {activeIntl().formatMessage(uiText.cancel)}
              </Button>
              <Button
                variant="destructive"
                loading={busy}
                onClick={() =>
                  void run(
                    () => files.remove(channelId, dialog.target.path),
                    activeIntl().formatMessage(uiText.deleted, {
                      name: baseName(dialog.target.path),
                    }),
                  ).then((ok) => ok && setDialog(undefined))
                }
              >
                {activeIntl().formatMessage(uiText.delete)}
              </Button>
            </>
          }
        />
      )}
    </section>
  );
}

function PathDialog({
  title,
  label,
  description,
  initial,
  submit,
  problem,
  error,
  onCancel,
  onSubmit,
}: {
  title: string;
  label: string;
  description?: ReactNode;
  initial: string;
  submit: string;
  problem(value: string): string | undefined;
  error: string | undefined;
  onCancel(): void;
  onSubmit(value: string): Promise<boolean>;
}) {
  const [value, setValue] = useState(initial);
  const [pending, setPending] = useState(false);
  const form = useId();
  const invalid = problem(value.trim());
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onCancel()}
      title={title}
      description={description}
      actions={
        <>
          <Button onClick={onCancel} disabled={pending}>
            {activeIntl().formatMessage(uiText.cancel)}
          </Button>
          <Button
            type="submit"
            form={form}
            variant="prominent"
            loading={pending}
            disabled={!!invalid}
          >
            {submit}
          </Button>
        </>
      }
    >
      <form
        id={form}
        onSubmit={(event) => {
          event.preventDefault();
          if (invalid || pending) return;
          setPending(true);
          void onSubmit(value.trim()).finally(() => setPending(false));
        }}
      >
        <label className="text-label-sm" htmlFor={`${form}-input`}>
          {label}
        </label>
        <Input
          id={`${form}-input`}
          autoFocus
          value={value}
          aria-invalid={!!invalid && value !== initial}
          onChange={(event) => setValue(event.currentTarget.value)}
        />
        {invalid && value !== initial && value !== "" && (
          <p role="status" className="text-body-sm text-subtle">
            {invalid}
          </p>
        )}
        {error && (
          <p role="alert" className="text-body-sm">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
