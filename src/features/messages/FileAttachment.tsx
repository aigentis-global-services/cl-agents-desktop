import type { FileCardProps } from "../conversation/contracts";
import {
  IconButton,
  type IconButtonProps,
} from "../../shared/design-system/ui/IconButton";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import {
  ArrowUpRightIcon,
  ArrowsClockwiseIcon,
  CheckIcon,
  CircleNotchIcon,
  DownloadIcon,
  FolderOpenIcon,
} from "../../shared/design-system/icons/index";
import {
  ContextMenuRoot,
  ContextMenuTrigger,
  MenuIcon,
  MenuItem,
  MenuPopup,
} from "../../shared/design-system/ui/Menu";
import { FileTypeIcon } from "./FileTypeIcon";
import fileIconStyles from "./FileTypeIcon.module.css";
import type { Attachment } from "../relay/contracts";
import { isApplePlatform } from "../shortcuts/format";
import {
  isNativeMediaSource,
  isProxySource,
  safeOpenUrl,
} from "./attachment-source";
import styles from "./Messages.module.css";
import {
  downloadNativeMedia,
  openSavedDownload,
  savedDownloadStatus,
  subscribeSavedDownloads,
} from "./native-download";
import { useNativeDownload, type DownloadState } from "./use-native-download";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    file: { id: "messages.fileAttachment.file", defaultMessage: "File" },
    retryDownload: {
      id: "messages.fileAttachment.retryDownload",
      defaultMessage: "Retry download {name}",
    },
    downloadName: {
      id: "messages.fileAttachment.downloadName",
      defaultMessage: "Download {name}",
    },
    preview: {
      id: "messages.fileAttachment.preview",
      defaultMessage: "Preview {name}",
    },
    downloading: {
      id: "messages.fileAttachment.downloading",
      defaultMessage: "Downloading…",
    },
    saved: {
      id: "messages.fileAttachment.saved",
      defaultMessage: "Saved to Downloads",
    },
    failedRetry: {
      id: "messages.fileAttachment.failedRetry",
      defaultMessage: "Couldn’t download · Retry",
    },
    downloadedSize: {
      id: "messages.fileAttachment.downloadedSize",
      defaultMessage: "{size} · Downloaded",
    },
    downloaded: {
      id: "messages.fileAttachment.downloaded",
      defaultMessage: "Downloaded",
    },
    moved: {
      id: "messages.fileAttachment.moved",
      defaultMessage: "Moved or changed · Download again",
    },
    openFailed: {
      id: "messages.fileAttachment.openFailed",
      defaultMessage: "Couldn’t open · Try again",
    },
    checking: {
      id: "messages.fileAttachment.checking",
      defaultMessage: "Checking…",
    },
    downloadFile: {
      id: "messages.fileAttachment.downloadFile",
      defaultMessage: "Download file",
    },
    openFile: {
      id: "messages.fileAttachment.openFile",
      defaultMessage: "Open file",
    },
    unavailable: {
      id: "messages.fileAttachment.unavailable",
      defaultMessage: "File unavailable",
    },
    openName: {
      id: "messages.fileAttachment.openName",
      defaultMessage: "Open {name}",
    },
    announceDownloading: {
      id: "messages.fileAttachment.announceDownloading",
      defaultMessage: "Downloading {name}",
    },
    announceSaved: {
      id: "messages.fileAttachment.announceSaved",
      defaultMessage: "Saved {name} to Downloads",
    },
    announceFailed: {
      id: "messages.fileAttachment.announceFailed",
      defaultMessage: "Couldn’t download {name}. Try again.",
    },
    movedNotice: {
      id: "messages.fileAttachment.movedNotice",
      defaultMessage: "{name} was moved or changed. Download it again.",
    },
    openFailedNotice: {
      id: "messages.fileAttachment.openFailedNotice",
      defaultMessage: "Couldn’t open {name}. Try again.",
    },
    checkingNotice: {
      id: "messages.fileAttachment.checkingNotice",
      defaultMessage: "Checking for a saved copy of {name}",
    },
    actionLabel: {
      id: "messages.fileAttachment.actionLabel",
      defaultMessage:
        "{action, select, retry {Retry download} open {Open} other {Download}} {name}",
    },
    showFinder: {
      id: "messages.fileAttachment.showFinder",
      defaultMessage: "Show in Finder",
    },
    showFolder: {
      id: "messages.fileAttachment.showFolder",
      defaultMessage: "Show in folder",
    },
    open: { id: "messages.fileAttachment.open", defaultMessage: "Open" },
    downloadAgain: {
      id: "messages.fileAttachment.downloadAgain",
      defaultMessage: "Download again",
    },
  }),
);

