import type {
  ConversationExtensions,
  ComposerTool,
  ComposerCompletion,
} from "../../features/conversation/contracts";
import type { Contribution } from "../../plugins/contributions";
import type { GifRequests } from "../../features/relay/gifs";
import { EmojiPicker } from "../emoji/EmojiPicker";
import { EmojiCompletion } from "../emoji/EmojiCompletion";
import { emojiQuery } from "../emoji/emoji-query";
import { MentionPicker } from "../mentions/MentionPicker";
import { MentionCompletion } from "../mentions/MentionCompletion";
import { mentionQuery } from "../mentions/mention-query";
import { ChannelCompletion } from "../channels/ChannelCompletion";
import { channelQuery } from "../channels/channel-query";
import { ResourcePicker } from "../repos/ResourcePicker";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    emoji: { id: "huddles.extEmoji", defaultMessage: "Emoji" },
    mentions: { id: "huddles.extMentions", defaultMessage: "Mentions" },
    issues: {
      id: "huddles.extIssues",
      defaultMessage: "Issues and pull requests",
    },
    mention: { id: "huddles.extMention", defaultMessage: "Mention" },
    channel: { id: "huddles.extChannel", defaultMessage: "Channel" },
  }),
);

/** Native companions reuse bundled tools only while their main-app contribution is enabled. */
const tools = (gifRequests?: GifRequests): Record<string, ComposerTool> => ({
  "colmenis.emoji/picker": {
    id: "picker",
    title: activeIntl().formatMessage(messages.emoji),
    component: ({ session, scope, disabled, insertText }) => (
      <EmojiPicker
        session={session}
        scope={scope}
        gifRequests={gifRequests}
        disabled={disabled}
        insert={insertText}
      />
    ),
  },
  "colmenis.mentions/picker": {
    id: "picker",
    title: activeIntl().formatMessage(messages.mentions),
    order: -10,
    component: ({
      session,
      scope,
      channelId,
      disabled,
      inviteAgents,
      insertMention,
    }) => (
      <MentionPicker
        session={session}
        scope={scope}
        channelId={channelId}
        disabled={disabled}
        inviteAgents={inviteAgents}
        select={insertMention}
      />
    ),
  },
  "colmenis.repos/resources": {
    id: "resources",
    title: activeIntl().formatMessage(messages.issues),
    component: ResourcePicker,
  },
});
const completions: Record<string, ComposerCompletion> = {
  "colmenis.emoji/typeahead": {
    id: "typeahead",
    title: activeIntl().formatMessage(messages.emoji),
    order: 0,
    match: ({ text, start }) => emojiQuery(text, start),
    component: EmojiCompletion,
  },
  "colmenis.mentions/typeahead": {
    id: "typeahead",
    title: activeIntl().formatMessage(messages.mention),
    order: -10,
    match: ({ text, start }) => mentionQuery(text, start),
    component: MentionCompletion,
  },
  "colmenis.channels/channel-typeahead": {
    id: "channel-typeahead",
    title: activeIntl().formatMessage(messages.channel),
    match: ({ text, start }) => channelQuery(text, start),
    component: ChannelCompletion,
  },
};
export function huddleComposerExtensions(enabled: {
  tools: readonly string[];
  completions: readonly string[];
  gifRequests?: GifRequests;
}): ConversationExtensions {
  function reader<T>(catalog: Record<string, T>, keys: readonly string[]) {
    const entries: Contribution<T>[] = keys.flatMap((key) =>
      catalog[key]
        ? [
            {
              ...catalog[key],
              key,
              pluginId: key.split("/")[0] ?? "",
              revision: "bundled",
            },
          ]
        : [],
    );
    return { snapshot: () => entries, subscribe: () => () => {} };
  }
  return {
    tools: reader(tools(enabled.gifRequests), enabled.tools),
    completions: reader(completions, enabled.completions),
    inline: reader({}, []),
  };
}
