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

type Target = Readonly<{ path: string; name: string; folder: boolean }>;
type Choice =
  | Readonly<{ kind: "folder" }>
  | Readonly<{ kind: "move"; target: Target }>
  | Readonly<{ kind: "delete"; target: Target }>;

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : "That did not work. Try again.";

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
        `${replaced ? "Uploaded a new version of" : "Uploaded"} ${entry.name}`,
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
        title="Files are unavailable"
        description="This connection doesn’t support channel files."
      />
    );
  if (role !== undefined && !permissions.read)
    return (
      <EmptyState
        icon={<FolderSimpleIcon />}
        title="Files are unavailable"
        description="Agents reach channel files only through knowledge search."
      />
    );
  if (list.status === "loading")
    return (
      <p role="status" className={styles.status}>
        Loading files…
      </p>
    );
  if (!entries)
    return (
      <EmptyState
        icon={<FolderSimpleIcon />}
        title="Couldn’t load files"
        description={list.status === "error" ? list.message : undefined}
        action={<Button onClick={reload}>Try again</Button>}
      />
    );

  const knowledge = current?.knowledge === true;
  return (
    <section
      aria-label="Channel files"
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
          Drop files to upload to {directory === ROOT ? "Files" : directory}
        </div>
      )}

      <div className={styles.toolbar}>
        <nav aria-label="Folder" className={styles.crumbs}>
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
        {knowledge && <Badge tone="success">Knowledge active</Badge>}
        {permissions.write && (
          <>
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              aria-label="Choose files to upload"
              onChange={(event) => {
                choose(event.currentTarget.files);
                event.currentTarget.value = "";
              }}
            />
            <Button onClick={() => picker.current?.click()}>
              <CloudUploadIcon size={16} aria-hidden="true" />
              Upload
            </Button>
            <Button onClick={() => setDialog({ kind: "folder" })}>
              <FolderPlusIcon size={16} aria-hidden="true" />
              New folder
            </Button>
          </>
        )}
      </div>

      {archived && (
        <p className={styles.note}>
          This channel is archived, so its files are read-only.
        </p>
      )}
      {!archived && settings.status === "ready" && !permissions.write && (
        <p className={styles.note}>
          {role === "guest"
            ? "Guests can view and download files."
            : "Only channel admins can change files in this channel."}
        </p>
      )}
      {list.status === "error" && (
        <p role="alert" className={styles.note}>
          Showing the last list. {list.message}{" "}
          <Button size="inline" variant="subtle" onClick={reload}>
            Try again
          </Button>
        </p>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      {permissions.manage && current && (
        <section aria-label="File settings" className={styles.settings}>
          <Switch
            label="Knowledge"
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
              ? "Agents in this channel can search these files. Turning it off deletes the index; the files stay."
              : "Turn on so agents in this channel can search these files."}
          </p>
          <Select
            label="Who can change files"
            value={current.filesWrite}
            disabled={busy}
            groups={[
              {
                label: "Who can change files",
                options: [
                  { value: "members", label: "Members and admins" },
                  { value: "admins", label: "Admins only" },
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
          Agents in this channel can search these files.
        </p>
      )}

      {uploads.uploads.length > 0 && (
        <ul aria-label="Uploads" className={styles.uploads}>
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
                    aria-label={`Dismiss ${upload.name}`}
                    title="Dismiss"
                    icon={<XIcon size={14} aria-hidden="true" />}
                    onClick={() => uploads.dismiss(upload.id)}
                  />
                </>
              ) : (
                <span className="text-body-sm text-subtle">
                  {upload.status === "waiting"
                    ? "Waiting"
                    : upload.progress === undefined
                      ? "Uploading…"
                      : `Uploading ${Math.round(upload.progress * 100)}%`}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      {shown.folders.length === 0 && shown.files.length === 0 ? (
        <EmptyState
          icon={<FolderSimpleIcon />}
          title={directory === ROOT ? "No files yet" : "This folder is empty"}
          description={
            permissions.write
              ? "Upload files, or drop them here."
              : "Files added to this channel appear here."
          }
        />
      ) : (
        <ul aria-label="Files" className={styles.list}>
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
                    aria-label={`Rename or move ${folder.name}`}
                    title="Rename or move"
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
                    aria-label={`Delete ${folder.name}`}
                    title="Delete"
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
                  aria-label={`Download ${file.name}`}
                  title="Download"
                  icon={<DownloadIcon size={16} aria-hidden="true" />}
                  onClick={() => void download(file)}
                />
                {permissions.write && (
                  <IconButton
                    size="sm"
                    aria-label={`Rename or move ${file.name}`}
                    title="Rename or move"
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
                    aria-label={`Delete ${file.name}`}
                    title="Delete"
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
          title="New folder"
          label="Folder name"
          initial=""
          submit="Create"
          problem={(value) => nameProblem(value)}
          onCancel={() => setDialog(undefined)}
          onSubmit={async (value) => {
            const ok = await run(
              () => files.createFolder(channelId, joinPath(directory, value)),
              "Folder created",
            );
            if (ok) setDialog(undefined);
            return ok;
          }}
          error={error}
        />
      )}
      {dialog?.kind === "move" && (
        <PathDialog
          title={`Rename or move ${dialog.target.name}`}
          label="New path"
          description="Use a new name to rename, or a different folder to move. Folders move with everything inside."
          initial={dialog.target.path}
          submit="Save"
          problem={(value) =>
            pathProblem(value) ??
            (value === dialog.target.path
              ? "Enter a different path."
              : undefined)
          }
          onCancel={() => setDialog(undefined)}
          onSubmit={async (value) => {
            const ok = await run(
              () => files.move(channelId, dialog.target.path, value),
              dialog.target.folder ? "Folder moved" : "File moved",
            );
            if (ok) setDialog(undefined);
            return ok;
          }}
          error={error}
        />
      )}
      {dialog?.kind === "delete" && (
        <AlertDialog
          title={`Delete ${dialog.target.name}?`}
          description={
            dialog.target.folder
              ? "This deletes the folder and everything in it for everyone in the channel."
              : "This deletes the file for everyone in the channel."
          }
          pending={busy}
          onClose={() => setDialog(undefined)}
          actions={
            <>
              <Button onClick={() => setDialog(undefined)}>Cancel</Button>
              <Button
                variant="destructive"
                loading={busy}
                onClick={() =>
                  void run(
                    () => files.remove(channelId, dialog.target.path),
                    `Deleted ${baseName(dialog.target.path)}`,
                  ).then((ok) => ok && setDialog(undefined))
                }
              >
                Delete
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
            Cancel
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