/** A native file card. `checking` has not heard yet whether a saved copy
 * exists, and `choosing` is a click waiting to hear. `ready` has a copy to
 * open; `moved` lost it; `failedAgain` kept its copy when Download again failed. */
type FileCardState =
  | "checking"
  | "choosing"
  | "idle"
  | "pending"
  | "ready"
  | "moved"
  | "openFailed"
  | "failed"
  | "failedAgain";

/** How long a click or a failed download waits to hear about a saved copy. */
const SAVED_ANSWER_LIMIT_MS = 5000;

/** Whether the host has a saved copy; none when it fails or does not answer. */
function hasSavedCopy(source: string, name: string) {
  return new Promise<boolean>((resolve) => {
    const limit = setTimeout(resolve, SAVED_ANSWER_LIMIT_MS, false);
    void savedDownloadStatus(source, name)
      .catch(() => false)
      .then((saved) => {
        clearTimeout(limit);
        resolve(saved);
      });
  });
}

export function formatFileSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  if (size < 1024 * 1024 * 1024)
    return `${Math.round(size / (1024 * 1024))} MB`;
  return `${Math.round(size / (1024 * 1024 * 1024))} GB`;
}

function mimeLabel(mime: string | undefined): string | undefined {
  if (!mime) return undefined;
  const [type, subtype] = mime.split("/");
  if (!type || !subtype) return undefined;
  if (subtype === "pdf") return "PDF file";
  if (!/^[a-z0-9]+$/i.test(subtype)) return undefined;
  return `${subtype.toUpperCase()} file`;
}

