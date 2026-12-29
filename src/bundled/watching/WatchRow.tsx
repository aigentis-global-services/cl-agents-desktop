import { interestPaused } from "../../features/agents/attention";
import * as React from "react";
import type { Context } from "../../plugins/author";
import type { Agent, Watch } from "./model";
import type { RelaySession } from "../../features/relay/session";
import { relativeTimestamp } from "../../shared/relative-timestamp";
import { sourceCompleted } from "../../features/agents/attention";
import {
  ChatCircleIcon,
  GearIcon,
  HashIcon,
  ClockIcon,
  TerminalWindowIcon,
  CodeIcon,
  ArrowSquareOutIcon,
  CaretRightIcon,
  CircleIcon,
} from "../../shared/design-system/icons";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPopup,
} from "../../shared/design-system/ui/Popover";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuGroup,
  MenuGroupLabel,
  MenuSeparator,
  MenuNote,
} from "../../shared/design-system/ui/Menu";
import { ActivityExpansion } from "../../features/messages/ActivityExpansion";
import {
  title,
  heading,
  describe,
  channelIcon,
  type Channel,
} from "./presentation";
import { problem, useAction } from "./actions";
import { createAttentionActivity } from "./Activity";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    active: { id: "watching.active", defaultMessage: "Active" },
    paused: { id: "watching.paused", defaultMessage: "Paused" },
    typeMessages: { id: "watching.typeMessages", defaultMessage: "Messages" },
    allJoined: {
      id: "watching.allJoinedChannels",
      defaultMessage: "All joined channels",
    },
    typeSchedule: { id: "watching.typeSchedule", defaultMessage: "Schedule" },
    typeCommand: { id: "watching.typeCommand", defaultMessage: "Command" },
    typeFunction: { id: "watching.typeFunction", defaultMessage: "Function" },
    indep: {
      id: "watching.independentTurn",
      defaultMessage: "Independent turn",
    },
    detailsFor: {
      id: "watching.detailsFor",
      defaultMessage: "Details for {name}",
    },
    sourceDetails: {
      id: "watching.sourceDetailsFor",
      defaultMessage: "Source details for {name}",
    },
    allChannels: { id: "watching.allChannels", defaultMessage: "All channels" },
    channelCount: {
      id: "watching.channelCount",
      defaultMessage: "{count} channels",
    },
    watches: { id: "watching.watches", defaultMessage: "Watches" },
    deliversTo: {
      id: "watching.deliversToLabel",
      defaultMessage: "Delivers to",
    },
    thread: { id: "watching.threadName", defaultMessage: "{name} thread" },
    openTarget: { id: "watching.openTarget", defaultMessage: "Open {target}" },
    statusFor: {
      id: "watching.watchStatusFor",
      defaultMessage: "Watch status for {name}",
    },
    trigger: { id: "watching.trigger", defaultMessage: "Trigger" },
    gone: {
      id: "watching.watchGone",
      defaultMessage: "This watch no longer exists.",
    },
    pause: { id: "watching.pause", defaultMessage: "Pause" },
    resume: { id: "watching.resume", defaultMessage: "Resume" },
    deleteNamed: {
      id: "watching.deleteNamed",
      defaultMessage: "Delete {name}",
    },
    delete: { id: "watching.delete", defaultMessage: "Delete" },
    interestPaused: {
      id: "watching.interestPaused",
      defaultMessage:
        "This interest is paused. Resume it to run enabled watches.",
    },
    askTimer: {
      id: "watching.askTimer",
      defaultMessage: "Ask {agent} to set this timer’s next run.",
    },
    deleteTitleNamed: {
      id: "watching.deleteTitleNamed",
      defaultMessage: "Delete {name}?",
    },
    deleteTimer: {
      id: "watching.deleteTimerTitle",
      defaultMessage: "Delete this timer?",
    },
    deleteWatch: {
      id: "watching.deleteWatchTitle",
      defaultMessage: "Delete this watch?",
    },
    deleteBody: {
      id: "watching.deleteBody",
      defaultMessage:
        "This deletes the {kind, select, timer {“{title}” timer} other {watch}}. The agent will stop watching for this trigger. This cannot be undone.",
    },
    cancel: { id: "watching.cancel", defaultMessage: "Cancel" },
    watchDetailsFor: {
      id: "watching.watchDetailsFor",
      defaultMessage: "Watch details for {name}",
    },
    watchDetails: {
      id: "watching.watchDetails",
      defaultMessage: "Watch details",
    },
    filteredMessages: {
      id: "watching.filteredMessages",
      defaultMessage: "Filtered messages",
    },
    allMessages: { id: "watching.allMessages", defaultMessage: "All messages" },
    detailPreview: {
      id: "watching.detailPreview",
      defaultMessage: "{type} · {detail}",
    },
    source: { id: "watching.source", defaultMessage: "Source" },
    runsIn: { id: "watching.runsInLabel", defaultMessage: "Runs in" },
    lastWoke: { id: "watching.lastWoke", defaultMessage: "Last woke" },
    command: { id: "watching.commandSection", defaultMessage: "Command" },
    newMessages: {
      id: "watching.newMessagesIn",
      defaultMessage:
        "New messages in {where}{filtered, select, yes {, filtered for relevance} other {}}.",
    },
    timerTrigger: {
      id: "watching.timerTrigger",
      defaultMessage: "{schedule}. {prompt}",
    },
    openLabel: { id: "watching.openLabel", defaultMessage: "Open {label}" },
    filters: { id: "watching.filters", defaultMessage: "Filters" },
    repliesOnly: { id: "watching.repliesOnly", defaultMessage: "Replies only" },
    topLevel: {
      id: "watching.topLevelOnly",
      defaultMessage: "Top-level messages only",
    },
    technical: {
      id: "watching.technicalFilters",
      defaultMessage: "Technical filters",
    },
  }),
);

