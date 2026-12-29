import {
  CalendarIcon,
  ChatCircleIcon,
  HashIcon,
  RobotIcon,
  UserIcon,
} from "../../shared/design-system/icons/index";
import { activeIntl } from "../../i18n/intl";
import { NavigationItem } from "../../shared/design-system/ui/NavigationItem";
import { ValueChip } from "../../shared/design-system/ui/ValueChip";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";

const copy = plain(
  defineMessages({
    fromLabel: {
      id: "shell.search.guide.from.label",
      defaultMessage: "Who sent it",
    },
    fromAbout: {
      id: "shell.search.guide.from.about",
      defaultMessage:
        "Messages one person sent. Type a name after it to pick someone, or me for your own.",
    },
    fromExample: {
      id: "shell.search.guide.from.example",
      defaultMessage: "Your messages",
    },
    inLabel: {
      id: "shell.search.guide.in.label",
      defaultMessage: "Where it was sent",
    },
    inAbout: {
      id: "shell.search.guide.in.about",
      defaultMessage:
        "Messages in one channel, or in:@name for your direct messages with someone.",
    },
    inExample: {
      id: "shell.search.guide.in.example",
      defaultMessage: "In #{channel}",
    },
    askLabel: {
      id: "shell.search.guide.ask.label",
      defaultMessage: "Ask {agent}",
    },
    askAbout: {
      id: "shell.search.guide.ask.about",
      defaultMessage:
        "{agent} searches Colmenis for you and answers in a new chat. Filters you’ve added stay in the question.",
    },
    askExample: {
      id: "shell.search.guide.ask.example",
      defaultMessage: "Ask a question",
    },
    yourAgentLower: {
      id: "shell.search.guide.yourAgent.lower",
      defaultMessage: "your agent",
    },
    yourAgentUpper: {
      id: "shell.search.guide.yourAgent.upper",
      defaultMessage: "Your agent",
    },
    duringLabel: {
      id: "shell.search.guide.during.label",
      defaultMessage: "When it was sent",
    },
    duringAbout: {
      id: "shell.search.guide.during.about",
      defaultMessage:
        "Messages from a day, a month (march or 2026-03) or a year, or from the past few days, weeks, months or years (7d, 2w, 3m, 1y).",
    },
    today: { id: "shell.search.guide.during.today", defaultMessage: "Today" },
    past7: {
      id: "shell.search.guide.during.past7",
      defaultMessage: "Past 7 days",
    },
    inMarch: {
      id: "shell.search.guide.during.march",
      defaultMessage: "In March",
    },
    thisYear: {
      id: "shell.search.guide.during.year",
      defaultMessage: "This year",
    },
    beforeLabel: {
      id: "shell.search.guide.before.label",
      defaultMessage: "Before a day",
    },
    beforeAbout: {
      id: "shell.search.guide.before.about",
      defaultMessage:
        "Messages sent before a day, not on it. Name the day as YYYY-MM-DD, today or yesterday.",
    },
    beforeExample: {
      id: "shell.search.guide.before.example",
      defaultMessage: "Before today",
    },
    afterLabel: {
      id: "shell.search.guide.after.label",
      defaultMessage: "After a day",
    },
    afterAbout: {
      id: "shell.search.guide.after.about",
      defaultMessage:
        "Messages sent on or after a day. Name the day as YYYY-MM-DD, today or yesterday.",
    },
    afterExample: {
      id: "shell.search.guide.after.example",
      defaultMessage: "Since yesterday",
    },
    onLabel: {
      id: "shell.search.guide.on.label",
      defaultMessage: "On one day",
    },
    onAbout: {
      id: "shell.search.guide.on.about",
      defaultMessage:
        "Messages sent on a single day. Name the day as YYYY-MM-DD, today or yesterday.",
    },
    onExample: {
      id: "shell.search.guide.on.example",
      defaultMessage: "Yesterday",
    },
    phraseLabel: {
      id: "shell.search.guide.phrase.label",
      defaultMessage: "Exact words",
    },
    phraseAbout: {
      id: "shell.search.guide.phrase.about",
      defaultMessage:
        "Words in quotes match together, in that order. Put - before a word to leave it out.",
    },
    phraseExample: {
      id: "shell.search.guide.phrase.example",
      defaultMessage: "That phrase",
    },
    phraseExclude: {
      id: "shell.search.guide.phrase.exclude",
      defaultMessage: "Without “draft”",
    },
    try: { id: "shell.search.guide.try", defaultMessage: "Try" },
  }),
);

/** A filter the guide teaches, with what Enter on its row types. */
export type GuideFilter = {
  key: "from" | "in" | "during" | "before" | "after" | "on" | "ask" | "phrase";
  label: string;
  /** What the row's Enter types, which opens that filter's own picker. */
  syntax: string;
  about: string;
  /** Complete filters to try, each with what it finds. */
  examples: readonly (readonly [example: string, meaning: string])[];
  icon: typeof UserIcon;
};

/**
 * The filters search reads, in plain words. `channel` names a real channel
 * for the `in:` example; `agent` is who `ask:` asks, by name once known.
 * Searching one conversation already has its `in:`.
 */