export function FileAttachment({
  attachment,
  source,
  onOpenLink,
  onPreview,
  typeLabel,
}: Omit<FileCardProps, "source"> & { source: string | undefined }) {
  const displayName =
    attachment.name ??
    mimeLabel(attachment.mime) ??
    activeIntl().formatMessage(uiText.file);
  const nativeSource = source ? isNativeMediaSource(source) : false;
  const proxySource = source ? isProxySource(source) || nativeSource : false;
  const externalSource = !!source && safeOpenUrl(source) && !proxySource;
  if (source && !proxySource && !externalSource)
    return (
      <UnavailableFileAttachment
        displayName={displayName}
        attachment={attachment}
      />
    );

  if (source && proxySource && onPreview) {
    const renderPreview = (
      state: DownloadState = "idle",
      download?: () => Promise<void>,
    ) => {
      const action = {
        "aria-label":
          state === "failed"
            ? activeIntl().formatMessage(uiText.retryDownload, {
                name: displayName,
              })
            : activeIntl().formatMessage(uiText.downloadName, {
                name: displayName,
              }),
        title: activeIntl().formatMessage(uiText.downloadName, {
          name: displayName,
        }),
        icon:
          state === "failed" ? (
            <ArrowsClockwiseIcon aria-hidden="true" />
          ) : state === "saved" ? (
            <CheckIcon aria-hidden="true" />
          ) : (
            <DownloadIcon aria-hidden="true" />
          ),
        shape: "row-end",
      } satisfies IconButtonProps;
      return (
        <div className={styles.filePreviewAttachment}>
          {/* Unselectable, so a copied selection leaves it out; the macOS
              app's engine does not report that style to the copy walk. */}
          <div className={styles.filePreviewMain} data-copy-skip>
            <NavigationItem
              aria-label={activeIntl().formatMessage(uiText.preview, {
                name: displayName,
              })}
              icon={
                <span className={fileIconStyles.slot}>
                  <FileTypeIcon name={attachment.name} mime={attachment.mime} />
                </span>
              }
              label={
                <span className={styles.fileAttachmentBody}>
                  <span
                    className={styles.fileAttachmentName}
                    title={displayName}
                  >
                    {displayName}
                  </span>
                  <span className={styles.fileAttachmentMeta}>
                    {state === "pending" ? (
                      activeIntl().formatMessage(uiText.downloading)
                    ) : state === "saved" ? (
                      activeIntl().formatMessage(uiText.saved)
                    ) : state === "failed" ? (
                      activeIntl().formatMessage(uiText.failedRetry)
                    ) : (
                      <>
                        {typeLabel ??
                          mimeLabel(attachment.mime) ??
                          activeIntl().formatMessage(uiText.file)}
                        {attachment.size !== undefined &&
                          ` · ${formatFileSize(attachment.size)}`}
                      </>
                    )}
                  </span>
                </span>
              }
              onClick={onPreview}
            />
          </div>
          <span className={styles.fileDownloadAction}>
            {nativeSource ? (
              <IconButton
                {...action}
                loading={state === "pending"}
                onClick={() => void download?.()}
              />
            ) : (
              <IconButton
                {...action}
                nativeButton={false}
                role="link"
                render={<a href={source} download={attachment.name ?? ""} />}
              />
            )}
          </span>
        </div>
      );
    };
    return nativeSource ? (
      <NativeDownloadAction
        key={JSON.stringify([source, attachment.name])}
        source={source}
        name={attachment.name ?? ""}
        displayName={displayName}
      >
        {renderPreview}
      </NativeDownloadAction>
    ) : (
      renderPreview()
    );
  }

  const content = (state: FileCardState = "idle") => (
    <>
      <span className={fileIconStyles.slot}>
        <FileTypeIcon name={attachment.name} mime={attachment.mime} />
      </span>
      <span className={styles.fileAttachmentBody}>
        <span className={styles.fileAttachmentName}>{displayName}</span>
        {/* A copied selection leaves this out: it would run into the name. */}
        <span className={styles.fileAttachmentMeta} data-copy-skip>
          {state === "pending"
            ? activeIntl().formatMessage(uiText.downloading)
            : state === "ready"
              ? attachment.size
                ? activeIntl().formatMessage(uiText.downloadedSize, {
                    size: formatFileSize(attachment.size),
                  })
                : activeIntl().formatMessage(uiText.downloaded)
              : state === "moved"
                ? activeIntl().formatMessage(uiText.moved)
                : state === "openFailed"
                  ? activeIntl().formatMessage(uiText.openFailed)
                  : state === "failed"
                    ? activeIntl().formatMessage(uiText.failedRetry)
                    : state === "choosing"
                      ? activeIntl().formatMessage(uiText.checking)
                      : source
                        ? attachment.size
                          ? formatFileSize(attachment.size)
                          : proxySource
                            ? activeIntl().formatMessage(uiText.downloadFile)
                            : activeIntl().formatMessage(uiText.openFile)
                        : activeIntl().formatMessage(uiText.unavailable)}
        </span>
      </span>
      {state === "pending" || state === "choosing" ? (
        <CircleNotchIcon
          size={20}
          className="motion-safe:animate-spin"
          aria-hidden="true"
        />
      ) : state === "failed" || state === "openFailed" ? (
        <ArrowsClockwiseIcon size={20} aria-hidden="true" />
      ) : proxySource && state !== "ready" ? (
        <DownloadIcon size={20} aria-hidden="true" />
      ) : (
        <ArrowUpRightIcon size={20} aria-hidden="true" />
      )}
    </>
  );
  if (!source)
    return (
      <UnavailableFileAttachment
        displayName={displayName}
        attachment={attachment}
      />
    );
  if (externalSource)
    return (
      <a
        className={styles.fileAttachment}
        href={source}
        target="_blank"
        rel="noreferrer"
        aria-label={activeIntl().formatMessage(uiText.openName, {
          name: displayName,
        })}
        title={displayName}
        // A copied selection labels the link with this, not its text, which
        // runs the name into the size.
        data-link-label={displayName}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          if (onOpenLink(source)) event.preventDefault();
        }}
      >
        {content()}
      </a>
    );
  if (nativeSource)
    return (
      <NativeFileDownload
        key={JSON.stringify([source, attachment.name])}
        source={source}
        name={attachment.name ?? ""}
        displayName={displayName}
      >
        {content}
      </NativeFileDownload>
    );
  return (
    <a
      className={styles.fileAttachment}
      href={source}
      download={attachment.name ?? ""}
      aria-label={activeIntl().formatMessage(uiText.downloadName, {
        name: displayName,
      })}
      title={displayName}
    >
      {content()}
    </a>
  );
}

