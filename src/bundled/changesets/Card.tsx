import { useEffect, useState, useSyncExternalStore } from "react";
import type { ComposerAccessoryProps } from "../../features/conversation/contracts";
import { Button } from "../../shared/design-system/ui/Button";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import { targetFor } from "./target";
import type { Turn, TurnCheckout, Turns } from "./turns";
import { ChangedSummary, Counts, fileCount, totals } from "./Counts";
import styles from "./Changesets.module.css";
import { useLoaded } from "./useLoaded";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    aria: { id: "changesets.cardLabel", defaultMessage: "Changeset: {label}" },
    late: {
      id: "changesets.recordingLate",
      defaultMessage:
        "Recording began a moment after the agent started, so its first edits may be missing.",
    },
    shared: {
      id: "changesets.sharedCheckout",
      defaultMessage:
        "Another agent was working here too, so some of this may not be this turn's.",
    },
    couldnt: {
      id: "changesets.couldntRead",
      defaultMessage: "Couldn't read this changeset. {error}",
    },
    retry: { id: "changesets.tryAgain", defaultMessage: "Try again" },
    changedFiles: {
      id: "changesets.changedFiles",
      defaultMessage: "Changed files",
    },
    binary: { id: "changesets.binary", defaultMessage: "binary" },
    showFewer: { id: "changesets.showFewer", defaultMessage: "Show fewer" },
    showAll: {
      id: "changesets.showAll",
      defaultMessage: "Show all {count} files",
    },
  }),
);

const FIRST = 8;

/** Under an agent's last message in a turn: a card for each checkout the turn
 * changed. Nothing for any other message. */
export function TurnCards({
  turns,
  message,
  canOpen,
  open,
}: ComposerAccessoryProps & { turns: Turns }) {
  useSyncExternalStore(turns.subscribe, turns.version);
  useEffect(() => {
    if (message) turns.claim(message);
  });
  const cards = message ? turns.cardsFor(message.id) : [];
  if (!cards.length) return null;
  return (
    <div className={styles.cards}>
      {cards.flatMap((turn) =>
        turn.checkouts.map((checkout, index) =>
          checkout.files ? (
            <ChangesetCard
              key={`${turn.id}:${checkout.dir}:${checkout.prefix}`}
              turns={turns}
              turn={turn}
              checkout={checkout}
              index={index}
              canOpen={canOpen}
              open={open}
            />
          ) : null,
        ),
      )}
    </div>
  );
}

function ChangesetCard({
  turns,
  turn,
  checkout,
  index,
  canOpen,
  open,
}: {
  turns: Turns;
  turn: Turn;
  checkout: TurnCheckout;
  index: number;
  canOpen(target: string): boolean;
  open(target: string): boolean;
}) {
  const [all, setAll] = useState(false);
  const {
    value: files,
    error,
    retry,
  } = useLoaded(() => turns.summary(turn.id, index), [turns, turn.id, index]);
  const shown = files && !all ? files.slice(0, FIRST) : files;
  const sum = files && totals(files);
  const opens = canOpen(targetFor(turn.id, index));
  return (
    <section
      className={styles.card}
      aria-label={activeIntl().formatMessage(messages.aria, {
        label: checkout.label,
      })}
    >
      <InlineHeader
        level={4}
        title={checkout.label}
        subtitle={
          files && sum ? (
            <ChangedSummary count={files.length} {...sum} />
          ) : (
            fileCount(checkout.files ?? 0)
          )
        }
      />
      {checkout.late && (
        <p className={styles.note}>
          {activeIntl().formatMessage(messages.late)}
        </p>
      )}
      {checkout.shared && (
        <p className={styles.note}>
          {activeIntl().formatMessage(messages.shared)}
        </p>
      )}
      {error && (
        <div role="alert" className={styles.note}>
          <p>{activeIntl().formatMessage(messages.couldnt, { error })}</p>
          {retry && (
            <Button size="sm" variant="ghost" onClick={retry}>
              {activeIntl().formatMessage(messages.retry)}
            </Button>
          )}
        </div>
      )}
      {shown && (
        <ul
          className={styles.files}
          aria-label={activeIntl().formatMessage(messages.changedFiles)}
        >
          {shown.map((file) => (
            <li key={file.path}>
              <NavigationItem
                variant="row"
                label={file.path}
                title={file.from ? `${file.from} → ${file.path}` : file.path}
                disabled={!opens}
                onClick={() => open(targetFor(turn.id, index, file.path))}
                trailing={
                  file.binary ? (
                    activeIntl().formatMessage(messages.binary)
                  ) : (
                    <Counts {...file} />
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      {files && files.length > FIRST && (
        <Button size="sm" variant="ghost" onClick={() => setAll(!all)}>
          {all
            ? activeIntl().formatMessage(messages.showFewer)
            : activeIntl().formatMessage(messages.showAll, {
                count: files.length,
              })}
        </Button>
      )}
    </section>
  );
}
