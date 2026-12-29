import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";

const messages = defineMessages({
  communication: {
    id: "plugins.categories.communication",
    defaultMessage: "Communication",
  },
  agents: { id: "plugins.categories.agents", defaultMessage: "Agents" },
  agentTools: {
    id: "plugins.categories.agentTools",
    defaultMessage: "Agent tools",
  },
  developerTools: {
    id: "plugins.categories.developerTools",
    defaultMessage: "Developer tools & integrations",
  },
  peopleAndCommunities: {
    id: "plugins.categories.peopleAndCommunities",
    defaultMessage: "People & communities",
  },
  productivity: {
    id: "plugins.categories.productivity",
    defaultMessage: "Productivity",
  },
});

// The label is read when used, so it follows the active language.
export const pluginCategoryDefinitions = [
  {
    id: "communication",
    get label() {
      return activeIntl().formatMessage(messages.communication);
    },
  },
  {
    id: "agents",
    get label() {
      return activeIntl().formatMessage(messages.agents);
    },
  },
  {
    id: "agent-tools",
    get label() {
      return activeIntl().formatMessage(messages.agentTools);
    },
  },
  {
    id: "developer-tools-and-integrations",
    get label() {
      return activeIntl().formatMessage(messages.developerTools);
    },
  },
  {
    id: "people-and-communities",
    get label() {
      return activeIntl().formatMessage(messages.peopleAndCommunities);
    },
  },
  {
    id: "productivity",
    get label() {
      return activeIntl().formatMessage(messages.productivity);
    },
  },
] as const;
