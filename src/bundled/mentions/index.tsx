import { MentionCompletion } from "./MentionCompletion";
import { mentionQuery } from "./mention-query";
import type { PluginModule } from "../../plugins/api";
import { MentionPicker } from "./MentionPicker";
import { FolderCompletion, folderQuery } from "./FolderCompletion";
import { SkillCompletion, skillQuery } from "./SkillCompletion";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    mention: { id: "mentions.completionTitle", defaultMessage: "Mention" },
    folders: { id: "mentions.foldersTitle", defaultMessage: "Folders" },
    skills: { id: "mentions.skillsTitle", defaultMessage: "Skills" },
    mentions: { id: "mentions.pickerTitle", defaultMessage: "Mentions" },
  }),
);

export const inject = ["conversation"];
export const apply: PluginModule["apply"] = (ctx) => {
  ctx.conversation.registerCompletion({
    id: "typeahead",
    title: activeIntl().formatMessage(messages.mention),
    order: -10,
    match: ({ text, start }) => mentionQuery(text, start),
    component: MentionCompletion,
  });
  ctx.conversation.registerCompletion({
    id: "folders",
    title: activeIntl().formatMessage(messages.folders),
    match: ({ text, start }) => folderQuery(text, start),
    component: FolderCompletion,
  });
  ctx.conversation.registerCompletion({
    id: "skills",
    title: activeIntl().formatMessage(messages.skills),
    match: ({ text, start }) => skillQuery(text, start),
    component: SkillCompletion,
  });
  ctx.conversation.registerTool({
    id: "picker",
    title: activeIntl().formatMessage(messages.mentions),
    order: -10,
    component: ({
      session,
      scope,
      channelId,
      disabled,
      insertMention,
      insertMentions,
      inviteAgents,
      audience,
      focus,
    }) => (
      <MentionPicker
        session={session}
        scope={scope}
        channelId={channelId}
        disabled={disabled}
        inviteAgents={inviteAgents}
        audience={audience}
        select={insertMention}
        selectTeam={insertMentions}
        focusDraft={focus}
      />
    ),
  });
};
