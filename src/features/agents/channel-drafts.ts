// Colmenis addition (COL-450, ADR D98): channel drafts, a channel an agent in
// the cloud proposed and its requester creates from a form.
import { canonicalDetailsName } from "../relay/channel-details-protocol";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    anAgent: { id: "agents.channelDrafts.anAgent", defaultMessage: "An agent" },
    nameControl: {
      id: "agents.channelDrafts.nameControl",
      defaultMessage: "Enter a channel name without control characters.",
    },
    nameLength: {
      id: "agents.channelDrafts.nameLength",
      defaultMessage: "Keep the channel name to {max} characters.",
    },
    purposeLine: {
      id: "agents.channelDrafts.purposeLine",
      defaultMessage: "Write the purpose on one line.",
    },
    purposeLength: {
      id: "agents.channelDrafts.purposeLength",
      defaultMessage: "Keep the purpose to {max} characters.",
    },
    people: {
      id: "agents.channelDrafts.people",
      defaultMessage:
        "A channel starts with at most {max} people and agents together.",
    },
    notApproved: {
      id: "agents.channelDrafts.notApproved",
      defaultMessage:
        "The channel was created, but the proposal could not be marked accepted: {reason}",
    },
  }),
);

export type ChannelVisibility = "open" | "private";
export type ChannelKind = "stream" | "forum";

/** What the person edits before the channel exists. */
export type ChannelDraftForm = Readonly<{
  name: string;
  /** One line; empty for none. */
  purpose: string;
  visibility: ChannelVisibility;
  channelType: ChannelKind;
  /** People to add, lowercase hex public keys. */
  members: readonly string[];
  /** Agents to add, lowercase hex public keys. */
  agents: readonly string[];
}>;

export type ChannelDraft = Readonly<{
  id: string;
  status: "pending" | "approved" | "rejected" | "expired";
  /** The community the channel is made in. */
  community: string | undefined;
  requestedByName: string;
  requestedById: string;
  form: ChannelDraftForm;
  /** The channel an approved draft made. */
  channelId: string | undefined;
  createdAt: number | undefined;
  expiresAt: number | undefined;
}>;

/** A saved change as the runtime names it; `null` clears. */
export type ChannelDraftChanges = Readonly<{
  channel_name?: string;
  purpose?: string | null;
  visibility?: ChannelVisibility;
  channel_type?: ChannelKind;
  member_pubkeys?: readonly string[] | null;
  agent_pubkeys?: readonly string[] | null;
}>;

/** A hosted provider's channel drafts for the signed-in requester. */
export type RemoteChannelDrafts = Readonly<{
  list(
    input: Readonly<{ signal: AbortSignal }>,
  ): Promise<readonly ChannelDraft[]>;
  update(
    input: Readonly<{
      draftId: string;
      changes: ChannelDraftChanges;
      signal: AbortSignal;
    }>,
  ): Promise<ChannelDraft>;
  approve(
    input: Readonly<{
      draftId: string;
      channelId: string;
      signal: AbortSignal;
    }>,
  ): Promise<ChannelDraft>;
  reject(
    input: Readonly<{ draftId: string; signal: AbortSignal }>,
  ): Promise<ChannelDraft>;
}>;