/** The download action beside a preview card: a source/name change mounts a
 * fresh download lifetime, retiring old results. */
function NativeDownloadAction({
  source,
  name,
  displayName,
  children,
}: {
  source: string;
  name: string;
  displayName: string;
  children(state: DownloadState, download: () => Promise<void>): ReactNode;
}) {
  const { state, download } = useNativeDownload(source, name);
  const announcement =
    state === "pending"
      ? activeIntl().formatMessage(uiText.announceDownloading, {
          name: displayName,
        })
      : state === "saved"
        ? activeIntl().formatMessage(uiText.announceSaved, {
            name: displayName,
          })
        : state === "failed"
          ? activeIntl().formatMessage(uiText.announceFailed, {
              name: displayName,
            })
          : "";
  return (
    <>
      {children(state, download)}
      {/* Not shown, so not copied by a selection that runs past the card. */}
      <span
        className="sr-only"
        role={state === "failed" ? "alert" : "status"}
        data-copy-skip
      >
        {announcement}
      </span>
    </>
  );
}

/** A source/name change mounts a fresh download lifetime, retiring old results.
 * The host remembers where it saved the file; once saved, a click opens that
 * copy and the context menu shows it in its folder or downloads it again.
 * Until the host has said whether a copy exists, the card looks ready to
 * download, and a click asks before it opens or downloads. */
