// One Settings section policy for the standalone and shell presentations and
// route classification. Visibility and authorization stay with settingsCards.
import { isTauri } from "@tauri-apps/api/core";
import { developerMode } from "../features/developer/mode";
import {
  BellIcon,
  BrainIcon,
  MicrophoneIcon,
  ShieldIcon,
  ChatCircleIcon,
  DownloadIcon,
  KeyboardIcon,
  PaletteIcon,
  RobotIcon,
  SignOutIcon,
  SquaresFourIcon,
  UserIcon,
  UsersIcon,
  WrenchIcon,
  GearIcon,
  LockIcon,
} from "../shared/design-system/icons/index";
import type { SettingsCard } from "../features/settings/service";
import type { Contribution } from "../plugins/contributions";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { activeIntl } from "../i18n/intl";

const messages = defineMessages({
  profile: { id: "settings.sections.profile", defaultMessage: "Profile" },
  appearance: {
    id: "settings.sections.appearance",
    defaultMessage: "Appearance",
  },
  notifications: {
    id: "settings.sections.notifications",
    defaultMessage: "Notifications",
  },
  shortcuts: {
    id: "settings.sections.shortcuts",
    defaultMessage: "Shortcuts",
  },
  agents: { id: "settings.sections.agents", defaultMessage: "Agent setup" },
  decisions: {
    id: "settings.sections.decisions",
    defaultMessage: "Decisions API",
  },
  speech: { id: "settings.sections.speech", defaultMessage: "Speech to text" },
  updates: {
    id: "settings.sections.updates",
    defaultMessage: "Software updates",
  },
  plugins: {
    id: "settings.sections.plugins",
    defaultMessage: "Manage plugins",
  },
  developer: { id: "settings.sections.developer", defaultMessage: "Developer" },
  departure: {
    id: "settings.sections.departure",
    defaultMessage: "Leave or remove",
  },
  identity: { id: "settings.sections.identity", defaultMessage: "Identity" },
  security: { id: "settings.sections.security", defaultMessage: "Security" },
  local: {
    id: "settings.sections.local",
    defaultMessage: "Local settings",
  },
  groupCommunity: {
    id: "settings.sections.group.community",
    defaultMessage: "Community",
  },
  groupPersonal: {
    id: "settings.sections.group.personal",
    defaultMessage: "Personal space",
  },
  groupAdministration: {
    id: "settings.sections.group.administration",
    defaultMessage: "Community admin",
  },
  groupApp: { id: "settings.sections.group.app", defaultMessage: "Colmenis" },
  groupPlugins: {
    id: "settings.sections.group.plugins",
    defaultMessage: "Plugins",
  },
});

// The label reads the active language each time it is used, so a language
// change shows without rebuilding the section.
const section = (
  id: string,
  message: MessageDescriptor,
  icon: typeof UserIcon,
): SettingsSection => ({
  id,
  get label() {
    return activeIntl().formatMessage(message);
  },
  icon,
});
const text = (message: MessageDescriptor) =>
  activeIntl().formatMessage(message);

type Community = {
  name: string;
  localName?: string | undefined;
  publishedName?: string | undefined;
};
export type SettingsSection = {
  id: string;
  label: string;
  /** Contributed groups leave the icon to each presentation. */
  icon?: typeof UserIcon;
};
export type SettingsGroup = {
  id: string;
  label: string;
  sections: readonly SettingsSection[];
};

export { developerMode };

