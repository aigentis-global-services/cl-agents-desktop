import styles from "./IdentitySetup.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: { id: "onboarding.progress.title", defaultMessage: "Getting ready" },
  }),
);

export function SetupProgress({ label }: { label: string }) {
  const intl = activeIntl();
  return (
    <div className={styles.progress}>
      <span className={styles.loadingBee} aria-hidden="true" />
      <h1
        id="welcome-title"
        tabIndex={-1}
        className="text-heading text-standard"
      >
        {intl.formatMessage(messages.title)}
      </h1>
      <span role="status" className="sr-only">
        {label}
      </span>
    </div>
  );
}
