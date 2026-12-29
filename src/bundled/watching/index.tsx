import type { PluginModule } from "../../plugins/api";
import { createTab } from "./Tab";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: { id: "watching.attention", defaultMessage: "Attention" },
  }),
);

export const inject = ["agents", "relay", "navigation"];
export const apply: PluginModule["apply"] = ({ agents, relay, navigation }) => {
  // Attention runs only while this plugin is on to show and control it.
  agents.controlAttention();
  agents.registerTab({
    id: "watching",
    title: activeIntl().formatMessage(messages.title),
    // Hosted agents have no attention on this device.
    when: (agent) => agent.place === "here",
    component: createTab({ agents, relay, navigation }),
  });
};
