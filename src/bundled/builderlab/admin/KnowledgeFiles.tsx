import { useEffect, useRef, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import {
  FileTextIcon,
  CloudUploadIcon,
} from "../../../shared/design-system/icons";
import { AdminApiError, type AdminClient } from "./client";
import { fileSize } from "./format";
import { knowledgeErrorMessage, ownKnowledgeText } from "./own-knowledge-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Knowledge, KnowledgeFile } from "./schema";
import { type ObjectUploader, sha256Hex } from "./upload";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const filesText = plain(
  defineMessages({
    filesLoading: {
      id: "admin.knowledge.filesLoading",
      defaultMessage: "Loading files",
    },
    filesLoadWhat: {
      id: "admin.knowledge.filesLoadWhat",
      defaultMessage: "files",
    },
  }),
);

/** The size the service accepts for one file. */
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  md: "text/markdown",
  txt: "text/plain",
  csv: "text/csv",
};
const mimeOf = (file: File) =>
  file.type ||
  MIME_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] ||
  "application/octet-stream";

type Upload = {
  key: number;
  name: string;
  status: "working" | "done" | "failed";
  message?: string;
};

const STATE_TEXT = {
  uploading: ownKnowledgeText.fileUploading,
  pending: ownKnowledgeText.filePending,
  indexing: ownKnowledgeText.fileIndexing,
  indexed: ownKnowledgeText.fileIndexed,
  failed: ownKnowledgeText.fileFailed,
  too_large: ownKnowledgeText.fileTooLarge,
  unsupported: ownKnowledgeText.fileUnsupported,
  deleted: ownKnowledgeText.fileUnknown,
  unknown: ownKnowledgeText.fileUnknown,
} as const;
const HINT_TEXT = {
  uploading: ownKnowledgeText.hintUploading,
  failed: ownKnowledgeText.hintFailed,
  too_large: ownKnowledgeText.hintTooLarge,
  unsupported: ownKnowledgeText.hintUnsupported,
} as const;

const HEAD = "px-2 py-1.5 text-left text-caption font-normal text-subtle";
const CELL = "px-2 py-2 align-top text-body-sm";

/** The files of an own base: upload (SHA-256, then `upload-url`, a `PUT` of
 * the bytes to the presigned URL, then `commit`), their states, and delete. */
