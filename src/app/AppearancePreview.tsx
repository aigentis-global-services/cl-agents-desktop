import type { MessageDensity, MessageWidth } from "../shared/theme/service";
import styles from "./AppearancePreview.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsAppearancePreview: {
      id: "settings.appearance.preview",
      defaultMessage: "Appearance preview",
    },
    settingsAppearancePreviewCaption: {
      id: "settings.appearance.previewCaption",
      defaultMessage:
        "Illustrated preview of your current mode, accent, contrast, and {layout}",
    },
    settingsAppearancePreviewCompact: {
      id: "settings.appearance.previewCompact",
      defaultMessage:
        "Compact flat-list messages use the full conversation width.",
    },
    settingsAppearancePreviewDefault: {
      id: "settings.appearance.previewDefault",
      defaultMessage:
        "Default bubble messages at {width, select, narrow {narrow} wide {wide} other {{width}}} width.",
    },
  }),
);

/** Decorative app sketch using the same semantic colors as the live interface. */
export function AppearancePreview({
  messageWidth,
  density,
  embedded = false,
}: {
  messageWidth: MessageWidth;
  density: MessageDensity;
  /** Join the preview to the related preference group. */
  embedded?: boolean;
}) {
  const intl = activeIntl();
  const effectiveWidth = density === "compact" ? "wide" : messageWidth;
  return (
    <figure
      className={styles.preview}
      data-embedded={embedded || undefined}
      aria-label={intl.formatMessage(messages.settingsAppearancePreview)}
    >
      <div className={styles.scene} inert aria-hidden="true">
        <div className={styles.sidebar}>
          <div className={styles.workspace}>
            <i />
            <span />
          </div>
          <div className={styles.nav}>
            <span />
          </div>
          <div className={styles.nav} data-selected>
            <span />
          </div>
          <div className={styles.nav}>
            <span />
          </div>
        </div>
        <div className={styles.conversation}>
          <div className={styles.heading}>
            <span />
          </div>
          <div
            className={styles.messageColumn}
            data-message-width={effectiveWidth}
            data-message-density={density}
          >
            <div className={styles.messages}>
              <div className={styles.received}>
                <i className={styles.avatar} />
                <div className={styles.bubble}>
                  <span />
                  <span />
                  <span className={styles.link} />
                </div>
              </div>
              <div className={styles.bubble} data-own>
                <span />
                <span />
              </div>
            </div>
            <div className={styles.composer}>
              <span />
              <i />
            </div>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        {intl.formatMessage(messages.settingsAppearancePreviewCaption, {
          layout:
            density === "compact"
              ? intl.formatMessage(messages.settingsAppearancePreviewCompact)
              : intl.formatMessage(messages.settingsAppearancePreviewDefault, {
                  width: messageWidth,
                }),
        })}
      </figcaption>
    </figure>
  );
}
