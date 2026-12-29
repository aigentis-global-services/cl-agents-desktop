import { type AccountLocale, LanguageSetting } from "../i18n/LanguageSetting";
import { localizationEnabled, useActiveLocale } from "../i18n/locale";
import { Select } from "../shared/design-system/ui/Select";
import { ACCENTS, accentButtonStyle } from "../shared/theme/accent";

import { IconButton } from "../shared/design-system/ui/IconButton";
import {
  ArrowCounterClockwiseIcon,
  CircleIcon,
} from "../shared/design-system/icons";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";
import { ToastNotice } from "../shared/design-system/ui/Toast";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { AppearancePreview } from "./AppearancePreview";
import { Button } from "../shared/design-system/ui/Button";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import type { Appearance } from "../shared/theme/service";

import {
  setThreadPlacementPreference,
  useThreadPlacementPreference,
} from "../features/messages/thread-preferences";

import {
  setDetailsDisplayPreference,
  useDetailsDisplayPreference,
} from "../features/messages/details-preference";
import {
  useFollowUpBehaviorPreference,
  setFollowUpBehaviorPreference,
} from "../features/messages/follow-up-preference";
import {
  setMessageAutocorrectPreference,
  useMessageAutocorrectPreference,
} from "../features/messages/autocorrect-preference";
import {
  setMarkdownAsTypedPreference,
  useMarkdownAsTypedPreference,
} from "../features/messages/markdown-input-preference";
import {
  setUnreadFirstPreference,
  useUnreadFirstPreference,
} from "../features/search/unread-first-preference";
import {
  setDeviceSearchPreference,
  useDeviceSearchPreference,
} from "../features/search/device-search-preference";
import {
  setMessageSortPreference,
  useMessageSortPreference,
} from "../features/search/message-sort-preference";
import { macWebKit } from "../features/messages/mac-webkit";
import { SwitchPreferenceRow } from "../shared/design-system/ui/SwitchPreferenceRow";
import {
  setClockPreference,
  useClockPreference,
} from "../shared/clock-preference";
import {
  setNamePreference,
  useNamePreference,
} from "../features/profiles/name-preference";
import type { Communities } from "../features/communities/service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsAppearanceTitle: {
      id: "settings.appearance.title",
      defaultMessage: "Appearance",
    },
    settingsAppearanceInterface: {
      id: "settings.appearance.interface",
      defaultMessage: "Interface",
    },
    settingsAppearanceMode: {
      id: "settings.appearance.mode",
      defaultMessage: "Mode",
    },
    settingsAppearanceSystem: {
      id: "settings.appearance.system",
      defaultMessage: "System",
    },
    settingsAppearanceLight: {
      id: "settings.appearance.light",
      defaultMessage: "Light",
    },
    settingsAppearanceDark: {
      id: "settings.appearance.dark",
      defaultMessage: "Dark",
    },
    settingsAppearanceSize: {
      id: "settings.appearance.size",
      defaultMessage: "Interface size",
    },
    settingsAppearanceSizeDecrease: {
      id: "settings.appearance.sizeDecrease",
      defaultMessage: "Decrease interface size",
    },
    settingsAppearanceSizeIncrease: {
      id: "settings.appearance.sizeIncrease",
      defaultMessage: "Increase interface size",
    },
    settingsAppearanceSizeReset: {
      id: "settings.appearance.sizeReset",
      defaultMessage: "Reset interface size",
    },
    settingsAppearanceAccent: {
      id: "settings.appearance.accent",
      defaultMessage: "Accent color",
    },
    settingsAppearanceAccentNamed: {
      id: "settings.appearance.accentNamed",
      defaultMessage: "{color} accent color",
    },
    settingsAppearanceAccentBee: {
      id: "settings.appearance.accent.bee",
      defaultMessage: "Honey",
    },
    settingsAppearanceAccentMagenta: {
      id: "settings.appearance.accent.magenta",
      defaultMessage: "Magenta",
    },
    settingsAppearanceAccentIris: {
      id: "settings.appearance.accent.iris",
      defaultMessage: "Iris",
    },
    settingsAppearanceAccentCobalt: {
      id: "settings.appearance.accent.cobalt",
      defaultMessage: "Cobalt",
    },
    settingsAppearanceAccentCitrus: {
      id: "settings.appearance.accent.citrus",
      defaultMessage: "Citrus",
    },
    settingsAppearanceAccentMono: {
      id: "settings.appearance.accent.mono",
      defaultMessage: "Mono",
    },
    settingsAppearanceVibe: {
      id: "settings.appearance.vibe",
      defaultMessage: "Vibe level",
    },
    settingsAppearanceVibeLow: {
      id: "settings.appearance.vibeLow",
      defaultMessage: "Chillin’",
    },
    settingsAppearanceVibeHigh: {
      id: "settings.appearance.vibeHigh",
      defaultMessage: "Swarmin’",
    },
    settingsAppearanceClock: {
      id: "settings.appearance.clock",
      defaultMessage: "Clock",
    },
    settingsAppearanceClockSystem: {
      id: "settings.appearance.clockSystem",
      defaultMessage: "System uses your device’s time format.",
    },
    settingsAppearanceClock12: {
      id: "settings.appearance.clock12",
      defaultMessage: "12-hour",
    },
    settingsAppearanceClock24: {
      id: "settings.appearance.clock24",
      defaultMessage: "24-hour",
    },
    settingsAppearanceSeconds: {
      id: "settings.appearance.seconds",
      defaultMessage: "Show seconds",
    },
    settingsAppearanceTimeZoneLabel: {
      id: "settings.appearance.timeZoneLabel",
      defaultMessage: "Show time zone details on profiles",
    },
    settingsAppearanceTimeZoneDescription: {
      id: "settings.appearance.timeZoneDescription",
      defaultMessage:
        "With someone’s local time, shows how far ahead or behind you they are and their time zone.",
    },
    settingsAppearanceConversations: {
      id: "settings.appearance.conversations",
      defaultMessage: "Conversations",
    },
    settingsAppearanceDensity: {
      id: "settings.appearance.density",
      defaultMessage: "Message density",
    },
    settingsAppearanceDensityDescription: {
      id: "settings.appearance.densityDescription",
      defaultMessage:
        "Compact shows conversations as a flat list that fits more messages on screen.",
    },
    settingsAppearanceDensityGroup: {
      id: "settings.appearance.densityGroup",
      defaultMessage: "Density",
    },
    settingsAppearanceDensityDefault: {
      id: "settings.appearance.densityDefault",
      defaultMessage: "Default",
    },
    settingsAppearanceDensityCompact: {
      id: "settings.appearance.densityCompact",
      defaultMessage: "Compact",
    },
    settingsAppearanceWidth: {
      id: "settings.appearance.width",
      defaultMessage: "Message width",
    },
    settingsAppearanceWidthGroup: {
      id: "settings.appearance.widthGroup",
      defaultMessage: "Width",
    },
    settingsAppearanceWidthNarrow: {
      id: "settings.appearance.widthNarrow",
      defaultMessage: "Narrow",
    },
    settingsAppearanceWidthWide: {
      id: "settings.appearance.widthWide",
      defaultMessage: "Wide",
    },
    settingsAppearanceTimestamps: {
      id: "settings.appearance.timestamps",
      defaultMessage: "Message timestamps",
    },
    settingsAppearanceTimestampsDescription: {
      id: "settings.appearance.timestampsDescription",
      defaultMessage: "Hidden times stay available to screen readers.",
    },
    settingsAppearanceTimestampsGroup: {
      id: "settings.appearance.timestampsGroup",
      defaultMessage: "Timestamps",
    },
    settingsAppearanceShow: {
      id: "settings.appearance.show",
      defaultMessage: "Show",
    },
    settingsAppearanceTimestampsHideSolo: {
      id: "settings.appearance.timestampsHideSolo",
      defaultMessage: "Hide in Solo chats",
    },
    settingsAppearanceTimestampsHide: {
      id: "settings.appearance.timestampsHide",
      defaultMessage: "Hide",
    },
    settingsAppearanceShowPeople: {
      id: "settings.appearance.showPeople",
      defaultMessage: "Show people by",
    },
    settingsAppearanceShowPeopleDescription: {
      id: "settings.appearance.showPeopleDescription",
      defaultMessage:
        "How people with verified names appear to you. Search, profiles, and previews show both.",
    },
    settingsAppearanceShowPeopleGroup: {
      id: "settings.appearance.showPeopleGroup",
      defaultMessage: "Name",
    },
    settingsAppearanceUsername: {
      id: "settings.appearance.username",
      defaultMessage: "Username",
    },
    settingsAppearanceFullName: {
      id: "settings.appearance.fullName",
      defaultMessage: "Full name",
    },
    settingsAppearanceLatest: {
      id: "settings.appearance.latest",
      defaultMessage: "Your agent’s latest message",
    },
    settingsAppearanceLatestDescription: {
      id: "settings.appearance.latestDescription",
      defaultMessage:
        "When your agent’s latest message in a channel or thread is a longer one, open it in full or show its opening summary with Show more, like earlier ones.",
    },
    settingsAppearanceLatestOpen: {
      id: "settings.appearance.latestOpen",
      defaultMessage: "Open",
    },
    settingsAppearanceLatestCollapsed: {
      id: "settings.appearance.latestCollapsed",
      defaultMessage: "Collapsed",
    },
    settingsAppearanceFollowUp: {
      id: "settings.appearance.followUp",
      defaultMessage: "Follow-up behavior",
    },
    settingsAppearanceFollowUpDescription: {
      id: "settings.appearance.followUpDescription",
      defaultMessage:
        "In Solo, send follow-ups immediately or queue them until the agent finishes its previous response.",
    },
    settingsAppearanceFollowUpGroup: {
      id: "settings.appearance.followUpGroup",
      defaultMessage: "Behavior",
    },
    settingsAppearanceFollowUpImmediate: {
      id: "settings.appearance.followUpImmediate",
      defaultMessage: "Send immediately",
    },
    settingsAppearanceFollowUpQueue: {
      id: "settings.appearance.followUpQueue",
      defaultMessage: "Queue",
    },
    settingsAppearanceThreads: {
      id: "settings.appearance.threads",
      defaultMessage: "Open threads in",
    },
    settingsAppearanceThreadsDescription: {
      id: "settings.appearance.threadsDescription",
      defaultMessage:
        "New threads open here. Inline opens threads, profiles and links over the conversation instead of in tabs; calls, canvases and apps still open as tabs. Already-open threads stay where you placed them.",
    },
    settingsAppearanceThreadsGroup: {
      id: "settings.appearance.threadsGroup",
      defaultMessage: "Open in",
    },
    settingsAppearanceThreadsInline: {
      id: "settings.appearance.threadsInline",
      defaultMessage: "Inline",
    },
    settingsAppearanceThreadsSide: {
      id: "settings.appearance.threadsSide",
      defaultMessage: "Side pane",
    },
    settingsAppearanceThreadsMain: {
      id: "settings.appearance.threadsMain",
      defaultMessage: "Main pane",
    },
    settingsAppearanceAutocorrect: {
      id: "settings.appearance.autocorrect",
      defaultMessage: "Allow automatic spelling correction",
    },
    settingsAppearanceAutocorrectDescription: {
      id: "settings.appearance.autocorrectDescription",
      defaultMessage:
        "Lets macOS correct misspelled words in messages. Turn correction on or off from the message box’s Spelling and Grammar menu.",
    },
    settingsAppearanceMarkdown: {
      id: "settings.appearance.markdown",
      defaultMessage: "Disable formatting while typing",
    },
    settingsAppearanceMarkdownDescription: {
      id: "settings.appearance.markdownDescription",
      defaultMessage:
        "Bold, code, lists and other Markdown stay as plain characters until you send, and the formatting toolbar and shortcuts are turned off.",
    },
    settingsAppearanceUnreadFirst: {
      id: "settings.appearance.unreadFirst",
      defaultMessage: "Show unread first in search",
    },
    settingsAppearanceUnreadFirstDescription: {
      id: "settings.appearance.unreadFirstDescription",
      defaultMessage:
        "With nothing typed, search leads with unread channels and DMs and selects the newest.",
    },
    settingsAppearanceDeviceSearch: {
      id: "settings.appearance.deviceSearch",
      defaultMessage: "Search this device as you type",
    },
    settingsAppearanceDeviceSearchDescription: {
      id: "settings.appearance.deviceSearchDescription",
      defaultMessage:
        "Search shows matching messages this device already received as you type, before the community’s results arrive.",
    },
    settingsAppearanceSort: {
      id: "settings.appearance.sort",
      defaultMessage: "Sort messages by",
    },
    settingsAppearanceSortDescription: {
      id: "settings.appearance.sortDescription",
      defaultMessage:
        "Where the relay supports sorting, new searches of one conversation start in this order. Sort messages in the search field changes only that search.",
    },
    settingsAppearanceSortGroup: {
      id: "settings.appearance.sortGroup",
      defaultMessage: "Order",
    },
    settingsAppearanceSortRelevance: {
      id: "settings.appearance.sortRelevance",
      defaultMessage: "Most relevant",
    },
    settingsAppearanceSortNewest: {
      id: "settings.appearance.sortNewest",
      defaultMessage: "Most recent",
    },
    settingsAppearanceUnsavedDescription: {
      id: "settings.appearance.unsavedDescription",
      defaultMessage:
        "This choice is active, but could not be saved on this device.",
    },
    settingsAppearanceUnsavedRetryDescription: {
      id: "settings.appearance.unsavedRetryDescription",
      defaultMessage:
        "This choice is active, but could not be saved on this device. Try again.",
    },
    settingsAppearanceWidthUnsaved: {
      id: "settings.appearance.widthUnsaved",
      defaultMessage: "Message width wasn’t saved",
    },
    settingsAppearanceWidthRetry: {
      id: "settings.appearance.widthRetry",
      defaultMessage: "Retry saving message width",
    },
    settingsAppearanceLatestUnsaved: {
      id: "settings.appearance.latestUnsaved",
      defaultMessage: "Latest message preference wasn’t saved",
    },
    settingsAppearanceLatestRetry: {
      id: "settings.appearance.latestRetry",
      defaultMessage: "Retry saving latest message preference",
    },
    settingsAppearanceFollowUpUnsaved: {
      id: "settings.appearance.followUpUnsaved",
      defaultMessage: "Follow-up preference wasn’t saved",
    },
    settingsAppearanceFollowUpRetry: {
      id: "settings.appearance.followUpRetry",
      defaultMessage: "Retry saving follow-up behavior",
    },
    settingsAppearanceClockUnsaved: {
      id: "settings.appearance.clockUnsaved",
      defaultMessage: "Clock preference wasn’t saved",
    },
    settingsAppearanceClockRetry: {
      id: "settings.appearance.clockRetry",
      defaultMessage: "Retry saving clock preference",
    },
    settingsAppearanceSpellingUnsaved: {
      id: "settings.appearance.spellingUnsaved",
      defaultMessage: "Spelling preference wasn’t saved",
    },
    settingsAppearanceSpellingRetry: {
      id: "settings.appearance.spellingRetry",
      defaultMessage: "Retry saving spelling correction",
    },
    settingsAppearanceFormattingUnsaved: {
      id: "settings.appearance.formattingUnsaved",
      defaultMessage: "Formatting preference wasn’t saved",
    },
    settingsAppearanceFormattingRetry: {
      id: "settings.appearance.formattingRetry",
      defaultMessage: "Retry saving formatting preference",
    },
    settingsAppearanceSearchUnsaved: {
      id: "settings.appearance.searchUnsaved",
      defaultMessage: "Search preference wasn’t saved",
    },
    settingsAppearanceSearchRetry: {
      id: "settings.appearance.searchRetry",
      defaultMessage: "Retry saving search preference",
    },
    settingsAppearanceDeviceSearchUnsaved: {
      id: "settings.appearance.deviceSearchUnsaved",
      defaultMessage: "Device search preference wasn’t saved",
    },
    settingsAppearanceDeviceSearchRetry: {
      id: "settings.appearance.deviceSearchRetry",
      defaultMessage: "Retry saving device search",
    },
    settingsAppearanceMessageSortUnsaved: {
      id: "settings.appearance.messageSortUnsaved",
      defaultMessage: "Message sort preference wasn’t saved",
    },
    settingsAppearanceMessageSortRetry: {
      id: "settings.appearance.messageSortRetry",
      defaultMessage: "Retry saving message sort",
    },
    settingsAppearanceThreadUnsaved: {
      id: "settings.appearance.threadUnsaved",
      defaultMessage: "Thread preference wasn’t saved",
    },
    settingsAppearanceThreadRetry: {
      id: "settings.appearance.threadRetry",
      defaultMessage: "Retry saving thread placement",
    },
    settingsAppearanceVibeUnsaved: {
      id: "settings.appearance.vibeUnsaved",
      defaultMessage: "Vibe level wasn’t saved",
    },
    settingsAppearanceVibeRetry: {
      id: "settings.appearance.vibeRetry",
      defaultMessage: "Retry saving vibe level",
    },
    settingsAppearanceDensityUnsaved: {
      id: "settings.appearance.densityUnsaved",
      defaultMessage: "Message density wasn’t saved",
    },
    settingsAppearanceDensityRetry: {
      id: "settings.appearance.densityRetry",
      defaultMessage: "Retry saving message density",
    },
    settingsAppearanceAccentUnsaved: {
      id: "settings.appearance.accentUnsaved",
      defaultMessage: "Accent color wasn’t saved",
    },
    settingsAppearanceAccentRetry: {
      id: "settings.appearance.accentRetry",
      defaultMessage: "Retry saving accent color",
    },
    settingsAppearanceSizeUnsaved: {
      id: "settings.appearance.sizeUnsaved",
      defaultMessage: "Interface size wasn’t saved",
    },
    settingsAppearanceSizeRetry: {
      id: "settings.appearance.sizeRetry",
      defaultMessage: "Retry saving interface size",
    },
    settingsAppearanceModeUnsaved: {
      id: "settings.appearance.modeUnsaved",
      defaultMessage: "Appearance wasn’t saved",
    },
    settingsAppearanceModeRetry: {
      id: "settings.appearance.modeRetry",
      defaultMessage: "Retry saving appearance",
    },
  }),
);

