import { m, t } from "./messages";
import { LinkIcon } from "../../shared/design-system/icons";
import { MenuIcon, MenuItem } from "../../shared/design-system/ui/Menu";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import { writeClipboardText } from "../../shared/clipboard";

/** The link carries no community; it opens in the recipient's selected one. */
export function ChannelCopyLinkMenuItem({ channelId }: { channelId: string }) {
  const notify = useToastNotification();
  return (
    <MenuItem
      onClick={() =>
        writeClipboardText(
          `colmenis://channel/${encodeURIComponent(channelId)}`,
        ).then(
          () => notify(t(m["copyLink.copied"]), "success"),
          () => notify(t(m["copyLink.failed"]), "error"),
        )
      }
    >
      <MenuIcon>
        <LinkIcon size={14} />
      </MenuIcon>
      {t(m["common.copyLink"])}
    </MenuItem>
  );
}
