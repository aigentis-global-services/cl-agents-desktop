import styles from "./Changesets.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";
import { richMessage } from "../../shared/rich-message";

const messages = plain(
  defineMessages({
    files: {
      id: "changesets.fileCount",
      defaultMessage: "{count, plural, one {# file} other {# files}}",
    },
    changed: {
      id: "changesets.filesChanged",
      defaultMessage:
        "{count, plural, one {# file} other {# files}} changed <counts></counts>",
    },
  }),
);

export function Counts({
  additions,
  deletions,
}: {
  additions: number;
  deletions: number;
}) {
  return (
    <span className={styles.counts}>
      <span className={styles.added}>+{additions}</span>
      <span className={styles.removed}>−{deletions}</span>
    </span>
  );
}

export const fileCount = (count: number) =>
  activeIntl().formatMessage(messages.files, { count });

/** "3 files changed +4 −1", as one message so a language can order it. */
export function ChangedSummary({
  count,
  additions,
  deletions,
}: {
  count: number;
  additions: number;
  deletions: number;
}) {
  return richMessage(messages.changed, {
    count,
    counts: () => <Counts additions={additions} deletions={deletions} />,
  });
}

export const totals = (
  files: readonly { additions: number; deletions: number }[],
) => ({
  additions: files.reduce((sum, file) => sum + file.additions, 0),
  deletions: files.reduce((sum, file) => sum + file.deletions, 0),
});
