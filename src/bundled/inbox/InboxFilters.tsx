import type { ReactNode, Ref } from "react";
import styles from "./Inbox.module.css";
import { Button } from "../../shared/design-system/ui/Button";
import { Switch } from "../../shared/design-system/ui/Switch";
import { Tabs } from "../../shared/design-system/ui/Tabs";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
} from "../../shared/design-system/ui/Menu";
import { CaretDownIcon } from "../../shared/design-system/icons";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";
import type { MessageDescriptor } from "react-intl";

const messages = plain(
  defineMessages({
    all: { id: "inbox.filterAll", defaultMessage: "All" },
    threads: { id: "inbox.filterThreads", defaultMessage: "Threads" },
    mentions: { id: "inbox.filterMentions", defaultMessage: "Mentions" },
    dms: { id: "inbox.filterDms", defaultMessage: "DMs" },
    reactions: { id: "inbox.filterReactions", defaultMessage: "Reactions" },
    anyone: { id: "inbox.senderAnyone", defaultMessage: "Anyone" },
    people: { id: "inbox.senderPeople", defaultMessage: "People" },
    agents: { id: "inbox.senderAgents", defaultMessage: "Agents" },
    fromAnyone: { id: "inbox.fromAnyone", defaultMessage: "From anyone" },
    fromPeople: { id: "inbox.fromPeople", defaultMessage: "From people" },
    fromAgents: { id: "inbox.fromAgents", defaultMessage: "From agents" },
    type: { id: "inbox.activityType", defaultMessage: "Activity type" },
    from: { id: "inbox.from", defaultMessage: "From" },
    unread: { id: "inbox.unread", defaultMessage: "Unread" },
  }),
);

export type ActivityFilter =
  | "all"
  | "threads"
  | "mentions"
  | "dms"
  | "reactions";
export type SenderFilter = "everyone" | "humans" | "agents";
const views = [
  { value: "all", label: messages.all },
  { value: "threads", label: messages.threads },
  { value: "mentions", label: messages.mentions },
  { value: "dms", label: messages.dms },
  { value: "reactions", label: messages.reactions },
] as const;
const senders = [
  { value: "everyone", label: messages.anyone, from: messages.fromAnyone },
  { value: "humans", label: messages.people, from: messages.fromPeople },
  { value: "agents", label: messages.agents, from: messages.fromAgents },
] as const;
const text = (descriptor: MessageDescriptor) =>
  activeIntl().formatMessage(descriptor);

/**
 * Type tabs, From and Unread as one left-aligned group, like Slack's Activity,
 * so Unread stays in view on a wide page. From's visible label stays short so
 * the bar fits one row in a narrow list; its name says the choice, and a fill
 * shows when it narrows the list.
 */
export function InboxFilters({
  view,
  sender,
  unreadOnly,
  triggerRef,
  onViewChange,
  onSenderChange,
  onUnreadChange,
  status,
}: {
  view: ActivityFilter;
  sender: SenderFilter;
  unreadOnly: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  onViewChange(view: ActivityFilter): void;
  onSenderChange(sender: SenderFilter): void;
  onUnreadChange(checked: boolean): void;
  /** Refresh status, sharing the last line with Unread so it never adds one. */
  status?: ReactNode;
}) {
  const from = senders.find((entry) => entry.value === sender) ?? senders[0];
  const fromLabel = text(from.from);
  return (
    <div className={styles.filters}>
      <div className={styles.typeTabs}>
        <Tabs
          label={text(messages.type)}
          variant="panel"
          size="sm"
          value={view}
          items={views.map(({ value, label }) => ({
            value,
            label: text(label),
          }))}
          onValueChange={onViewChange}
        />
      </div>
      <MenuRoot>
        <MenuTrigger
          ref={triggerRef}
          render={
            <Button
              size="sm"
              variant={sender === "everyone" ? "ghost" : "subtle"}
              aria-label={fromLabel}
              title={fromLabel}
            >
              {text(messages.from)}
              <CaretDownIcon size="1rem" />
            </Button>
          }
        />
        <MenuPopup
          aria-label={text(messages.from)}
          style={{ maxHeight: "var(--available-height)" }}
        >
          <MenuRadioGroup
            value={sender}
            onValueChange={(value) => onSenderChange(value as SenderFilter)}
          >
            {senders.map(({ value, label }) => (
              <MenuRadioItem key={value} value={value} closeOnClick>
                {text(label)}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuPopup>
      </MenuRoot>
      <Switch
        label={text(messages.unread)}
        checked={unreadOnly}
        onCheckedChange={onUnreadChange}
      />
      {status}
    </div>
  );
}
