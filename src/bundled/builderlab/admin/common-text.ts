import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

/** Words that repeat across the admin panel. */
export const commonText = plain(
  defineMessages({
    cancel: { id: "admin.common.cancel", defaultMessage: "Cancel" },
    showMore: { id: "admin.common.showMore", defaultMessage: "Show more" },
    tryAgain: { id: "admin.common.tryAgain", defaultMessage: "Try again" },
    edit: { id: "admin.common.edit", defaultMessage: "Edit" },
    delete: { id: "admin.common.delete", defaultMessage: "Delete" },
    remove: { id: "admin.common.remove", defaultMessage: "Remove" },
    add: { id: "admin.common.add", defaultMessage: "Add" },
    name: { id: "admin.common.name", defaultMessage: "Name" },
    community: { id: "admin.common.community", defaultMessage: "Community" },
    status: { id: "admin.common.status", defaultMessage: "Status" },
    resume: { id: "admin.common.resume", defaultMessage: "Resume" },
    close: { id: "admin.common.close", defaultMessage: "Close" },
    copy: { id: "admin.common.copy", defaultMessage: "Copy" },
    description: {
      id: "admin.common.description",
      defaultMessage: "Description",
    },
    models: { id: "admin.common.models", defaultMessage: "Models" },
    limits: { id: "admin.common.limits", defaultMessage: "Limits" },
    loadLatest: {
      id: "admin.common.loadLatest",
      defaultMessage: "Load the latest changes",
    },
    spend: { id: "admin.common.spend", defaultMessage: "Spend" },
    tokens: { id: "admin.common.tokens", defaultMessage: "Tokens" },
    agent: { id: "admin.common.agent", defaultMessage: "Agent" },
    agents: { id: "admin.common.agents", defaultMessage: "Agents" },
    restoreAccess: {
      id: "admin.common.restoreAccess",
      defaultMessage: "Restore access",
    },
    revokeAccess: {
      id: "admin.common.revokeAccess",
      defaultMessage: "Revoke access",
    },
    role: { id: "admin.common.role", defaultMessage: "Role" },
    communities: {
      id: "admin.common.communities",
      defaultMessage: "Communities",
    },
    members: { id: "admin.common.members", defaultMessage: "Members" },
    harness: { id: "admin.common.harness", defaultMessage: "Default harness" },
    restore: { id: "admin.common.restore", defaultMessage: "Restore" },
    saveChanges: {
      id: "admin.common.saveChanges",
      defaultMessage: "Save changes",
    },
    searchPeople: {
      id: "admin.common.searchPeople",
      defaultMessage: "Search people",
    },
    nameOrEmail: {
      id: "admin.common.nameOrEmail",
      defaultMessage: "Name or email",
    },
    unknownPerson: {
      id: "admin.common.unknownPerson",
      defaultMessage: "Unknown person ({subject})",
    },
    unknownPersonShort: {
      id: "admin.common.unknownPersonShort",
      defaultMessage: "Unknown person",
    },
    latestNotice: {
      id: "admin.common.latestNotice",
      defaultMessage:
        "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
    },
    allowedHarnesses: {
      id: "admin.common.allowedHarnesses",
      defaultMessage: "Harnesses agents may use",
    },
    modelConnection: {
      id: "admin.common.modelConnection",
      defaultMessage: "Model connection",
    },
    allowedModels: {
      id: "admin.common.allowedModels",
      defaultMessage: "Models agents may use",
    },
    defaultModel: {
      id: "admin.common.defaultModel",
      defaultMessage: "Default model",
    },
    reasoningEffort: {
      id: "admin.common.reasoningEffort",
      defaultMessage: "Reasoning effort",
    },
    noLongerOffered: {
      id: "admin.common.noLongerOffered",
      defaultMessage: "{id} (no longer offered)",
    },
    problemHarness: {
      id: "admin.common.problemHarness",
      defaultMessage: "Allow at least one harness.",
    },
    problemDefaultHarness: {
      id: "admin.common.problemDefaultHarness",
      defaultMessage: "Choose a default harness the community allows.",
    },
    problemConnection: {
      id: "admin.common.problemConnection",
      defaultMessage: "Choose a model connection.",
    },
    problemModels: {
      id: "admin.common.problemModels",
      defaultMessage: "Allow at least one model.",
    },
    problemDefaultModel: {
      id: "admin.common.problemDefaultModel",
      defaultMessage: "Choose a default model and reasoning effort.",
    },
    problemLimits: {
      id: "admin.common.problemLimits",
      defaultMessage: "Enter limits as whole numbers, or leave them blank.",
    },
    quotaStorage: {
      id: "admin.common.quotaStorage",
      defaultMessage: "Storage (GiB)",
    },
    quotaBudget: {
      id: "admin.common.quotaBudget",
      defaultMessage: "Monthly budget (USD)",
    },
    quotaRpm: {
      id: "admin.common.quotaRpm",
      defaultMessage: "Requests per minute",
    },
    quotaTpm: {
      id: "admin.common.quotaTpm",
      defaultMessage: "Tokens per minute",
    },
    countAgents: {
      id: "admin.common.countAgents",
      defaultMessage: "{count, plural, one {# agent} other {# agents}}",
    },
    countMembers: {
      id: "admin.common.countMembers",
      defaultMessage: "{count, plural, one {# member} other {# members}}",
    },
    countCommunities: {
      id: "admin.common.countCommunities",
      defaultMessage:
        "{count, plural, one {# community} other {# communities}}",
    },
    roleArn: { id: "admin.common.roleArn", defaultMessage: "Role ARN" },
    awsRegion: { id: "admin.common.awsRegion", defaultMessage: "AWS region" },
    type: { id: "admin.common.type", defaultMessage: "Type" },
    apiKey: { id: "admin.common.apiKey", defaultMessage: "API key" },
    countModels: {
      id: "admin.common.countModels",
      defaultMessage: "{count, plural, one {# model} other {# models}}",
    },
    areaContacts: {
      id: "admin.common.areaContacts",
      defaultMessage: "Contacts",
    },
    areaSales: { id: "admin.common.areaSales", defaultMessage: "Sales" },
    areaInventory: {
      id: "admin.common.areaInventory",
      defaultMessage: "Inventory",
    },
    keyExpiresOn: {
      id: "admin.common.keyExpiresOn",
      defaultMessage: "Key expires on",
    },
    whatAgentsCanRead: {
      id: "admin.common.whatAgentsCanRead",
      defaultMessage: "What agents can read",
    },
    tokensInOut: {
      id: "admin.common.tokensInOut",
      defaultMessage: "{input} in · {output} out",
    },
    spendThisMonth: {
      id: "admin.common.spendThisMonth",
      defaultMessage: "Spend this month",
    },
    notAvailable: {
      id: "admin.common.notAvailable",
      defaultMessage: "Not available",
    },
  }),
);
