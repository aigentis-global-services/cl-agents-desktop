import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";

/** The words of shared channels outside the plugin that keeps the links. */
export const shareText = plain(
  defineMessages({
    menu: {
      id: "links.request.menu",
      defaultMessage: "Share with another community…",
    },
    section: {
      id: "links.shared.section",
      defaultMessage: "Shared channels",
    },
    row: {
      id: "links.shared.row",
      defaultMessage: "#{channel} · {organization}",
    },
    external: {
      id: "links.badge.external",
      defaultMessage: "External · {organization}",
    },
    linked: { id: "links.badge.shared", defaultMessage: "Shared channel" },
    agentWarning: {
      id: "links.agent.warning",
      defaultMessage:
        "This is a shared channel. An agent’s workspace and memory are shared across its channels, so what partner people say here can reach its other channels, and the other way round. Use a dedicated agent for each shared channel.",
    },
  }),
);
