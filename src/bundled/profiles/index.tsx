import type { PluginModule } from "../../plugins/api";
import type { PanelProps } from "../../features/panels/service";
import {
  profilePanelKey,
  profileActivityViewKey,
} from "../../features/profiles/target";
import { ProfilePanel, type PersonProfileInfoContent } from "./ProfilePanel";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: { id: "profilePanel.title", defaultMessage: "Profile" },
  }),
);

export const inject = [
  "panels",
  "relay",
  "navigation",
  "agents",
  "communityReader",
  "conversation",
];
export const apply: PluginModule["apply"] = (ctx) => {
  ctx.panels.register({
    id: "profile",
    title: activeIntl().formatMessage(messages.title),
    matches: (target) =>
      !!profilePanelKey(target) || !!profileActivityViewKey(target),
    component: Object.assign(
      (props: PanelProps & PersonProfileInfoContent) => (
        <ProfilePanel
          {...props}
          relay={ctx.relay}
          navigation={ctx.navigation}
          agents={ctx.agents}
          communities={ctx.communityReader}
          linkRenderers={ctx.conversation.links}
        />
      ),
      { supportsPersonInfoContent: true },
    ),
  });
};
