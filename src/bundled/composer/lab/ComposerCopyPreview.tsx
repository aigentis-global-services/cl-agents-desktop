import { useState } from "react";
import { MessageComposer } from "../../../features/messages/MessageComposer";
import { Select } from "../../../shared/design-system/ui/Select";
import { useComposerFixture } from "./fixture";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    channel: { id: "composerLab.groupChannel", defaultMessage: "Channel" },
    chat: { id: "composerLab.groupChat", defaultMessage: "Chat" },
    newMessage: {
      id: "composerLab.channelNew",
      defaultMessage: "Channel · New message",
    },
    channelReply: {
      id: "composerLab.channelReply",
      defaultMessage: "Channel · Reply",
    },
    chatReply: { id: "composerLab.chatReply", defaultMessage: "Chat · Reply" },
    thisChat: { id: "composerLab.thisChat", defaultMessage: "this chat" },
    previewContext: {
      id: "composerLab.previewContext",
      defaultMessage: "Preview context",
    },
    hint: {
      id: "composerLab.namesakeHint",
      defaultMessage:
        "Try mentioning both people named Alice or both agents named Honey. Adding the second namesake reveals a short public key on both chips.",
    },
  }),
);

const CONTEXTS = () =>
  [
    {
      group: "Channel",
      value: "channel-start",
      label: activeIntl().formatMessage(messages.newMessage),
      copy: "colmenis-design",
      threadRootId: undefined,
    },
    {
      group: "Channel",
      value: "channel-reply",
      label: activeIntl().formatMessage(messages.channelReply),
      copy: "colmenis-design",
      threadRootId: "preview-thread",
    },
    {
      group: "Chat",
      value: "session-reply",
      label: activeIntl().formatMessage(messages.chatReply),
      copy: activeIntl().formatMessage(messages.thisChat),
      threadRootId: "preview-session",
    },
  ] as const;
const groups = () =>
  (["Channel", "Chat"] as const).map((group) => ({
    label: activeIntl().formatMessage(
      group === "Channel" ? messages.channel : messages.chat,
    ),
    options: CONTEXTS().filter((context) => context.group === group),
  }));

export function ComposerCopyPreview() {
  const [value, setValue] = useState<string>("channel-start");
  const context =
    CONTEXTS().find((candidate) => candidate.value === value) ?? CONTEXTS()[0];
  const props = useComposerFixture({
    channelName: context.copy,
    ...(context.threadRootId ? { threadRootId: context.threadRootId } : {}),
  });
  return (
    <div className="product-specimen">
      <Select
        label={activeIntl().formatMessage(messages.previewContext)}
        value={value}
        groups={groups()}
        onValueChange={setValue}
      />
      <p className="text-body-sm text-subtle">
        {activeIntl().formatMessage(messages.hint)}
      </p>
      <div className="composer-playground-stage">
        <MessageComposer key={context.value} {...props} />
      </div>
    </div>
  );
}
