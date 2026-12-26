import { useSyncExternalStore } from "react";
import type { Context } from "@deepseek-ai/cordis";
import type {
  ChannelLauncherProps,
  PanelProps,
} from "../../features/panels/service";
import { usePanelTabTitle } from "../../features/panels/PanelWorkspace";
import { useListedChannel } from "../../features/relay/listed-channel";
import { useRelayConnection } from "../../features/relay/react";
import type { RelayData } from "../../features/relay/service";
import { FilesView } from "../../features/channel-files/FilesView";
import { useFileSettings } from "../../features/channel-files/react";
import { FolderSimpleIcon } from "../../shared/design-system/icons";
import { Badge } from "../../shared/design-system/ui/Badge";
import { IconButton } from "../../shared/design-system/ui/IconButton";

// One element keeps the tab identity stable across renders.
const tabIcon = <FolderSimpleIcon size="1rem" />;

function Launcher({
  context,
  pressed,
  toggle,
  relay,
}: ChannelLauncherProps & { relay: RelayData }) {
  const connection = useRelayConnection(relay);
  const current = connection.scope === context.scope;
  // DMs, Solo chats and system channels have no file area. The relay answers
  // agents (`bot`) 403 and non-members 404, so only human members see the tab.
  const eligible = useListedChannel(
    connection.session.channels,
    context.channelId,
    (channel) =>
      !!channel &&
      !channel.cached &&
      !channel.metadataPending &&
      !channel.huddle &&
      channel.channelType !== "dm" &&
      channel.channelType !== "solo" &&
      channel.channelType !== "system" &&
      (channel.viewerRole === "owner" ||
        channel.viewerRole === "admin" ||
        channel.viewerRole === "member" ||
        channel.viewerRole === "guest"),
  );
  const available = current && eligible && !!connection.session.channelFiles;
  // The badge tells members their files are searchable by the channel's agents.
  const settings = useFileSettings(
    connection.session,
    available ? context.channelId : undefined,
  );
  if (!available) return null;
  return (
    <>
      <IconButton
        size="toolbar"
        icon={<FolderSimpleIcon size={16} aria-hidden="true" />}
        aria-label="Files"
        title="Files"
        aria-expanded={pressed}
        onClick={(event) => {
          event.currentTarget.focus();
          toggle(context.channelId);
        }}
      />
      {settings.status === "ready" && settings.value.knowledge && (
        <Badge tone="success">Knowledge active</Badge>
      )}
    </>
  );
}

export function registerFiles(ctx: Context) {
  function Panel({ channelContext }: PanelProps) {
    usePanelTabTitle("Files", tabIcon);
    const state = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    if (
      !channelContext ||
      state.status !== "ready" ||
      state.scope !== channelContext.scope
    )
      return (
        <p role="status">
          Files are unavailable while the connection recovers.
        </p>
      );
    return (
      <FilesView
        key={`${state.scope}:${state.generation}:${channelContext.channelId}`}
        session={state.session}
        channelId={channelContext.channelId}
      />
    );
  }
  ctx.panels.register({
    id: "files",
    title: "Files",
    matches: () => false,
    channelLauncher: (props) => <Launcher {...props} relay={ctx.relay} />,
    channelPlacement: "tab",
    keepOpen: true,
    component: Panel,
  });
}
