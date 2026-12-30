import { useCallback, useEffect, useRef, useState } from "react";
import type { ChannelFiles } from "./client";
import { joinPath } from "./paths";
import type { FileEntry } from "./types";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    unfinished: {
      id: "channelFiles.uploads.unfinished",
      defaultMessage: "Upload did not finish.",
    },
  }),
);

export type Upload = Readonly<{
  id: number;
  name: string;
  status: "waiting" | "uploading" | "failed";
  /** Fraction of bytes sent, when the host reports them. */
  progress?: number | undefined;
  error?: string | undefined;
}>;

const CONCURRENT = 2;

/** Uploads the viewer picked or dropped, two at a time, into the folder that
 * was open when they chose. A failed one stays listed until dismissed. */
export function useUploads(
  files: ChannelFiles | undefined,
  channelId: string,
  done: (entry: FileEntry, replaced: boolean) => void,
  known: (path: string) => boolean,
) {
  const [uploads, setUploads] = useState<readonly Upload[]>([]);
  const queue = useRef<{ id: number; file: File; directory: string }[]>([]);
  const running = useRef(0);
  const serial = useRef(0);
  const controller = useRef(new AbortController());
  const latest = useRef({ files, channelId, done, known });
  latest.current = { files, channelId, done, known };

  const patch = useCallback((id: number, change: Partial<Upload> | null) => {
    setUploads((list) =>
      change === null
        ? list.filter((item) => item.id !== id)
        : list.map((item) => (item.id === id ? { ...item, ...change } : item)),
    );
  }, []);

  const pump = useCallback(() => {
    while (running.current < CONCURRENT && queue.current.length) {
      const job = queue.current.shift();
      const { files, channelId, done, known } = latest.current;
      if (!job || !files) return;
      running.current++;
      patch(job.id, { status: "uploading" });
      const replaced = known(joinPath(job.directory, job.file.name));
      files
        .upload(
          channelId,
          job.file,
          job.directory,
          controller.current.signal,
          (sent, total) =>
            patch(job.id, { progress: total ? sent / total : undefined }),
        )
        .then(
          (entry) => {
            patch(job.id, null);
            done(entry, replaced);
          },
          (error: unknown) => {
            if (controller.current.signal.aborted) return;
            patch(job.id, {
              status: "failed",
              error:
                error instanceof Error
                  ? error.message
                  : activeIntl().formatMessage(uiText.unfinished),
            });
          },
        )
        .finally(() => {
          running.current--;
          pump();
        });
    }
  }, [patch]);

  useEffect(() => {
    // A development remount runs this again after the cleanup aborted.
    controller.current = new AbortController();
    const own = controller.current;
    return () => own.abort();
  }, []);

  return {
    uploads,
    add(selected: readonly File[], directory: string) {
      const added = selected.map((file) => ({
        id: ++serial.current,
        file,
        directory,
      }));
      queue.current.push(...added);
      setUploads((list) => [
        ...list,
        ...added.map(({ id, file }) => ({
          id,
          name: file.name,
          status: "waiting" as const,
        })),
      ]);
      pump();
    },
    dismiss: (id: number) => patch(id, null),
  };
}
