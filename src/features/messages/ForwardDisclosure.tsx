import { LockIcon } from "../../shared/design-system/icons";
import styles from "./ForwardMessage.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    text: {
      id: "messages.forwardDisclosure.text",
      defaultMessage:
        "{audience} will be able to read this message, even if they can’t see where it came from.",
    },
  }),
);

export function ForwardDisclosure({
  id,
  audience,
}: {
  id?: string;
  audience: string;
}) {
  return (
    <p id={id} className={`text-body-sm ${styles.privacy}`}>
      <LockIcon size={14} aria-hidden="true" />
      <span>{activeIntl().formatMessage(uiText.text, { audience })}</span>
    </p>
  );
}
