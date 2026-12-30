import type { ReactNode } from "react";
import { MessageComposer } from "../../../features/messages/MessageComposer";
import { ComposerCopyPreview } from "./ComposerCopyPreview";
import { useComposerFixture } from "./fixture";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    playground: {
      id: "composerLab.playground",
      defaultMessage: "Composer playground",
    },
    states: { id: "composerLab.states", defaultMessage: "States" },
    statesHint: {
      id: "composerLab.statesHint",
      defaultMessage: "Hard-to-reach states of the same production composer.",
    },
    unavailable: {
      id: "composerLab.unavailable",
      defaultMessage: "Unavailable",
    },
    unavailableHint: {
      id: "composerLab.unavailableHint",
      defaultMessage: "Writing and sending are disabled in this conversation.",
    },
    readOnly: { id: "composerLab.readOnly", defaultMessage: "Read only" },
    readOnlyHint: {
      id: "composerLab.readOnlyHint",
      defaultMessage: "This connection can read but cannot send messages.",
    },
    validation: {
      id: "composerLab.validation",
      defaultMessage: "Validation and recovery",
    },
    validationHint: {
      id: "composerLab.validationHint",
      defaultMessage:
        "A rejected send leaves the draft intact so the person can retry.",
    },
    deliveryFailed: {
      id: "composerLab.deliveryFailed",
      defaultMessage: "Example delivery failed. Your message is still here.",
    },
    retryDraft: {
      id: "composerLab.retryDraft",
      defaultMessage: "Retry this message",
    },
  }),
);

function Example({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="product-specimen" aria-label={title}>
      <div className="product-specimen-heading">
        <h3 className="text-body font-semibold text-standard">{title}</h3>
        <p className="text-body-sm text-subtle">{description}</p>
      </div>
      {children}
    </section>
  );
}
function Unavailable() {
  const props = useComposerFixture({ disabled: true });
  return <MessageComposer {...props} />;
}
function ReadOnly() {
  const props = useComposerFixture();
  const session = {
    ...props.session,
    outbox: undefined,
  } as unknown as typeof props.session;
  return <MessageComposer {...props} session={session} />;
}
function ValidationError() {
  const props = useComposerFixture({
    initialDraft: activeIntl().formatMessage(messages.retryDraft),
  });
  const session = {
    ...props.session,
    messages: {
      ...props.session.messages,
      send: () => {
        throw new Error(activeIntl().formatMessage(messages.deliveryFailed));
      },
    },
  } as typeof props.session;
  return <MessageComposer {...props} session={session} />;
}
export function ComposerStateGallery() {
  return (
    <>
      <section
        className="product-section"
        aria-label={activeIntl().formatMessage(messages.playground)}
      >
        <ComposerCopyPreview />
      </section>
      <section
        className="product-section"
        aria-label={activeIntl().formatMessage(messages.states)}
      >
        <div className="product-section-heading">
          <h2 className="text-heading text-standard">
            {activeIntl().formatMessage(messages.states)}
          </h2>
          <p className="text-body text-subtle">
            {activeIntl().formatMessage(messages.statesHint)}
          </p>
        </div>
        <div className="product-specimens">
          <Example
            title={activeIntl().formatMessage(messages.unavailable)}
            description={activeIntl().formatMessage(messages.unavailableHint)}
          >
            <Unavailable />
          </Example>
          <Example
            title={activeIntl().formatMessage(messages.readOnly)}
            description={activeIntl().formatMessage(messages.readOnlyHint)}
          >
            <ReadOnly />
          </Example>
          <Example
            title={activeIntl().formatMessage(messages.validation)}
            description={activeIntl().formatMessage(messages.validationHint)}
          >
            <ValidationError />
          </Example>
        </div>
      </section>
    </>
  );
}