const accentNames = {
  bee: messages.settingsAppearanceAccentBee,
  magenta: messages.settingsAppearanceAccentMagenta,
  iris: messages.settingsAppearanceAccentIris,
  cobalt: messages.settingsAppearanceAccentCobalt,
  citrus: messages.settingsAppearanceAccentCitrus,
  mono: messages.settingsAppearanceAccentMono,
} as const;

const noRelay = () => () => {};
/** Whether the connected community verifies people's names, so there is a
 * username and a full name to choose between. */
function useVerifiedCommunity(relay: Communities["relay"] | undefined) {
  const connection = useSyncExternalStore(relay?.subscribe ?? noRelay, () =>
    relay?.snapshot(),
  );
  const profiles =
    connection?.status === "ready" ? connection.session.profiles : undefined;
  return useSyncExternalStore(
    profiles?.subscribe ?? noRelay,
    () => !!profiles?.verifiedAuthority?.(),
  );
}

export function AppearanceSettings({
  appearance,
  active = true,
  autocorrectAvailable = macWebKit(),
  communities,
  builderlabIdentity,
}: {
  appearance: Appearance;
  active?: boolean;
  /** Only Mac WebKit applies the composer's autocorrect attribute. */
  autocorrectAvailable?: boolean;
  communities?: Pick<Communities, "relay"> | undefined;
  /** The BuilderLab sign-in: an explicit language is saved to the account. */
  builderlabIdentity?: AccountLocale | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const followUp = useFollowUpBehaviorPreference();
  const details = useDetailsDisplayPreference();
  const autocorrect = useMessageAutocorrectPreference();
  const markdownAsTyped = useMarkdownAsTypedPreference();
  const unreadFirst = useUnreadFirstPreference();
  const deviceSearch = useDeviceSearchPreference();
  const messageSort = useMessageSortPreference();
  const clock = useClockPreference();
  const names = useNamePreference();
  const verifiedCommunity = useVerifiedCommunity(communities?.relay);
  const { placement, unsaved } = useThreadPlacementPreference();
  const increaseButton = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<HTMLButtonElement | null>(null);
  const resetRef = useCallback((node: HTMLButtonElement | null) => {
    if (!node) return;
    return () => {
      if (document.activeElement === node)
        pendingFocus.current = increaseButton.current;
    };
  }, []);
  useLayoutEffect(() => {
    // At 200%, Increase is still disabled during Reset's ref cleanup.
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (target?.isConnected) target.focus();
  });
  const {
    preference,
    mode,
    error,
    messageWidth,
    messageWidthError,
    fontScale,
    fontError,
    accent,
    accentError,
    contrast,
    contrastError,
    density,
    densityError,
  } = useSyncExternalStore(appearance.subscribe, appearance.snapshot);
  return (
    <section aria-labelledby="appearance-settings-title">
      <Header
        id="appearance-settings-title"
        title={intl.formatMessage(messages.settingsAppearanceTitle)}
      />
      <div>
        <InlineHeader
          title={intl.formatMessage(messages.settingsAppearanceInterface)}
        />
        <SettingsGroup>
          {localizationEnabled() && (
            <LanguageSetting account={builderlabIdentity} />
          )}
          <PreferenceRow
            id="setting-mode"
            title={intl.formatMessage(messages.settingsAppearanceMode)}
            trailing={
              <Select
                variant="compact"
                label={intl.formatMessage(messages.settingsAppearanceMode)}
                value={preference}
                groups={[
                  {
                    label: intl.formatMessage(messages.settingsAppearanceMode),
                    options: [
                      {
                        value: "system",
                        label: intl.formatMessage(
                          messages.settingsAppearanceSystem,
                        ),
                      },
                      {
                        value: "light",
                        label: intl.formatMessage(
                          messages.settingsAppearanceLight,
                        ),
                      },
                      {
                        value: "dark",
                        label: intl.formatMessage(
                          messages.settingsAppearanceDark,
                        ),
                      },
                    ],
                  },
                ]}
                onValueChange={(value) => {
                  if (
                    value === "system" ||
                    value === "light" ||
                    value === "dark"
                  )
                    appearance.setMode(value);
                }}
              />
            }
          />
          <PreferenceRow
            title={intl.formatMessage(messages.settingsAppearanceSize)}
            trailing={
              <fieldset
                aria-label={intl.formatMessage(messages.settingsAppearanceSize)}
                className="m-0 flex min-w-0 flex-wrap items-center gap-3 border-0 p-0"
              >
                <Button
                  type="button"
                  size="sm"
                  aria-label={intl.formatMessage(
                    messages.settingsAppearanceSizeDecrease,
                  )}
                  disabled={fontScale <= 0.8}
                  onClick={() => appearance.setFontScale(fontScale - 0.1)}
                >
                  −
                </Button>
                <output
                  aria-label={intl.formatMessage(
                    messages.settingsAppearanceSize,
                  )}
                  className="text-body-sm tabular-nums"
                >
                  {Math.round(fontScale * 100)}%
                </output>
                <Button
                  type="button"
                  size="sm"
                  ref={increaseButton}
                  aria-label={intl.formatMessage(
                    messages.settingsAppearanceSizeIncrease,
                  )}
                  disabled={fontScale >= 2}
                  onClick={() => appearance.setFontScale(fontScale + 0.1)}
                >
                  +
                </Button>
                {fontScale !== 1 && (
                  <IconButton
                    icon={<ArrowCounterClockwiseIcon aria-hidden="true" />}
                    title={intl.formatMessage(
                      messages.settingsAppearanceSizeReset,
                    )}
                    size="sm"
                    type="button"
                    ref={resetRef}
                    aria-label={intl.formatMessage(
                      messages.settingsAppearanceSizeReset,
                    )}
                    onClick={() => appearance.setFontScale(1)}
                  />
                )}
              </fieldset>
            }
          />
          <PreferenceRow
            title={intl.formatMessage(messages.settingsAppearanceAccent)}
            trailing={(label) => (
              <fieldset
                {...label}
                className="m-0 min-w-0 max-w-full border-0 p-0"
              >
                <div
                  data-accent-colors
                  className="grid auto-cols-max grid-flow-col gap-2 overflow-x-auto p-1 scroll-p-1 [&>button]:scroll-m-1"
                >
                  {ACCENTS.map((color) => {
                    const colorLabel = intl.formatMessage(accentNames[color]);
                    return (
                      <IconButton
                        key={color}
                        data-color-swatch=""
                        data-accent={color}
                        data-color-mode={mode}
                        style={accentButtonStyle}
                        variant="primary"
                        size="sm"
                        shape="round"
                        aria-label={intl.formatMessage(
                          messages.settingsAppearanceAccentNamed,
                          { color: colorLabel },
                        )}
                        title={colorLabel}
                        aria-pressed={accent === color}
                        onFocus={(event) =>
                          event.currentTarget.scrollIntoView({
                            block: "nearest",
                            inline: "nearest",
                          })
                        }
                        onClick={() => appearance.setAccent(color)}
                        icon={
                          <CircleIcon
                            size={24}
                            strokeWidth={3}
                            aria-hidden="true"
                            className={
                              accent === color ? "opacity-100" : "opacity-0"
                            }
                          />
                        }
                      />
                    );
                  })}
                </div>
              </fieldset>
            )}
          />
          <PreferenceRow
            title={intl.formatMessage(messages.settingsAppearanceVibe)}
            trailing={
              <Select
                variant="compact"
                label={intl.formatMessage(messages.settingsAppearanceVibe)}
                value={contrast}
                groups={[
                  {
                    label: intl.formatMessage(messages.settingsAppearanceVibe),
                    options: [
                      {
                        value: "low",
                        label: intl.formatMessage(
                          messages.settingsAppearanceVibeLow,
                        ),
                      },
                      {
                        value: "high",
                        label: intl.formatMessage(
                          messages.settingsAppearanceVibeHigh,
                        ),
                      },
                    ],
                  },
                ]}
                onValueChange={(value) => {
                  if (value === "low" || value === "high")
                    appearance.setContrast(value);
                }}
              />
            }
          />
          <PreferenceRow
            title={intl.formatMessage(messages.settingsAppearanceClock)}
            subtitle={intl.formatMessage(
              messages.settingsAppearanceClockSystem,
            )}
            trailing={
              <Select
                variant="compact"
                label={intl.formatMessage(messages.settingsAppearanceClock)}
                value={clock.hourCycle}
                groups={[
                  {
                    label: intl.formatMessage(messages.settingsAppearanceClock),
                    options: [
                      {
                        value: "system",
                        label: intl.formatMessage(
                          messages.settingsAppearanceSystem,
                        ),
                      },
                      {
                        value: "h12",
                        label: intl.formatMessage(
                          messages.settingsAppearanceClock12,
                        ),
                      },
                      {
                        value: "h23",
                        label: intl.formatMessage(
                          messages.settingsAppearanceClock24,
                        ),
                      },
                    ],
                  },
                ]}
                onValueChange={(value) => {
                  if (value === "system" || value === "h12" || value === "h23")
                    setClockPreference({ hourCycle: value });
                }}
              />
            }
          />
          <SwitchPreferenceRow
            label={intl.formatMessage(messages.settingsAppearanceSeconds)}
            checked={clock.seconds}
            onCheckedChange={(seconds) => setClockPreference({ seconds })}
          />
          <SwitchPreferenceRow
            label={intl.formatMessage(messages.settingsAppearanceTimeZoneLabel)}
            description={intl.formatMessage(
              messages.settingsAppearanceTimeZoneDescription,
            )}
            checked={clock.localTimeDetails}
            onCheckedChange={(localTimeDetails) =>
              setClockPreference({ localTimeDetails })
            }
          />
        </SettingsGroup>
      </div>
      <div className="mt-section-gap">
        <InlineHeader
          title={intl.formatMessage(messages.settingsAppearanceConversations)}
        />
        <SettingsGroup>
          <PreferenceRow
            title={intl.formatMessage(messages.settingsAppearanceDensity)}
            subtitle={intl.formatMessage(
              messages.settingsAppearanceDensityDescription,
            )}
            trailing={
              <Select
                variant="compact"
                label={intl.formatMessage(messages.settingsAppearanceDensity)}
                value={density}
                groups={[
                  {
                    label: intl.formatMessage(
                      messages.settingsAppearanceDensityGroup,
                    ),
                    options: [
                      {
                        value: "default",
                        label: intl.formatMessage(
                          messages.settingsAppearanceDensityDefault,
                        ),
                      },
                      {
                        value: "compact",
                        label: intl.formatMessage(
                          messages.settingsAppearanceDensityCompact,
                        ),
                      },
                    ],
                  },
                ]}
                onValueChange={(value) => {
                  if (value === "default" || value === "compact")
                    appearance.setDensity(value);
                }}
              />
            }
          />
          {density === "default" && (
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceWidth)}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(messages.settingsAppearanceWidth)}
                  value={messageWidth}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceWidthGroup,
                      ),
                      options: [
                        {
                          value: "narrow",
                          label: intl.formatMessage(
                            messages.settingsAppearanceWidthNarrow,
                          ),
                        },
                        {
                          value: "wide",
                          label: intl.formatMessage(
                            messages.settingsAppearanceWidthWide,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (value === "narrow" || value === "wide")
                      appearance.setMessageWidth(value);
                  }}
                />
              }
            />
          )}
          <AppearancePreview
            messageWidth={messageWidth}
            density={density}
            embedded
          />
        </SettingsGroup>
        <div className="mt-4">
          <SettingsGroup>
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceTimestamps)}
              subtitle={intl.formatMessage(
                messages.settingsAppearanceTimestampsDescription,
              )}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(
                    messages.settingsAppearanceTimestamps,
                  )}
                  value={clock.messageTimestamps}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceTimestampsGroup,
                      ),
                      options: [
                        {
                          value: "show",
                          label: intl.formatMessage(
                            messages.settingsAppearanceShow,
                          ),
                        },
                        {
                          value: "hide-solo",
                          label: intl.formatMessage(
                            messages.settingsAppearanceTimestampsHideSolo,
                          ),
                        },
                        {
                          value: "hide",
                          label: intl.formatMessage(
                            messages.settingsAppearanceTimestampsHide,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (
                      value === "show" ||
                      value === "hide-solo" ||
                      value === "hide"
                    )
                      setClockPreference({ messageTimestamps: value });
                  }}
                />
              }
            />
            {verifiedCommunity && (
              <PreferenceRow
                title={intl.formatMessage(
                  messages.settingsAppearanceShowPeople,
                )}
                subtitle={intl.formatMessage(
                  messages.settingsAppearanceShowPeopleDescription,
                )}
                trailing={
                  <Select
                    variant="compact"
                    label={intl.formatMessage(
                      messages.settingsAppearanceShowPeople,
                    )}
                    value={names}
                    groups={[
                      {
                        label: intl.formatMessage(
                          messages.settingsAppearanceShowPeopleGroup,
                        ),
                        options: [
                          {
                            value: "username",
                            label: intl.formatMessage(
                              messages.settingsAppearanceUsername,
                            ),
                          },
                          {
                            value: "full-name",
                            label: intl.formatMessage(
                              messages.settingsAppearanceFullName,
                            ),
                          },
                        ],
                      },
                    ]}
                    onValueChange={(value) => {
                      if (value === "username" || value === "full-name")
                        setNamePreference(value);
                    }}
                  />
                }
              />
            )}
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceLatest)}
              subtitle={intl.formatMessage(
                messages.settingsAppearanceLatestDescription,
              )}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(messages.settingsAppearanceLatest)}
                  value={details.display}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceShow,
                      ),
                      options: [
                        {
                          value: "open",
                          label: intl.formatMessage(
                            messages.settingsAppearanceLatestOpen,
                          ),
                        },
                        {
                          value: "collapsed",
                          label: intl.formatMessage(
                            messages.settingsAppearanceLatestCollapsed,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (value === "collapsed" || value === "open")
                      setDetailsDisplayPreference(value);
                  }}
                />
              }
            />
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceFollowUp)}
              subtitle={intl.formatMessage(
                messages.settingsAppearanceFollowUpDescription,
              )}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(
                    messages.settingsAppearanceFollowUp,
                  )}
                  value={followUp.behavior}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceFollowUpGroup,
                      ),
                      options: [
                        {
                          value: "immediate",
                          label: intl.formatMessage(
                            messages.settingsAppearanceFollowUpImmediate,
                          ),
                        },
                        {
                          value: "queue",
                          label: intl.formatMessage(
                            messages.settingsAppearanceFollowUpQueue,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (value === "immediate" || value === "queue")
                      setFollowUpBehaviorPreference(value);
                  }}
                />
              }
            />

            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceThreads)}
              subtitle={intl.formatMessage(
                messages.settingsAppearanceThreadsDescription,
              )}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(messages.settingsAppearanceThreads)}
                  value={placement}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceThreadsGroup,
                      ),
                      options: [
                        {
                          value: "inline",
                          label: intl.formatMessage(
                            messages.settingsAppearanceThreadsInline,
                          ),
                        },
                        {
                          value: "side",
                          label: intl.formatMessage(
                            messages.settingsAppearanceThreadsSide,
                          ),
                        },
                        {
                          value: "main",
                          label: intl.formatMessage(
                            messages.settingsAppearanceThreadsMain,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (
                      value === "inline" ||
                      value === "main" ||
                      value === "side"
                    )
                      setThreadPlacementPreference(value);
                  }}
                />
              }
            />
            {autocorrectAvailable && (
              <SwitchPreferenceRow
                label={intl.formatMessage(
                  messages.settingsAppearanceAutocorrect,
                )}
                description={intl.formatMessage(
                  messages.settingsAppearanceAutocorrectDescription,
                )}
                checked={autocorrect.enabled}
                onCheckedChange={setMessageAutocorrectPreference}
              />
            )}
            <SwitchPreferenceRow
              label={intl.formatMessage(messages.settingsAppearanceMarkdown)}
              description={intl.formatMessage(
                messages.settingsAppearanceMarkdownDescription,
              )}
              checked={markdownAsTyped.enabled}
              onCheckedChange={setMarkdownAsTypedPreference}
            />
            <SwitchPreferenceRow
              label={intl.formatMessage(messages.settingsAppearanceUnreadFirst)}
              description={intl.formatMessage(
                messages.settingsAppearanceUnreadFirstDescription,
              )}
              checked={unreadFirst.enabled}
              onCheckedChange={setUnreadFirstPreference}
            />
            <SwitchPreferenceRow
              label={intl.formatMessage(
                messages.settingsAppearanceDeviceSearch,
              )}
              description={intl.formatMessage(
                messages.settingsAppearanceDeviceSearchDescription,
              )}
              checked={deviceSearch.enabled}
              onCheckedChange={setDeviceSearchPreference}
            />
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAppearanceSort)}
              subtitle={intl.formatMessage(
                messages.settingsAppearanceSortDescription,
              )}
              trailing={
                <Select
                  variant="compact"
                  label={intl.formatMessage(messages.settingsAppearanceSort)}
                  value={messageSort.sort}
                  groups={[
                    {
                      label: intl.formatMessage(
                        messages.settingsAppearanceSortGroup,
                      ),
                      options: [
                        {
                          value: "relevance",
                          label: intl.formatMessage(
                            messages.settingsAppearanceSortRelevance,
                          ),
                        },
                        {
                          value: "newest",
                          label: intl.formatMessage(
                            messages.settingsAppearanceSortNewest,
                          ),
                        },
                      ],
                    },
                  ]}
                  onValueChange={(value) => {
                    if (value === "relevance" || value === "newest")
                      setMessageSortPreference(value);
                  }}
                />
              }
            />
          </SettingsGroup>
        </div>
        {active && messageWidthError && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceWidthUnsaved)}
            description={messageWidthError}
          >
            <Button
              size="sm"
              onClick={() => appearance.setMessageWidth(messageWidth)}
            >
              {intl.formatMessage(messages.settingsAppearanceWidthRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && details.unsaved && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceLatestUnsaved)}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedDescription,
            )}
          >
            <Button
              size="sm"
              onClick={() => setDetailsDisplayPreference(details.display)}
            >
              {intl.formatMessage(messages.settingsAppearanceLatestRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && followUp.unsaved && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceFollowUpUnsaved,
            )}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedDescription,
            )}
          >
            <Button
              size="sm"
              onClick={() => setFollowUpBehaviorPreference(followUp.behavior)}
            >
              {intl.formatMessage(messages.settingsAppearanceFollowUpRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && clock.unsaved && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceClockUnsaved)}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setClockPreference({})}
            >
              {intl.formatMessage(messages.settingsAppearanceClockRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && autocorrect.unsaved && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceSpellingUnsaved,
            )}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setMessageAutocorrectPreference(autocorrect.enabled)
              }
            >
              {intl.formatMessage(messages.settingsAppearanceSpellingRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && markdownAsTyped.unsaved && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceFormattingUnsaved,
            )}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() =>
                setMarkdownAsTypedPreference(markdownAsTyped.enabled)
              }
            >
              {intl.formatMessage(messages.settingsAppearanceFormattingRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && unreadFirst.unsaved && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceSearchUnsaved)}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setUnreadFirstPreference(unreadFirst.enabled)}
            >
              {intl.formatMessage(messages.settingsAppearanceSearchRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && deviceSearch.unsaved && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceDeviceSearchUnsaved,
            )}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setDeviceSearchPreference(deviceSearch.enabled)}
            >
              {intl.formatMessage(messages.settingsAppearanceDeviceSearchRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && messageSort.unsaved && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceMessageSortUnsaved,
            )}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setMessageSortPreference(messageSort.sort)}
            >
              {intl.formatMessage(messages.settingsAppearanceMessageSortRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && unsaved && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceThreadUnsaved)}
            description={intl.formatMessage(
              messages.settingsAppearanceUnsavedRetryDescription,
            )}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => setThreadPlacementPreference(placement)}
            >
              {intl.formatMessage(messages.settingsAppearanceThreadRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && contrastError && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceVibeUnsaved)}
            description={contrastError}
          >
            <Button size="sm" onClick={() => appearance.setContrast(contrast)}>
              {intl.formatMessage(messages.settingsAppearanceVibeRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && densityError && (
          <ToastNotice
            title={intl.formatMessage(
              messages.settingsAppearanceDensityUnsaved,
            )}
            description={densityError}
          >
            <Button size="sm" onClick={() => appearance.setDensity(density)}>
              {intl.formatMessage(messages.settingsAppearanceDensityRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && accentError && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceAccentUnsaved)}
            description={accentError}
          >
            <Button size="sm" onClick={() => appearance.setAccent(accent)}>
              {intl.formatMessage(messages.settingsAppearanceAccentRetry)}
            </Button>
          </ToastNotice>
        )}

        {active && fontError && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceSizeUnsaved)}
            description={fontError}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => appearance.setFontScale(fontScale)}
            >
              {intl.formatMessage(messages.settingsAppearanceSizeRetry)}
            </Button>
          </ToastNotice>
        )}
        {active && error && (
          <ToastNotice
            title={intl.formatMessage(messages.settingsAppearanceModeUnsaved)}
            description={error}
          >
            <Button
              type="button"
              size="sm"
              onClick={() => appearance.setMode(preference)}
            >
              {intl.formatMessage(messages.settingsAppearanceModeRetry)}
            </Button>
          </ToastNotice>
        )}
      </div>
    </section>
  );
}
