import { isHeic } from "../relay/video-preparation";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import styles from "./ComposerAttachments.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    tryAgain: { id: "messages.ffmpeg.tryAgain", defaultMessage: "Try again" },
    retryUpload: {
      id: "messages.ffmpeg.retryUpload",
      defaultMessage: "Retry upload",
    },
    installOrUpdate: {
      id: "messages.ffmpeg.installOrUpdate",
      defaultMessage: "Install or update",
    },
    install: { id: "messages.ffmpeg.install", defaultMessage: "Install" },
    titleUpdate: {
      id: "messages.ffmpeg.titleUpdate",
      defaultMessage: "Install or update FFmpeg",
    },
    title: { id: "messages.ffmpeg.title", defaultMessage: "Install FFmpeg" },
    uploadFailed: {
      id: "messages.ffmpeg.uploadFailed",
      defaultMessage: "Upload failed for {name}.",
    },
    needsNewer: {
      id: "messages.ffmpeg.needsNewer",
      defaultMessage: "Colmenis needs FFmpeg 8 or newer to upload this photo.",
    },
    uses: {
      id: "messages.ffmpeg.uses",
      defaultMessage:
        "Colmenis uses FFmpeg to send voice notes, videos, and photos.",
    },
    installNewer: {
      id: "messages.ffmpeg.installNewer",
      defaultMessage:
        "Install FFmpeg 8 or newer on the computer running Colmenis, then retry or upload a JPEG.",
    },
    installPlain: {
      id: "messages.ffmpeg.installPlain",
      defaultMessage:
        "Install FFmpeg on the computer running Colmenis, then retry the upload.",
    },
    buttonLabel: {
      id: "messages.ffmpeg.buttonLabel",
      defaultMessage: "{label} for {name}",
    },
  }),
);

export function FfmpegInstall({
  file,
  disabled,
  retry,
  focusAttachment,
}: {
  file: File;
  disabled: boolean;
  retry(): void;
  focusAttachment?(button: HTMLButtonElement): void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selection = useRef<{ file: File } | null>(null);
  useLayoutEffect(() => {
    selection.current = { file };
    setBusy(false);
    setError("");
    return () => {
      selection.current = null;
    };
  }, [file]);
  const desktop =
    isTauri() &&
    !/^Linux/i.test(navigator.platform) &&
    window.location.pathname !== "/huddle.html";
  const needsUpdate =
    /\.(heic|heif)$/i.test(file.name) || /^image\/hei[cf]/.test(file.type);
  async function install() {
    const current = selection.current;
    if (!current) return;
    setBusy(true);
    try {
      if (desktop) {
        const header = new Uint8Array(
          await current.file.slice(0, 4096).arrayBuffer(),
        );
        if (selection.current !== current) return;
        await invoke("install_ffmpeg", {
          requireVersion8: isHeic(header, file.name),
        });
      }
      if (selection.current !== current) return;
      setError("");
      if (button.current && document.activeElement === button.current)
        focusAttachment?.(button.current);
      retry();
    } catch (cause) {
      if (selection.current !== current) return;
      setError(
        typeof cause === "string" ? cause : "Installation failed. Try again.",
      );
    } finally {
      if (selection.current === current) setBusy(false);
    }
  }
  const label = error
    ? activeIntl().formatMessage(uiText.tryAgain)
    : !desktop
      ? activeIntl().formatMessage(uiText.retryUpload)
      : needsUpdate
        ? activeIntl().formatMessage(uiText.installOrUpdate)
        : activeIntl().formatMessage(uiText.install);
  return (
    <div className={styles.encoderCard}>
      <div>
        <strong>
          {needsUpdate
            ? activeIntl().formatMessage(uiText.titleUpdate)
            : activeIntl().formatMessage(uiText.title)}
        </strong>
        <p role="alert">
          <span className="sr-only">
            {activeIntl().formatMessage(uiText.uploadFailed, {
              name: file.name,
            })}{" "}
          </span>
          {error ||
            (desktop
              ? needsUpdate
                ? activeIntl().formatMessage(uiText.needsNewer)
                : activeIntl().formatMessage(uiText.uses)
              : needsUpdate
                ? activeIntl().formatMessage(uiText.installNewer)
                : activeIntl().formatMessage(uiText.installPlain))}
        </p>
      </div>
      <Button
        ref={button}
        aria-label={activeIntl().formatMessage(uiText.buttonLabel, {
          label,
          name: file.name,
        })}
        variant="prominent"
        size="sm"
        disabled={disabled}
        loading={busy}
        onClick={() => void install()}
      >
        {label}
      </Button>
    </div>
  );
}
