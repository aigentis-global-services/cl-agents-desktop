import { m, t } from "./messages";
import { viewerMember } from "../../features/relay/membership";
import { useContext, useSyncExternalStore } from "react";
import type { Context } from "@deepseek-ai/cordis";
import { useListedChannel } from "../../features/relay/listed-channel";
import type { PanelProps } from "../../features/panels/service";
import { usePanelTabTitle } from "../../features/panels/PanelWorkspace";
import { FileTextIcon } from "../../shared/design-system/icons";
import type { ChannelSummary } from "../../features/relay/contracts";
import type { RelaySession } from "../../features/relay/session";
import { colmenisLinkTarget } from "../../features/navigation/colmenis-links";
import { CanvasEditor } from "./CanvasEditor";
import { openFromPanel, PanelPane } from "../../features/panels/opening-pane";
import { canvasReadOnly } from "../../features/channel-templates/capability";

function eligible(channel: ChannelSummary, session: RelaySession) {
  return (
    !channel.cached &&
    (!channel.readOnly || channel.viewerRole === "guest") &&
    viewerMember(channel, session.viewer)
  );
}

// One element keeps the tab identity stable across renders.
const tabIcon = <FileTextIcon size="1rem" />;

export function registerCanvas(ctx: Context) {
  function Panel({ channelContext }: PanelProps) {
    usePanelTabTitle(t(m["common.canvas"]), tabIcon);
    const pane = useContext(PanelPane);
    const state = useSyncExternalStore(ctx.relay.subscribe, ctx.relay.snapshot);
    const readOnly = useListedChannel(
      state.status === "ready" ? state.session.channels : undefined,
      channelContext?.channelId,
      canvasReadOnly,
    );
    if (
      !channelContext ||
      state.status !== "ready" ||
      state.scope !== channelContext.scope
    )
      return <p role="status">{t(m["canvasPanel.unavailable"])}</p>;
    const { origin, viewer } = state;
    const openLink = (url: string) => {
      const target =
        origin &&
        viewer &&
        colmenisLinkTarget(url, { viewer, communityOrigin: origin });
      if (!target) return false;
      openFromPanel(ctx.navigation, target, pane);
      return true;
    };
    return (
      <CanvasEditor
        key={`${state.scope}:${state.generation}:${channelContext.channelId}`}
        readOnly={readOnly}
        canvas={state.session.canvas}
        profiles={state.session.profiles}
        scope={state.scope}
        channelId={channelContext.channelId}
        openLink={openLink}
        codeBlocks={ctx.conversation.codeBlocks}
      />
    );
  }
  ctx.panels.register({
    id: "canvas",
    title: t(m["common.canvas"]),
    // A live editor: it stays a tab until it survives a dialog closing.
    inline: false,
    matches: () => false,
    channelMenu: { label: t(m["canvasPanel.view"]), eligible },
    component: Panel,
  });
}