export function KnowledgeFiles({
  client,
  orgId,
  knowledge,
  uploader,
  archived,
  refreshKey,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  uploader: ObjectUploader;
  /** The community is archived: nothing is indexed, so nothing is added. */
  archived: boolean;
  /** Changes when the person asks to refresh the base. */
  refreshKey: number;
  onChanged(): void;
}) {
  const intl = activeIntl();
  const files = useLoad(
    (signal) => client.listKnowledgeFiles(orgId, knowledge.knowledgeId, signal),
    `${knowledge.knowledgeId}|${refreshKey}`,
  );
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<KnowledgeFile>();
  const picker = useRef<HTMLInputElement>(null);
  const counter = useRef(0);
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);

  const patch = (key: number, change: Partial<Upload>) =>
    setUploads((items) =>
      items.map((item) => (item.key === key ? { ...item, ...change } : item)),
    );
  const sendOne = async (file: File, signal: AbortSignal) => {
    if (file.size === 0)
      throw new Error(intl.formatMessage(ownKnowledgeText.uploadEmpty));
    if (file.size > MAX_FILE_BYTES)
      throw new AdminApiError("too_large", 413, { errorReason: "file_size" });
    const bytes = await file.arrayBuffer();
    const sha256 = await sha256Hex(bytes);
    const { file: created, upload } = await client.requestKnowledgeUpload(
      orgId,
      knowledge.knowledgeId,
      { path: `/${file.name}`, mime: mimeOf(file), size: file.size, sha256 },
      signal,
    );
    await uploader(upload, bytes, signal);
    await client.commitKnowledgeFile(
      orgId,
      knowledge.knowledgeId,
      created.fileId,
      signal,
    );
  };
  const sendAll = async (picked: File[]) => {
    const signal = lifetime.current.signal;
    setBusy(true);
    for (const file of picked) {
      const key = ++counter.current;
      setUploads((items) => [
        ...items,
        { key, name: file.name, status: "working" },
      ]);
      try {
        await sendOne(file, signal);
        patch(key, { status: "done" });
      } catch (failure) {
        if (signal.aborted) return;
        patch(key, {
          status: "failed",
          message:
            failure instanceof AdminApiError
              ? knowledgeErrorMessage(failure)
              : failure instanceof Error
                ? failure.message
                : knowledgeErrorMessage(failure),
        });
      }
    }
    if (signal.aborted) return;
    setBusy(false);
    files.reload();
    onChanged();
  };

  return (
    <section
      aria-label={intl.formatMessage(ownKnowledgeText.filesTitle)}
      className="grid gap-3"
    >
      <InlineHeader
        title={intl.formatMessage(ownKnowledgeText.filesTitle)}
        level={3}
        actions={
          <>
            <input
              ref={picker}
              type="file"
              multiple
              className="sr-only"
              tabIndex={-1}
              aria-label={intl.formatMessage(ownKnowledgeText.filesChoose)}
              onChange={(event) => {
                const picked = [...(event.target.files ?? [])];
                event.target.value = "";
                if (picked.length > 0) void sendAll(picked);
              }}
            />
            <Button
              variant="prominent"
              disabled={busy || archived}
              onClick={() => picker.current?.click()}
            >
              <CloudUploadIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.filesUpload)}
            </Button>
          </>
        }
      />
      {uploads.length > 0 && (
        <ul
          aria-label={intl.formatMessage(ownKnowledgeText.uploadsLabel)}
          aria-live="polite"
          className="m-0 grid list-none gap-1 p-0 text-body-sm"
        >
          {uploads.map((item) => (
            <li key={item.key}>
              {item.status === "working" ? (
                intl.formatMessage(ownKnowledgeText.uploadWorking, {
                  name: item.name,
                })
              ) : item.status === "done" ? (
                intl.formatMessage(ownKnowledgeText.uploadDone, {
                  name: item.name,
                })
              ) : (
                <span className="error">
                  {intl.formatMessage(ownKnowledgeText.uploadFailed, {
                    name: item.name,
                    reason: item.message ?? "",
                  })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {files.state.kind === "loading" ? (
        <LoadingRegion
          pending
          label={intl.formatMessage(filesText.filesLoading)}
        >
          <div className="min-h-16" />
        </LoadingRegion>
      ) : files.state.kind === "failed" ? (
        <LoadFailure
          error={files.state.error}
          onRetry={files.reload}
          what={intl.formatMessage(filesText.filesLoadWhat)}
        />
      ) : files.state.value.length === 0 ? (
        <EmptyState
          icon={<FileTextIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(ownKnowledgeText.filesEmptyTitle)}
          description={intl.formatMessage(
            ownKnowledgeText.filesEmptyDescription,
          )}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <caption className="sr-only">
              {intl.formatMessage(ownKnowledgeText.filesCaption)}
            </caption>
            <thead>
              <tr>
                <th scope="col" className={HEAD}>
                  {intl.formatMessage(ownKnowledgeText.filesColFile)}
                </th>
                <th scope="col" className={HEAD}>
                  {intl.formatMessage(ownKnowledgeText.filesColState)}
                </th>
                <th scope="col" className={HEAD}>
                  {intl.formatMessage(ownKnowledgeText.filesColSize)}
                </th>
                <th scope="col" className={HEAD} />
              </tr>
            </thead>
            <tbody>
              {files.state.value.map((file) => {
                const hint = HINT_TEXT[file.state as keyof typeof HINT_TEXT];
                return (
                  <tr key={file.fileId} className="border-t border-default">
                    <th scope="row" className={`${CELL} text-left font-normal`}>
                      <span className="break-words">{file.path}</span>
                      {file.source && (
                        <span className="block break-words text-caption text-subtle">
                          {intl.formatMessage(ownKnowledgeText.fileFrom, {
                            source: file.source,
                          })}
                        </span>
                      )}
                    </th>
                    <td className={CELL}>
                      <Badge
                        tone={file.state === "indexed" ? "success" : "neutral"}
                      >
                        {intl.formatMessage(STATE_TEXT[file.state])}
                      </Badge>
                      {hint && (
                        <span className="block text-caption text-subtle">
                          {intl.formatMessage(hint)}
                        </span>
                      )}
                    </td>
                    <td className={`${CELL} text-subtle`}>
                      {fileSize(file.size)}
                      {file.pages !== null &&
                        ` · ${intl.formatMessage(ownKnowledgeText.filePages, { count: file.pages })}`}
                    </td>
                    <td className={`${CELL} text-right`}>
                      <Button
                        size="sm"
                        variant="destructive"
                        aria-label={intl.formatMessage(
                          ownKnowledgeText.deleteFileFor,
                          { path: file.path },
                        )}
                        onClick={() => setDeleting(file)}
                      >
                        {intl.formatMessage(ownKnowledgeText.deleteFile)}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {deleting && (
        <DeleteFile
          client={client}
          orgId={orgId}
          knowledge={knowledge}
          file={deleting}
          onClose={() => setDeleting(undefined)}
          onDeleted={() => {
            setDeleting(undefined);
            files.reload();
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function DeleteFile({
  client,
  orgId,
  knowledge,
  file,
  onClose,
  onDeleted,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  file: KnowledgeFile;
  onClose(): void;
  onDeleted(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(ownKnowledgeText.deleteFileTitle, {
        path: file.path,
      })}
      description={intl.formatMessage(ownKnowledgeText.deleteFileDescription)}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(ownKnowledgeText.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                await client.deleteKnowledgeFile(
                  orgId,
                  knowledge.knowledgeId,
                  file.fileId,
                  signal,
                );
              }).then((done) => done && onDeleted())
            }
          >
            {intl.formatMessage(ownKnowledgeText.deleteFileConfirm)}
          </Button>
        </>
      }
    >
      {error !== undefined && (
        <ErrorLine error={error} message={knowledgeErrorMessage(error)} />
      )}
    </AlertDialog>
  );
}