function NativeFileDownload({
  source,
  name,
  displayName,
  children,
}: {
  source: string;
  name: string;
  displayName: string;
  children(state: FileCardState): ReactNode;
}) {
  const [state, setState] = useState<FileCardState>("checking");
  // Only this card's own actions are announced, never a status found on mount.
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState<HTMLButtonElement>();
  const trigger = useRef<HTMLButtonElement>(null);
  // Counts status requests and actions. A status is stale once a later one
  // was asked, an action started, or the card unmounted.
  const generation = useRef(0);
  const busy = useRef(false);
  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      // The action in progress decides the state it ends in.
      if (busy.current) return;
      generation.current += 1;
      const asked = generation.current;
      // `saved` is undefined when the host could not say.
      const answer = (saved?: boolean) => {
        if (!mounted || asked !== generation.current) return;
        setState((current) =>
          saved
            ? "ready"
            : current === "checking" || (saved === false && current === "ready")
              ? "idle"
              : current,
        );
      };
      savedDownloadStatus(source, name).then(answer, () => answer());
    };
    refresh();
    const stop = subscribeSavedDownloads(refresh);
    return () => {
      mounted = false;
      stop();
    };
  }, [source, name]);
  const run = async (action: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    generation.current += 1;
    try {
      await action();
    } finally {
      busy.current = false;
    }
  };
  const save = async () => {
    setState("pending");
    setNotice(
      activeIntl().formatMessage(uiText.announceDownloading, {
        name: displayName,
      }),
    );
    try {
      await downloadNativeMedia(source, name);
      setState("ready");
      setNotice(
        activeIntl().formatMessage(uiText.announceSaved, { name: displayName }),
      );
    } catch {
      // A failed Download again leaves the earlier copy, and its menu.
      setState((await hasSavedCopy(source, name)) ? "failedAgain" : "failed");
      setNotice(
        activeIntl().formatMessage(uiText.announceFailed, {
          name: displayName,
        }),
      );
    }
  };
  const show = async (reveal: boolean) => {
    try {
      if ((await openSavedDownload(source, name, reveal)) === "moved") {
        setState("moved");
        setNotice(
          activeIntl().formatMessage(uiText.movedNotice, { name: displayName }),
        );
      } else {
        setState("ready");
        setNotice("");
      }
    } catch {
      setState("openFailed");
      setNotice(
        activeIntl().formatMessage(uiText.openFailedNotice, {
          name: displayName,
        }),
      );
    }
  };
  const download = () => run(save);
  const open = (reveal: boolean) => run(() => show(reveal));
  /** A click before the first answer asks for itself, so it cannot download
   * a file that is already saved. */
  const choose = () =>
    run(async () => {
      setState("choosing");
      setNotice(
        activeIntl().formatMessage(uiText.checkingNotice, {
          name: displayName,
        }),
      );
      await ((await hasSavedCopy(source, name)) ? show(false) : save());
    });
  const saved = state === "ready" || state === "openFailed";
  const menu = saved || state === "failedAgain";
  const retry = state === "failed" || state === "failedAgain";
  const working = state === "pending" || state === "choosing";
  const alert = retry || state === "moved" || state === "openFailed";
  return (
    <ContextMenuRoot
      open={menuOpen}
      onOpenChange={setMenuOpen}
      disabled={!menu}
    >
      <ContextMenuTrigger
        render={
          <button
            ref={trigger}
            type="button"
            className={styles.fileAttachment}
            aria-label={activeIntl().formatMessage(uiText.actionLabel, {
              action: retry ? "retry" : saved ? "open" : "download",
              name: displayName,
            })}
            aria-disabled={working}
            aria-busy={working}
            title={displayName}
            onClick={() =>
              void (state === "checking"
                ? choose()
                : saved
                  ? open(false)
                  : download())
            }
          >
            {children(retry ? "failed" : state)}
          </button>
        }
        onContextMenu={() => setMenuAnchor(undefined)}
        onTouchStart={() => setMenuAnchor(undefined)}
        onKeyDown={(event) => {
          if (
            menu &&
            (event.key === "ContextMenu" ||
              (event.shiftKey && event.key === "F10"))
          ) {
            event.preventDefault();
            setMenuAnchor(trigger.current ?? undefined);
            setMenuOpen(true);
          }
        }}
      />
      {/* Not shown, so not copied by a selection that runs past the card. */}
      <span
        className="sr-only"
        role={alert ? "alert" : "status"}
        data-copy-skip
      >
        {notice}
      </span>
      <MenuPopup size="compact" anchor={menuAnchor} finalFocus={trigger}>
        <MenuItem onClick={() => void open(false)}>
          <MenuIcon>
            <ArrowUpRightIcon size={16} />
          </MenuIcon>
          {activeIntl().formatMessage(uiText.open)}
        </MenuItem>
        <MenuItem onClick={() => void open(true)}>
          <MenuIcon>
            <FolderOpenIcon size={16} />
          </MenuIcon>
          {isApplePlatform(navigator.platform)
            ? activeIntl().formatMessage(uiText.showFinder)
            : activeIntl().formatMessage(uiText.showFolder)}
        </MenuItem>
        <MenuItem onClick={() => void download()}>
          <MenuIcon>
            <DownloadIcon size={16} />
          </MenuIcon>
          {activeIntl().formatMessage(uiText.downloadAgain)}
        </MenuItem>
      </MenuPopup>
    </ContextMenuRoot>
  );
}

function UnavailableFileAttachment({
  displayName,
  attachment,
}: {
  displayName: string;
  attachment: Attachment;
}) {
  return (
    <span className={styles.fileAttachment} role="status" title={displayName}>
      <span className={fileIconStyles.slot}>
        <FileTypeIcon name={attachment.name} mime={attachment.mime} />
      </span>
      <span className={styles.fileAttachmentBody}>
        <span className={styles.fileAttachmentName}>{displayName}</span>
        <span className={styles.fileAttachmentMeta} data-copy-skip>
          {activeIntl().formatMessage(uiText.unavailable)}
        </span>
      </span>
    </span>
  );
}
