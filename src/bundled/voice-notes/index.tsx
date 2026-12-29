import { MicrophoneIcon } from "../../shared/design-system/icons";
import type { PluginModule } from "../../plugins/api";
import { VoiceCapture } from "./VoiceCapture";
import { VoiceNoteCard } from "./VoiceNoteCard";
import { isVoiceNoteAttachment } from "./audio";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    tool: { id: "voiceNotes.toolTitle", defaultMessage: "Voice Notes" },
    record: { id: "voiceNotes.record", defaultMessage: "Record voice note" },
    player: { id: "voiceNotes.playerTitle", defaultMessage: "Voice note" },
  }),
);

export const inject = ["conversation"];
export const apply: PluginModule["apply"] = (ctx) => {
  ctx.conversation.registerTool({
    id: "recorder",
    title: activeIntl().formatMessage(messages.tool),
    order: 10,
    component: ({ session, disabled, capture, focus }) =>
      session.attachments && capture ? (
        <IconButton
          type="button"
          size="sm"
          aria-label={activeIntl().formatMessage(messages.record)}
          title={activeIntl().formatMessage(messages.record)}
          disabled={disabled}
          onClick={() =>
            capture(({ accept, cancel }) => (
              <VoiceCapture
                accept={(recording) => {
                  const accepted = accept(recording);
                  if (accepted) focus();
                  return accepted;
                }}
                cancel={() => {
                  cancel();
                  focus();
                }}
              />
            ))
          }
          icon={<MicrophoneIcon size={16} aria-hidden="true" />}
        />
      ) : null,
  });
  ctx.conversation.registerAttachment({
    id: "player",
    title: activeIntl().formatMessage(messages.player),
    matches: (attachment) =>
      attachment.voiceNote === true ||
      isVoiceNoteAttachment({
        m: attachment.mime ?? "",
        filename: attachment.name ?? "",
      }),
    component: ({ attachment, source, onRemove }) => (
      <VoiceNoteCard
        source={source}
        downloadName={attachment.name ?? ""}
        {...(attachment.duration === undefined
          ? {}
          : { duration: attachment.duration })}
        {...(attachment.waveform ? { waveform: attachment.waveform } : {})}
        {...(onRemove ? { onRemove } : {})}
      />
    ),
  });
};