const KEY = /^[0-9a-f]{64}$/;
const MAX_NAME = 255;
const MAX_PURPOSE = 200;
const MAX_PEOPLE = 32;
// biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this rejects.
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;
const time = (value: unknown) => {
  const parsed = typeof value === "string" ? Date.parse(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : undefined;
};
const keys = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((key): key is string => typeof key === "string")
    : [];

/** Reads one channel draft as the runtime sends it; anything else is refused. */
export function parseChannelDraft(value: unknown): ChannelDraft {
  const row = value as Record<string, unknown> | null;
  const form = (row?.form ?? row?.payload) as
    | Record<string, unknown>
    | null
    | undefined;
  if (
    !row ||
    typeof row !== "object" ||
    row.kind !== "channel" ||
    !text(row.draft_id) ||
    !["pending", "approved", "rejected", "expired"].includes(
      String(row.status),
    ) ||
    !form ||
    typeof form !== "object" ||
    typeof form.channel_name !== "string"
  )
    throw new Error("Builderlab returned an invalid channel draft.");
  return {
    id: row.draft_id as string,
    status: row.status as ChannelDraft["status"],
    community: text(row.community_url),
    requestedByName: text(row.requested_by_agent_name) ?? t(txt.anAgent),
    requestedById: text(row.requested_by_agent_id) ?? "",
    form: {
      name: form.channel_name,
      purpose: typeof form.purpose === "string" ? form.purpose : "",
      visibility: form.visibility === "private" ? "private" : "open",
      channelType: form.channel_type === "forum" ? "forum" : "stream",
      members: keys(form.member_pubkeys),
      agents: keys(form.agent_pubkeys),
    },
    channelId: text(row.resolved_channel_id),
    createdAt: time(row.created_at),
    expiresAt: time(row.expires_at),
  };
}

/** The people and agents together, without repeats, as the channel's `p` tags. */
export const channelPeople = (form: ChannelDraftForm) => [
  ...new Set([...form.members, ...form.agents]),
];

export type ChannelFormErrors = Readonly<{
  name?: string;
  purpose?: string;
  people?: string;
}>;

/** The runtime's rules, so a form is refused before it is sent. */
export function channelFormErrors(form: ChannelDraftForm): ChannelFormErrors {
  const name = canonicalDetailsName(form.name);
  const purpose = form.purpose.trim();
  const people = channelPeople(form);
  return {
    ...(!name || CONTROL.test(name)
      ? { name: t(txt.nameControl) }
      : [...name].length > MAX_NAME
        ? { name: t(txt.nameLength, { max: MAX_NAME }) }
        : {}),
    ...(/[\r\n]/.test(purpose) || CONTROL.test(purpose)
      ? { purpose: t(txt.purposeLine) }
      : [...purpose].length > MAX_PURPOSE
        ? { purpose: t(txt.purposeLength, { max: MAX_PURPOSE }) }
        : {}),
    ...(people.length > MAX_PEOPLE || people.some((key) => !KEY.test(key))
      ? {
          people: t(txt.people, { max: MAX_PEOPLE }),
        }
      : {}),
  };
}

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index]);

/** What the person changed, canonical, in the runtime's words. */
export function channelFormChanges(
  from: ChannelDraftForm,
  to: ChannelDraftForm,
): ChannelDraftChanges {
  const name = canonicalDetailsName(to.name);
  const purpose = to.purpose.trim();
  const members = [...new Set(to.members)];
  const agents = [...new Set(to.agents)];
  return {
    ...(name !== canonicalDetailsName(from.name) ? { channel_name: name } : {}),
    ...(purpose !== from.purpose.trim() ? { purpose: purpose || null } : {}),
    ...(to.visibility !== from.visibility ? { visibility: to.visibility } : {}),
    ...(to.channelType !== from.channelType
      ? { channel_type: to.channelType }
      : {}),
    ...(!same(members, from.members)
      ? { member_pubkeys: members.length ? members : null }
      : {}),
    ...(!same(agents, from.agents)
      ? { agent_pubkeys: agents.length ? agents : null }
      : {}),
  };
}

/** The channel exists in the community but the runtime was not told. Accepting
 * again with `channelId` only repeats the approval. */
export class ChannelCreatedNotApproved extends Error {
  override name = "ChannelCreatedNotApproved";
  readonly channelId: string;
  constructor(channelId: string, reason: string) {
    super(t(txt.notApproved, { reason }));
    this.channelId = channelId;
  }
}

const reasonOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** Accept: save the form, create the channel with the person's own key, then
 * tell the runtime which channel it is. With `channelId` the channel already
 * exists, so only the approval is retried. */
export async function acceptChannelDraft({
  draft,
  form,
  source,
  createChannel,
  signal,
  channelId,
}: {
  draft: ChannelDraft;
  form: ChannelDraftForm;
  source: RemoteChannelDrafts;
  createChannel(input: {
    name: string;
    description?: string;
    visibility: ChannelVisibility;
    channelType: ChannelKind;
    members: readonly string[];
  }): Promise<string>;
  signal: AbortSignal;
  channelId?: string | undefined;
}): Promise<{ channelId: string; draft: ChannelDraft }> {
  let id = channelId;
  if (id === undefined) {
    const changes = channelFormChanges(draft.form, form);
    if (Object.keys(changes).length)
      await source.update({ draftId: draft.id, changes, signal });
    const purpose = form.purpose.trim();
    id = await createChannel({
      name: canonicalDetailsName(form.name),
      ...(purpose ? { description: purpose } : {}),
      visibility: form.visibility,
      channelType: form.channelType,
      members: channelPeople(form),
    });
  }
  try {
    const approved = await source.approve({
      draftId: draft.id,
      channelId: id,
      signal,
    });
    return { channelId: id, draft: approved };
  } catch (error) {
    throw new ChannelCreatedNotApproved(id, reasonOf(error));
  }
}