export function guideFilters({
  channel,
  ask,
  agent,
  scoped,
}: {
  channel?: string | undefined;
  /** Whether `ask:` can start a chat here. */
  ask: boolean;
  agent?: string | undefined;
  scoped: boolean;
}): GuideFilter[] {
  const filters: (GuideFilter | false)[] = [
    {
      key: "from",
      label: activeIntl().formatMessage(copy.fromLabel),
      syntax: "from:",
      about: activeIntl().formatMessage(copy.fromAbout),
      examples: [["from:me", activeIntl().formatMessage(copy.fromExample)]],
      icon: UserIcon,
    },
    !scoped && {
      key: "in",
      label: activeIntl().formatMessage(copy.inLabel),
      syntax: "in:",
      about: activeIntl().formatMessage(copy.inAbout),
      examples: channel
        ? [
            [
              `in:#${channel}`,
              activeIntl().formatMessage(copy.inExample, { channel }),
            ],
          ]
        : [],
      icon: HashIcon,
    },
    ask && {
      key: "ask",
      label: activeIntl().formatMessage(copy.askLabel, {
        agent: agent ?? activeIntl().formatMessage(copy.yourAgentLower),
      }),
      syntax: "ask:",
      about: activeIntl().formatMessage(copy.askAbout, {
        agent: agent ?? activeIntl().formatMessage(copy.yourAgentUpper),
      }),
      examples: [
        ["ask: what did we ship?", activeIntl().formatMessage(copy.askExample)],
      ],
      icon: RobotIcon,
    },

    {
      key: "during",
      label: activeIntl().formatMessage(copy.duringLabel),
      syntax: "during:",
      about: activeIntl().formatMessage(copy.duringAbout),
      examples: [
        ["during:today", activeIntl().formatMessage(copy.today)],
        ["during:7d", activeIntl().formatMessage(copy.past7)],
        ["during:march", activeIntl().formatMessage(copy.inMarch)],
        [
          `during:${new Date().getFullYear()}`,
          activeIntl().formatMessage(copy.thisYear),
        ],
      ],
      icon: CalendarIcon,
    },
    {
      key: "before",
      label: activeIntl().formatMessage(copy.beforeLabel),
      syntax: "before:",
      about: activeIntl().formatMessage(copy.beforeAbout),
      examples: [
        ["before:today", activeIntl().formatMessage(copy.beforeExample)],
      ],
      icon: CalendarIcon,
    },
    {
      key: "after",
      label: activeIntl().formatMessage(copy.afterLabel),
      syntax: "after:",
      about: activeIntl().formatMessage(copy.afterAbout),
      examples: [
        ["after:yesterday", activeIntl().formatMessage(copy.afterExample)],
      ],
      icon: CalendarIcon,
    },
    {
      key: "on",
      label: activeIntl().formatMessage(copy.onLabel),
      syntax: "on:",
      about: activeIntl().formatMessage(copy.onAbout),
      examples: [["on:yesterday", activeIntl().formatMessage(copy.onExample)]],
      icon: CalendarIcon,
    },
    {
      key: "phrase",
      label: activeIntl().formatMessage(copy.phraseLabel),
      syntax: '"',
      about: activeIntl().formatMessage(copy.phraseAbout),
      examples: [
        ['"release notes"', activeIntl().formatMessage(copy.phraseExample)],
        ["-draft", activeIntl().formatMessage(copy.phraseExclude)],
      ],
      icon: ChatCircleIcon,
    },
  ];
  return filters.filter((filter) => !!filter);
}

/** What a filter's row types, as the guide shows it. */
export const syntaxOf = (filter: GuideFilter) =>
  filter.key === "phrase" ? "“…”" : filter.syntax;

/** A filter as it's typed, led by a dot in the hue of its operator. */
export function FilterSyntax({
  text,
  operator = text.slice(0, text.indexOf(":")),
}: {
  text: string;
  operator?: string;
}) {
  return (
    <ValueChip
      icon={
        <svg
          viewBox="0 0 12 12"
          className="search-guide-dot"
          data-operator={operator}
          aria-hidden="true"
        >
          <circle cx="6" cy="6" r="3" />
        </svg>
      }
    >
      <code>{text}</code>
    </ValueChip>
  );
}

/** What a filter finds, with examples to try. */
export function FilterGuidePreview({
  filter,
  onTry,
}: {
  filter: GuideFilter;
  onTry: (example: string) => void;
}) {
  return (
    <div className="search-peek-card">
      <div className="search-peek-summary">
        <div className="search-peek-head">
          <FilterSyntax operator={filter.key} text={syntaxOf(filter)} />
          <span className="search-peek-title text-label">{filter.label}</span>
        </div>
        <p className="search-peek-about text-body-sm">{filter.about}</p>
      </div>
      {filter.examples.length > 0 && (
        <div className="search-guide-examples">
          <span className="text-label-sm text-subtle">
            {activeIntl().formatMessage(copy.try)}
          </span>
          <div className="search-guide-tries">
            {filter.examples.map(([example, meaning]) => (
              <NavigationItem
                key={example}
                variant="option"
                multiline
                // The field keeps focus, so typing carries on after the example.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onTry(example)}
                label={
                  <>
                    <FilterSyntax operator={filter.key} text={example} />{" "}
                    <span className="text-body-sm text-subtle">{meaning}</span>
                  </>
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
