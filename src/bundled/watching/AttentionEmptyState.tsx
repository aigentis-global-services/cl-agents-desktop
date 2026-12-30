import { EmptyState } from "../../shared/design-system/ui/EmptyState";
import { AttentionSonar } from "./AttentionSonar";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    start: { id: "watching.startWatching", defaultMessage: "Start watching" },
    title: { id: "watching.attention", defaultMessage: "Attention" },
    body: {
      id: "watching.emptyBody",
      defaultMessage:
        "Attention lets {name} watch for messages and updates across Colmenis, then act or notify you based on your instructions. Send {name} a message to get started.",
    },
  }),
);

export function AttentionEmptyState({
  name,
  picture,
}: {
  name: string;
  picture?: string | undefined;
}) {
  return (
    <section aria-label={activeIntl().formatMessage(messages.start)}>
      <EmptyState
        icon={
          <AttentionSonar name={name} picture={picture} size="large" hints />
        }
        title={activeIntl().formatMessage(messages.title)}
        description={activeIntl().formatMessage(messages.body, { name })}
      />
    </section>
  );
}