export function createWatchComponents({
  agents,
  navigation,
}: Pick<Context, "agents" | "navigation">) {
  const h = React.createElement;
  const activity = createAttentionActivity(navigation);
  const { Destination, WatchActivity } = activity;
  function Subscription({
    agent,
    slug,
    watch,
    name,
    find,
    scope,
    session,
    returnFocus,
  }: {
    agent: Agent;
    slug: string;
    watch: Watch;
    name(id: string): string;
    find(id: string): Channel | undefined;
    scope?: string | undefined;
    session?: RelaySession | undefined;
    returnFocus: React.RefObject<HTMLElement | null>;
  }) {
    const row = React.useRef<HTMLLIElement>(null);
    const popup = React.useRef<HTMLDivElement>(null);
    React.useLayoutEffect(
      () => () => {
        if (
          row.current?.contains(document.activeElement) ||
          popup.current?.contains(document.activeElement)
        )
          returnFocus.current?.focus();
      },
      [returnFocus],
    );
    const [open, setOpen] = React.useState(false);
    const action = useAction();
    const trigger = React.useRef<HTMLButtonElement>(null);
    const cancel = React.useRef<HTMLButtonElement>(null);
    // The watch as the open dialog reviewed it; a watch changed meanwhile
    // is refused rather than deleted unseen.
    const [confirming, setConfirming] =
      React.useState<Agent["attention"][string]>();
    const remove = (expected: Agent["attention"][string]) =>
      action.run(async () => {
        await agents.save(agent.key, {
          attentionExpected: { [slug]: expected },
          attention: { [slug]: null },
        });
        setConfirming(undefined);
      });
    const detailsId = React.useId();
    const history = agent.attentionHistory?.[slug];
    const command =
      watch.type === "source" && watch.provider === "attention/command";
    const timer = agent.timers[slug];
    const paused = interestPaused(agent.attention, watch.interest_id);
    const description = describe(watch, Date.now() / 1000, timer, paused);
    // Timers have no name; a nameless watch is labelled by its Interest.
    const ownName = "name" in watch && watch.name;
    const label = heading(ownName || title(watch.interest_id ?? slug.slice(6)));
    // Timers under one Interest share its label; their schedules tell them
    // apart wherever a control names the row.
    const rowName =
      watch.type === "timer"
        ? `${label.text}, ${description.title}`
        : label.text;
    const completed = sourceCompleted(agent.sourceRuns, agent.attention[slug]);
    const state =
      watch.enabled && !paused && !completed && !description.spent
        ? "Active"
        : "Paused";
    const section = (label: string, content: React.ReactNode) => (
      <dl key={label} className="attention-expanded-meta text-body-sm">
        <div>
          <dt className="text-subtle">{label}</dt>
          <dd>{content}</dd>
        </div>
      </dl>
    );
    const shown =
      watch.type === "source"
        ? agents.presentWatch(watch, label.text)
        : undefined;
    const {
      type,
      icon: TypeIcon,
      target,
    } = (() => {
      switch (watch.type) {
        case "event":
          return {
            type: activeIntl().formatMessage(messages.typeMessages),
            icon: ChatCircleIcon,
            target:
              watch.channels === "all"
                ? activeIntl().formatMessage(messages.allJoined)
                : watch.channels.map(name).join(", "),
          };
        case "timer":
          return {
            type: activeIntl().formatMessage(messages.typeSchedule),
            icon: ClockIcon,
            target: description.title,
          };
        case "source": {
          const command = watch.provider === "attention/command";
          const commandTitle =
            command && Array.isArray(watch.config.command)
              ? watch.name ||
                watch.config.command
                  .slice(0, 2)
                  .map((part, index) =>
                    index ? part : String(part).split(/[\\/]/).pop(),
                  )
                  .join(" ")
              : label.text;
          return {
            type: command
              ? activeIntl().formatMessage(messages.typeCommand)
              : (shown?.type ??
                activeIntl().formatMessage(messages.typeFunction)),
            icon: command ? TerminalWindowIcon : (shown?.icon ?? CodeIcon),
            target: shown?.target || commandTitle,
          };
        }
      }
    })();
    const technicalFilters =
      watch.type === "event" &&
      Boolean(
        watch.authors?.length ||
          watch.exclude_authors?.length ||
          Object.keys(watch.tags ?? {}).length ||
          watch.kinds?.length !== 1 ||
          watch.kinds[0] !== 9,
      );
    const destination = activeIntl().formatMessage(messages.indep);
    return (
      <li
        ref={row}
        className="attention-card"
        data-expanded={open || undefined}
        data-disabled={!watch.enabled || undefined}
        data-paused={
          completed || description.spent || !watch.enabled ? "" : undefined
        }
      >
        <div className="attention-table-row">
          <button
            className="attention-heading"
            type="button"
            aria-label={activeIntl().formatMessage(messages.detailsFor, {
              name: rowName,
            })}
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
          >
            <TypeIcon size={16} aria-hidden={true} />
            <span
              className="attention-title text-body-sm text-primary"
              title={watch.type === "timer" ? description.title : label.text}
            >
              {watch.type === "timer" ? description.title : label.text}
            </span>
          </button>
          {watch.type !== "timer" && (
            <div className="attention-reference">
              <div className="attention-reference-item">
                <PopoverRoot>
                  <PopoverTrigger
                    render={
                      <Button
                        variant="outline"
                        size="xs"
                        style={{
                          paddingInlineStart: "var(--space-2)",
                        }}
                        aria-label={activeIntl().formatMessage(
                          messages.sourceDetails,
                          { name: label.text },
                        )}
                      >
                        <span className="attention-pill-icon">
                          {h(watch.type === "event" ? HashIcon : TypeIcon, {
                            size: 12,
                            "aria-hidden": true,
                          })}
                        </span>
                        <span className="attention-reference-label">
                          {watch.type === "event"
                            ? watch.channels === "all"
                              ? activeIntl().formatMessage(messages.allChannels)
                              : watch.channels.length === 1
                                ? name(watch.channels[0] ?? "")
                                : activeIntl().formatMessage(
                                    messages.channelCount,
                                    { count: watch.channels.length },
                                  )
                            : (shown?.target ?? type)}
                        </span>
                      </Button>
                    }
                  />
                  <PopoverPopup
                    align="end"
                    aria-label={activeIntl().formatMessage(
                      messages.sourceDetails,
                      { name: label.text },
                    )}
                    finalFocus={() =>
                      row.current?.isConnected
                        ? true
                        : (returnFocus.current ?? false)
                    }
                  >
                    <div className="attention-popover-content">
                      {watch.type === "event" ? (
                        <dl className="attention-expanded-meta attention-channel-table text-body-sm">
                          <div>
                            <dt className="text-subtle">
                              {activeIntl().formatMessage(messages.watches)}
                            </dt>
                            <dd>
                              {watch.channels === "all"
                                ? activeIntl().formatMessage(messages.allJoined)
                                : watch.channels.map((channel) => (
                                    <div
                                      key={channel}
                                      className="attention-destination-label"
                                    >
                                      {h(channelIcon(find(channel)), {
                                        size: 16,
                                        "aria-hidden": true,
                                      })}
                                      {name(channel)}
                                    </div>
                                  ))}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-subtle">
                              {activeIntl().formatMessage(messages.deliversTo)}
                            </dt>
                            <dd>
                              {watch.channel
                                ? watch.root
                                  ? activeIntl().formatMessage(
                                      messages.thread,
                                      { name: name(watch.channel) },
                                    )
                                  : name(watch.channel)
                                : activeIntl().formatMessage(messages.indep)}
                            </dd>
                          </div>
                        </dl>
                      ) : watch.provider === "attention/command" ? (
                        <pre className="attention-command text-mono">
                          {Array.isArray(watch.config.command)
                            ? watch.config.command.join(" ")
                            : label.text}
                        </pre>
                      ) : (
                        <dl className="attention-expanded-meta attention-channel-table text-body-sm">
                          <div>
                            <dt className="text-caption text-subtle">{type}</dt>
                            <dd>{target}</dd>
                          </div>
                        </dl>
                      )}
                      {shown?.link && (
                        <Button
                          variant="link"
                          size="inline"
                          nativeButton={false}
                          role="link"
                          aria-label={activeIntl().formatMessage(
                            messages.openTarget,
                            { target },
                          )}
                          render={(props) => (
                            <a
                              {...props}
                              href={shown.link?.href}
                              target="_blank"
                              rel="noreferrer"
                            />
                          )}
                        >
                          <ArrowSquareOutIcon size={16} aria-hidden={true} />
                          {shown.link.title}
                        </Button>
                      )}
                      {shown?.details && h(shown.details)}
                    </div>
                  </PopoverPopup>
                </PopoverRoot>
              </div>
            </div>
          )}
          <div className="attention-destination">
            {watch.channel ? (
              <Destination
                channel={watch.channel}
                root={watch.root}
                name={name(watch.channel)}
                scope={scope}
                summary={find(watch.channel)}
                prefix=""
                compact={true}
              />
            ) : (
              <span className="text-caption text-subtle">
                {activeIntl().formatMessage(messages.indep)}
              </span>
            )}
          </div>
          <div className="attention-status">
            <MenuRoot>
              <MenuTrigger
                render={
                  <Button
                    ref={trigger}
                    variant="subtle"
                    size="xs"
                    style={{ paddingInlineStart: "var(--space-2)" }}
                    aria-label={activeIntl().formatMessage(messages.statusFor, {
                      name: rowName,
                    })}
                  >
                    <span className="attention-pill-icon">
                      <CircleIcon
                        data-accent={state === "Active" ? "citrus" : undefined}
                        data-color-mode={
                          state === "Active" ? "light" : undefined
                        }
                        size={12}
                        aria-hidden={true}
                        fill="currentColor"
                        strokeWidth={0}
                        style={
                          state === "Active"
                            ? { color: "var(--affordance-accent-prominent)" }
                            : undefined
                        }
                        className={
                          state === "Active" ? undefined : "text-subtle"
                        }
                      />
                    </span>
                    <span>
                      {state === "Active"
                        ? activeIntl().formatMessage(messages.active)
                        : activeIntl().formatMessage(messages.paused)}
                    </span>
                  </Button>
                }
              />
              <MenuPopup
                size="compact"
                align="end"
                ref={popup}
                aria-label={activeIntl().formatMessage(messages.statusFor, {
                  name: rowName,
                })}
                finalFocus={() =>
                  row.current?.isConnected
                    ? true
                    : (returnFocus.current ?? false)
                }
              >
                <MenuGroup>
                  <MenuGroupLabel>
                    {activeIntl().formatMessage(messages.trigger)}
                  </MenuGroupLabel>
                  <MenuItem
                    disabled={
                      action.pending ||
                      (watch.type === "timer" && !watch.enabled)
                    }
                    closeOnClick={false}
                    onClick={() =>
                      void action.run(async () => {
                        const expected = agent.attention[slug];
                        if (!expected)
                          throw new Error(
                            activeIntl().formatMessage(messages.gone),
                          );
                        return agents.save(agent.key, {
                          watchEnabled: {
                            [slug]: { enabled: !watch.enabled, expected },
                          },
                        });
                      })
                    }
                  >
                    {watch.enabled
                      ? activeIntl().formatMessage(messages.pause)
                      : activeIntl().formatMessage(messages.resume)}
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    tone="danger"
                    disabled={action.pending}
                    aria-label={activeIntl().formatMessage(
                      messages.deleteNamed,
                      { name: rowName },
                    )}
                    onClick={() => {
                      // Pause/Resume share this action; a refused Pause's
                      // error must not open inside the dialog.
                      action.reset();
                      setConfirming(agent.attention[slug]);
                    }}
                  >
                    {activeIntl().formatMessage(messages.delete)}
                  </MenuItem>
                  {interestPaused(agent.attention, watch.interest_id) && (
                    <MenuNote>
                      {activeIntl().formatMessage(messages.interestPaused)}
                    </MenuNote>
                  )}
                  {watch.type === "timer" && !watch.enabled && (
                    <MenuNote>
                      {activeIntl().formatMessage(messages.askTimer, {
                        agent: agent.name,
                      })}
                    </MenuNote>
                  )}
                </MenuGroup>
              </MenuPopup>
            </MenuRoot>
          </div>
        </div>
        {confirming && (
          <AlertDialog
            // A nameless watch shares its Interest's label, and the Interest's
            // own dialog is a few pixels away, so name the kind instead.
            title={
              ownName
                ? activeIntl().formatMessage(messages.deleteTitleNamed, {
                    name: label.text,
                  })
                : watch.type === "timer"
                  ? activeIntl().formatMessage(messages.deleteTimer)
                  : activeIntl().formatMessage(messages.deleteWatch)
            }
            description={activeIntl().formatMessage(messages.deleteBody, {
              kind: watch.type === "timer" ? "timer" : "watch",
              title: description.title,
            })}
            pending={action.pending}
            initialFocus={cancel}
            finalFocus={() =>
              trigger.current?.isConnected
                ? trigger.current
                : (returnFocus.current ?? false)
            }
            onClose={() => setConfirming(undefined)}
            actions={
              <>
                <Button
                  ref={cancel}
                  disabled={action.pending}
                  onClick={() => setConfirming(undefined)}
                >
                  {activeIntl().formatMessage(messages.cancel)}
                </Button>
                <Button
                  variant="destructive"
                  loading={action.pending}
                  onClick={() => void remove(confirming)}
                >
                  {activeIntl().formatMessage(messages.delete)}
                </Button>
              </>
            }
          >
            {problem(action.error)}
          </AlertDialog>
        )}
        {!confirming && problem(action.error)}
        <ActivityExpansion open={open} className="attention-expansion">
          <div id={detailsId} className="attention-details">
            <details className="attention-watch-details">
              <summary
                className="attention-disclosure text-body-sm text-subtle"
                aria-label={activeIntl().formatMessage(
                  messages.watchDetailsFor,
                  { name: rowName },
                )}
              >
                <span className="attention-disclosure-icon">
                  <GearIcon size={16} aria-hidden={true} />
                </span>
                <span className="whitespace-nowrap">
                  {activeIntl().formatMessage(messages.watchDetails)}
                </span>
                <span className="attention-detail-preview">
                  {activeIntl().formatMessage(messages.detailPreview, {
                    type,
                    detail:
                      watch.type === "event"
                        ? watch.classifier
                          ? activeIntl().formatMessage(
                              messages.filteredMessages,
                            )
                          : activeIntl().formatMessage(messages.allMessages)
                        : watch.type === "timer"
                          ? description.title
                          : target,
                  })}
                </span>
                <CaretRightIcon size={16} aria-hidden={true} />
              </summary>
              <div className="attention-configuration">
                <dl className="attention-expanded-meta text-body-sm">
                  <div>
                    <dt className="text-subtle">
                      {activeIntl().formatMessage(messages.source)}
                    </dt>
                    <dd>{type}</dd>
                  </div>
                  <div>
                    <dt className="text-subtle">
                      {activeIntl().formatMessage(messages.runsIn)}
                    </dt>
                    <dd>
                      {watch.channel ? (
                        <Destination
                          channel={watch.channel}
                          root={watch.root}
                          name={name(watch.channel)}
                          scope={scope}
                          summary={find(watch.channel)}
                          prefix=""
                        />
                      ) : (
                        destination
                      )}
                    </dd>
                  </div>
                  {history?.lastWokeAt && (
                    <div>
                      <dt className="text-subtle">
                        {activeIntl().formatMessage(messages.lastWoke)}
                      </dt>
                      <dd>{relativeTimestamp(history.lastWokeAt)}</dd>
                    </div>
                  )}
                </dl>
                {watch.type === "source" &&
                watch.provider === "attention/command"
                  ? section(
                      activeIntl().formatMessage(messages.command),
                      <pre className="text-caption text-standard">
                        <code>
                          {Array.isArray(watch.config.command)
                            ? watch.config.command.join(" ")
                            : label.text}
                        </code>
                      </pre>,
                    )
                  : section(
                      activeIntl().formatMessage(messages.trigger),
                      watch.type === "source"
                        ? label.text
                        : watch.type === "event"
                          ? activeIntl().formatMessage(messages.newMessages, {
                              where:
                                watch.channels === "all"
                                  ? activeIntl()
                                      .formatMessage(messages.allJoined)
                                      .toLowerCase()
                                  : watch.channels.map(name).join(", "),
                              filtered: watch.classifier ? "yes" : "no",
                            })
                          : activeIntl().formatMessage(messages.timerTrigger, {
                              schedule: description.title,
                              prompt: watch.prompt,
                            }),
                    )}
                {!shown?.details && label.url && (
                  <a
                    href={label.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-body-sm"
                  >
                    {activeIntl().formatMessage(messages.openLabel, {
                      label: label.text,
                    })}
                  </a>
                )}
                {watch.type === "event" &&
                  (technicalFilters ||
                    watch.classifier ||
                    watch.is_reply !== undefined) &&
                  section(
                    activeIntl().formatMessage(messages.filters),
                    <div className="text-body-sm">
                      {watch.is_reply !== undefined && (
                        <p>
                          {watch.is_reply
                            ? activeIntl().formatMessage(messages.repliesOnly)
                            : activeIntl().formatMessage(messages.topLevel)}
                        </p>
                      )}
                      {Object.entries(watch.classifier?.questions ?? {}).map(
                        ([id, question]) => (
                          <p key={id}>{question.question}</p>
                        ),
                      )}
                      {technicalFilters && (
                        <details>
                          <summary
                            className={
                              "attention-disclosure text-body-sm text-subtle"
                            }
                          >
                            {activeIntl().formatMessage(messages.technical)}
                            <CaretRightIcon size={16} aria-hidden={true} />
                          </summary>
                          <pre className="text-caption text-standard">
                            {JSON.stringify(
                              {
                                kinds: watch.kinds ?? "all",
                                authors: watch.authors,
                                exclude_authors: watch.exclude_authors,
                                tags: watch.tags,
                              },
                              null,
                              2,
                            )}
                          </pre>
                        </details>
                      )}
                    </div>,
                  )}
              </div>
            </details>
            <WatchActivity
              history={history}
              label={rowName}
              session={session}
              scope={scope}
              command={command}
              messages={watch.type === "event"}
            />
          </div>
        </ActivityExpansion>
      </li>
    );
  }

  return { Subscription, ...activity };
}
