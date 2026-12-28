import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

/** The text of the knowledge panel that follows the one-community rule: a
 * base belongs to one community, and its search index has a state. */
export const knowledgeText = plain(
  defineMessages({
    subtitleCommunity: {
      id: "admin.knowledge.subtitleCommunity",
      defaultMessage: "Documents that agents of {name} can search and cite.",
    },
    subtitleAll: {
      id: "admin.knowledge.subtitleAll",
      defaultMessage:
        "Documents that agents of one community can search and cite.",
    },
    emptyRegister: {
      id: "admin.knowledge.emptyRegister",
      defaultMessage:
        "Register a base that aiGentis granted to your organization, and choose the community whose agents may search it.",
    },
    noCommunitySource: {
      id: "admin.knowledge.noCommunitySource",
      defaultMessage:
        "A base belongs to one community, and this server doesn’t name the organization’s communities yet, so bases can’t be registered or edited right now.",
    },
    rowCommunity: {
      id: "admin.knowledge.rowCommunity",
      defaultMessage: "Community: {name}",
    },
    rowPaused: {
      id: "admin.knowledge.rowPaused",
      defaultMessage:
        "Paused: no agent can search it until you pick a community",
    },
    pickAction: {
      id: "admin.knowledge.pickAction",
      defaultMessage: "Pick a community",
    },
    pickActionFor: {
      id: "admin.knowledge.pickActionFor",
      defaultMessage: "Pick a community for {name}",
    },
    storeRegistered: {
      id: "admin.knowledge.storeRegistered",
      defaultMessage: "Search index ready",
    },
    storePending: {
      id: "admin.knowledge.storePending",
      defaultMessage: "Search index pending",
    },
    storeFailed: {
      id: "admin.knowledge.storeFailed",
      defaultMessage: "Search index failed, it is tried again automatically",
    },
    formDescription: {
      id: "admin.knowledge.formDescription",
      defaultMessage:
        "Documents that agents of the chosen community can search. They are loaded in AWS, not here.",
    },
    formCommunity: {
      id: "admin.knowledge.formCommunity",
      defaultMessage: "Community",
    },
    formCommunityNote: {
      id: "admin.knowledge.formCommunityNote",
      defaultMessage:
        "Everybody who can use an agent of this community can read what the base contains, by asking the agent. No other community can.",
    },
    formCommunityFixed: {
      id: "admin.knowledge.formCommunityFixed",
      defaultMessage: "Community: {name}. A base stays in its community.",
    },
    formChooseCommunity: {
      id: "admin.knowledge.formChooseCommunity",
      defaultMessage: "Choose a community.",
    },
    formNoCommunities: {
      id: "admin.knowledge.formNoCommunities",
      defaultMessage: "There are no communities yet. Create one first.",
    },
    formPaused: {
      id: "admin.knowledge.formPaused",
      defaultMessage:
        "Several communities could search this base before a base belonged to one community. No agent can search it until you pick its community.",
    },
    formRestarts: {
      id: "admin.knowledge.formRestarts",
      defaultMessage:
        "Saving restarts the agents of the community, and that interrupts what they are doing.",
    },
    removeDescription: {
      id: "admin.knowledge.removeDescription",
      defaultMessage:
        "Agents can no longer search it, and the agents of its community restart, which interrupts what they are doing. The base is not deleted: it and its documents stay in AWS.",
    },
    settingsLegend: {
      id: "admin.knowledge.settingsLegend",
      defaultMessage: "Knowledge agents may search",
    },
    settingsPaused: {
      id: "admin.knowledge.settingsPaused",
      defaultMessage: "{name} (paused)",
    },
    settingsNote: {
      id: "admin.knowledge.settingsNote",
      defaultMessage:
        "Each knowledge base belongs to one community. Register and change them in Knowledge.",
    },
  }),
);