const profile = section("profile", messages.profile, UserIcon);
const app: readonly SettingsSection[] = [
  section("appearance", messages.appearance, PaletteIcon),
  section("notifications", messages.notifications, BellIcon),
  section("shortcuts", messages.shortcuts, KeyboardIcon),
  section("agents", messages.agents, RobotIcon),
  section("decisions", messages.decisions, BrainIcon),
  section("speech", messages.speech, MicrophoneIcon),
  section("updates", messages.updates, DownloadIcon),
];
const plugins = section("plugins", messages.plugins, SquaresFourIcon);
const developer = section("developer", messages.developer, WrenchIcon);
const departure = section("leave-community", messages.departure, SignOutIcon);
const identity = section("identity", messages.identity, ShieldIcon);
const security = section("security", messages.security, LockIcon);
const local = section("local-settings", messages.local, GearIcon);
// Keep frequent destinations first, regardless of plugin activation order.
// Other community contributions stay together before pairing.
const communityOrder: Readonly<Record<string, number>> = {
  "colmenis.emoji/custom-emoji": 1,
  "colmenis.pairing/mobile": 4,
};
const builtIn = new Set(
  [
    profile,
    identity,
    security,
    local,
    departure,
    plugins,
    ...app,
    ...(developerMode ? [developer] : []),
  ].map(({ id }) => id),
);

/** Host-owned sections; any other section is a plugin card contribution key. */
export const isBuiltInSettingsSection = (id: string) => builtIn.has(id);

export function settingsSections(
  cards: readonly Contribution<SettingsCard>[],
  community: Community | undefined,
) {
  const cardSection = (
    card: Contribution<SettingsCard>,
    icon?: typeof UserIcon,
  ): SettingsSection => {
    const resolvedIcon = card.icon ?? icon;
    return {
      id: card.key,
      label: card.title,
      ...(resolvedIcon ? { icon: resolvedIcon } : {}),
    };
  };
  const administration = community
    ? cards
        .filter((card) => card.section === "administration")
        .map((card) => cardSection(card, UsersIcon))
    : [];
  const groups: SettingsGroup[] = [
    ...(community
      ? [
          {
            id: "community",
            label: text(messages.groupCommunity),
            sections: [
              profile,
              local,
              ...[
                ...cards
                  .filter((card) => !card.group && !card.section)
                  .map((card) => cardSection(card, ChatCircleIcon)),
              ].sort(
                (a, b) =>
                  (communityOrder[a.id] ?? 2) - (communityOrder[b.id] ?? 2),
              ),
              departure,
            ],
          },
        ]
      : [
          // Personal space keeps the local default profile with the community
          // cards that supply their own address, such as Pair mobile.
          {
            id: "personal",
            label: text(messages.groupPersonal),
            sections: [
              profile,
              ...cards
                .filter((card) => card.personal && !card.group && !card.section)
                .map((card) => cardSection(card, ChatCircleIcon)),
            ],
          },
        ]),
    ...(administration.length > 0
      ? [
          {
            id: "administration",
            label: text(messages.groupAdministration),
            sections: administration,
          },
        ]
      : []),
    {
      id: "app",
      label: text(messages.groupApp),
      sections: [
        identity,
        // Paired command-line tools exist only in the desktop app.
        ...(isTauri() ? [security] : []),
        ...app.filter((item) => item.id !== "updates"),
        ...cards
          .filter((card) => card.group === "App")
          .map((card) => cardSection(card)),
        ...app.filter((item) => item.id === "updates"),
        ...(developerMode ? [developer] : []),
      ],
    },
    {
      id: "plugins",
      label: text(messages.groupPlugins),
      sections: [
        plugins,
        ...cards
          .filter((card) => card.group === "Plugins")
          .map((card) => cardSection(card))
          .sort((a, b) => a.label.localeCompare(b.label)),
      ],
    },
    ...[
      ...new Set(
        cards.flatMap((card) =>
          card.group && card.group !== "App" && card.group !== "Plugins"
            ? [card.group]
            : [],
        ),
      ),
    ].map((label) => ({
      id: `group:${label}`,
      label,
      sections: cards
        .filter((card) => card.group === label)
        .map((card) => cardSection(card)),
    })),
  ];
  return {
    groups,
    sections: groups.flatMap((group) => group.sections),
    defaultSection: community ? "profile" : "appearance",
  };
}
