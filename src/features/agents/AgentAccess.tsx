// Who besides its owner may send one of the owner's agents instructions.
// tabs.tsx shows it for an agent that runs here; a hosted type shows
// HostedAgentAccess in a tab of its own, since its provider keeps the list.
import {
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { RelaySession } from "../relay/session";
import type { ChannelList, Profile } from "../relay/contracts";
import { useMemberSearch } from "../../bundled/channels/useMemberSearch";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { Button } from "../../shared/design-system/ui/Button";
import { Checkbox } from "../../shared/design-system/ui/Checkbox";
import { Field } from "../../shared/design-system/ui/Field";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Radio, RadioGroup } from "../../shared/design-system/ui/RadioGroup";
import { SearchField } from "../../shared/design-system/ui/SearchField";
import { Switch } from "../../shared/design-system/ui/Switch";
import { XIcon } from "../../shared/design-system/icons";
import { abbreviatedPublicKey } from "../../shared/identity/public-key";
import {
  MAX_ALLOWED,
  MAX_HOSTED_CHANNELS,
  normalizePubkey,
  OWNER_ONLY,
  type AccessEdit,
  type AgentAccess,
  type AgentAccessMode,
} from "./access-policy";
import { AgentSaveButton } from "./AgentSaveButton";
import type { Agent, Agents } from "./service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    ownerOnlyType: {
      id: "agents.access.ownerOnlyType",
      defaultMessage: "This agent type only takes instructions from its owner.",
    },
    serverNoOthers: {
      id: "agents.access.serverNoOthers",
      defaultMessage:
        "This agent's server doesn't let other people send it instructions.",
    },
    whoCan: {
      id: "agents.access.whoCan",
      defaultMessage: "Who can send instructions",
    },
    onlyMe: { id: "agents.access.onlyMe", defaultMessage: "Only me" },
    maxChannels: {
      id: "agents.access.maxChannels",
      defaultMessage: "You can choose at most {limit} channels.",
    },
    addYourself: {
      id: "agents.access.addYourself",
      defaultMessage:
        "You can always send instructions; no need to add yourself.",
    },
    ownList: {
      id: "agents.access.ownList",
      defaultMessage: "An agent can't be added to its own list.",
    },
    maxPeople: {
      id: "agents.access.maxPeople",
      defaultMessage: "You can add at most {limit} people.",
    },
    notKey: {
      id: "agents.access.notKey",
      defaultMessage:
        "Not a Nostr public key. Paste a full npub or hex key, or choose someone from the results.",
    },
    peopleOrChannels: {
      id: "agents.access.peopleOrChannels",
      defaultMessage: "Me and people or channels I choose",
    },
    people: {
      id: "agents.access.people",
      defaultMessage: "Me and people I choose",
    },
    channelMembers: {
      id: "agents.access.channelMembers",
      defaultMessage: "Members of channels I choose",
    },
    channelMembersHint: {
      id: "agents.access.channelMembersHint",
      defaultMessage:
        "Members of a chosen channel can ask the agent for work only inside that channel.",
    },
    peopleHosted: {
      id: "agents.access.peopleHosted",
      defaultMessage:
        "People you add can do everything this agent can: run commands, read and change the files in its workspace, use its credentials and model budget, and search its knowledge bases. Only add people you trust with all of that.",
    },
    peopleLocal: {
      id: "agents.access.peopleLocal",
      defaultMessage:
        "People you add can make this agent act with its tools and access, such as files, terminal and connected accounts. Its tool permissions and approvals still apply. Only add people you trust.",
    },
    addLabel: {
      id: "agents.access.addLabel",
      defaultMessage: "Add people by name or public key",
    },
    searchOrPaste: {
      id: "agents.access.searchOrPaste",
      defaultMessage: "Search people or paste an npub",
    },
    paste: { id: "agents.access.paste", defaultMessage: "Paste an npub" },
    add: { id: "agents.access.add", defaultMessage: "Add" },
    allowedList: {
      id: "agents.access.allowedList",
      defaultMessage: "People who can send instructions",
    },
    removeName: {
      id: "agents.access.removeName",
      defaultMessage: "Remove {name}",
    },
    remove: { id: "agents.access.remove", defaultMessage: "Remove" },
    noOneHosted: {
      id: "agents.access.noOneHosted",
      defaultMessage: "No one added yet.",
    },
    noOne: {
      id: "agents.access.noOne",
      defaultMessage: "No one added yet: only you can send instructions.",
    },
    channelMembersHosted: {
      id: "agents.access.channelMembersHosted",
      defaultMessage:
        "Every member of a channel you choose, including people added to it later, can do everything this agent can: run commands, read and change its files, use its credentials and model budget, and search its knowledge bases. They can do it only inside that channel, by mentioning the agent. Whoever can add people to the channel can give that access. People who leave the channel lose it within seconds, without a restart.",
    },
    nobodyChosen: {
      id: "agents.access.nobodyChosen",
      defaultMessage: "Nobody is chosen yet: only you can send instructions.",
    },
    answerDms: {
      id: "agents.access.answerDms",
      defaultMessage: "Answer DMs from anyone",
    },
    dmWarning: {
      id: "agents.access.dmWarning",
      defaultMessage:
        "Anyone who can send this agent a direct message can ask it for work.",
    },
    hostedNote: {
      id: "agents.access.hostedNote",
      defaultMessage:
        "They ask by mentioning it in a channel it belongs to, and share its conversation there with you: a message of theirs can redirect what it is doing for you. It ignores their DMs, and only you can use its stop and reset commands or change its settings. Your other agents can always instruct it.",
    },
    restartNote: {
      id: "agents.access.restartNote",
      defaultMessage:
        "Saving restarts the agent, which can interrupt its current task. People and channels you remove keep their access until it has restarted.",
    },
    visibleNote: {
      id: "agents.access.visibleNote",
      defaultMessage:
        "The agent's instructions are visible to the people you authorize. Don't put secrets, internal paths or customer data in the instructions. When someone you authorize asks for something, the agent can only read and reply in the channel or DM where they asked; it can't run commands, read files, use its memory or change its settings for them.",
    },
    savedRestart: {
      id: "agents.access.savedRestart",
      defaultMessage: "Saved. The agent restarts to apply it.",
    },
    saved: { id: "agents.access.saved", defaultMessage: "Saved" },
    cancel: { id: "agents.access.cancel", defaultMessage: "Cancel" },
    notFound: {
      id: "agents.access.notFound",
      defaultMessage: "Can't be found, so it gives nobody access.",
    },
    dmNoAccess: {
      id: "agents.access.dmNoAccess",
      defaultMessage: "A direct message gives nobody access.",
    },
    notInChannel: {
      id: "agents.access.notInChannel",
      defaultMessage:
        "The agent isn't in this channel, so it gives nobody access.",
    },
    channels: { id: "agents.access.channels", defaultMessage: "Channels" },
    noChannels: {
      id: "agents.access.noChannels",
      defaultMessage:
        "This agent isn't in any channels yet. Add it to a channel first.",
    },
    connectFirst: {
      id: "agents.access.connectFirst",
      defaultMessage: "Connect to the community to choose channels.",
    },
    noChannelChosen: {
      id: "agents.access.noChannelChosen",
      defaultMessage: "No channel chosen yet: only you can send instructions.",
    },
    searching: { id: "agents.access.searching", defaultMessage: "Searching…" },
    results: { id: "agents.access.results", defaultMessage: "Search results" },
    addName: { id: "agents.access.addName", defaultMessage: "Add {name}" },
  }),
);

const noProfiles: ReadonlyMap<string, Profile> = new Map();
const noSubscribe = () => () => {};
const noChannels: ChannelList = { status: "idle", channels: [] };

type Policy = Readonly<{
  mode: AgentAccessMode;
  allowed: readonly string[];
  channels: readonly string[];
  dmFromAnyone: boolean;
}>;

const copy = ({ mode, allowed, channels, dmFromAnyone }: Policy): Policy => ({
  mode,
  allowed,
  channels,
  dmFromAnyone,
});

/** The policy a draft saves as: sorted, and owner only with nobody added. */
function effective(
  { mode, allowed, channels, dmFromAnyone }: Policy,
  hosted = false,
): Policy {
  const keys = [...allowed].sort();
  const ids = [...channels].sort();
  // A hosted agent's people and channels combine; a local one has one list.
  if (hosted)
    return mode === "allowlist" && (keys.length || ids.length)
      ? { mode, allowed: keys, channels: ids, dmFromAnyone: false }
      : { mode: "owner_only", allowed: [], channels: [], dmFromAnyone: false };
  if (mode === "allowlist" && keys.length)
    return { mode, allowed: keys, channels: [], dmFromAnyone };
  if (mode === "channels" && ids.length)
    return { mode, allowed: [], channels: ids, dmFromAnyone };
  return { mode: "owner_only", allowed: [], channels: [], dmFromAnyone };
}

/** The edit a saved-as policy sends: only the list its mode uses. */
function accessEdit(
  { mode, allowed, channels, dmFromAnyone }: Policy,
  hosted = false,
) {
  const edit: AccessEdit =
    hosted && mode === "allowlist"
      ? { mode, allowed, channels, dmFromAnyone }
      : mode === "allowlist"
        ? { mode, allowed, dmFromAnyone }
        : mode === "channels"
          ? { mode, channels, dmFromAnyone }
          : { mode, dmFromAnyone };
  return edit;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((entry, i) => entry === b[i]);

const samePolicy = (a: Policy, b: Policy) =>
  a.mode === b.mode &&
  a.dmFromAnyone === b.dmFromAnyone &&
  sameList(a.allowed, b.allowed) &&
  sameList(a.channels, b.channels);

export function AgentAccessSettings({
  guestTurns,
  ...props
}: {
  agents: Pick<Agents, "save">;
  agent: Agent;
  /** Searches the community for people to add and lists the agent's
   * channels; without it, keys are pasted and no channels are offered. */
  session?: RelaySession | undefined;
  /** Whether the agent's type runs turns for anyone but its owner. Without
   * it, only the owner's instructions run, whatever the policy says. */
  guestTurns: boolean;
}) {
  return guestTurns ? (
    <AccessEditor {...props} />
  ) : (
    <OwnerOnlyAccess>{t(txt.ownerOnlyType)}</OwnerOnlyAccess>
  );
}

/** The people and channels a hosted agent's provider lets instruct it: only
 * the owner, or the owner and any mix of the two. Its own turns run
 * elsewhere, with all of its tools. */
export function HostedAgentAccess({
  agent,
  allowed,
  channels,
  save,
  session,
}: {
  agent: Agent;
  /** The provider's list; undefined when it can't keep one. */
  allowed: readonly string[] | undefined;
  /** The provider's channels; undefined when it can't keep any, which
   * offers none and never sends the field. */
  channels?: readonly string[] | undefined;
  /** Replaces only the lists that changed. */
  save(
    change: Readonly<{
      allowed?: readonly string[];
      channels?: readonly string[];
    }>,
  ): Promise<void>;
  session?: RelaySession | undefined;
}) {
  const shown = useMemo<Agent>(
    () => ({
      ...agent,
      access:
        allowed?.length || channels?.length
          ? {
              ...OWNER_ONLY,
              mode: "allowlist",
              allowed: allowed ?? [],
              channels: channels ?? [],
            }
          : OWNER_ONLY,
    }),
    [agent, allowed, channels],
  );
  const offersChannels = channels !== undefined;
  const saveChanges = useMemo(
    () => ({
      save: (_: string, { access }: { access?: AccessEdit }) => {
        const people =
          access?.mode === "allowlist" ? (access.allowed ?? []) : [];
        const chosen =
          access?.mode === "allowlist" ? (access.channels ?? []) : [];
        const change: { allowed?: string[]; channels?: string[] } = {};
        if (!sameList(people, [...(allowed ?? [])].sort()))
          change.allowed = [...people];
        if (offersChannels && !sameList(chosen, [...(channels ?? [])].sort()))
          change.channels = [...chosen];
        return save(change);
      },
    }),
    [allowed, channels, offersChannels, save],
  );
  if (!allowed)
    return <OwnerOnlyAccess>{t(txt.serverNoOthers)}</OwnerOnlyAccess>;
  return (
    <AccessEditor
      hosted
      hostedChannels={offersChannels}
      agents={saveChanges}
      agent={shown}
      session={session}
    />
  );
}

function OwnerOnlyAccess({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-4">
      <InlineHeader title={t(txt.whoCan)} />
      <Field label={t(txt.whoCan)} labelVisibility="hidden" nativeLabel={false}>
        <RadioGroup aria-label={t(txt.whoCan)} value="owner_only" disabled>
          <Radio value="owner_only" variant="card" label={t(txt.onlyMe)} />
        </RadioGroup>
      </Field>
      <p role="note" className="text-body-sm text-subtle">
        {children}
      </p>
    </div>
  );
}

function AccessEditor({
  agents,
  agent,
  session,
  hosted = false,
  hostedChannels = false,
}: {
  agents: Pick<Agents, "save">;
  agent: Agent;
  session?: RelaySession | undefined;
  /** Offers people, and channels with them, never DMs, and says what they
   * can do with a hosted agent. */
  hosted?: boolean;
  /** A hosted agent's provider keeps channels as well as people. */
  hostedChannels?: boolean;
}) {
  const current: AgentAccess = agent.access;
  const form = useId();
  const [draft, setDraft] = useState<Policy>(() => copy(current));
  const [basis, setBasis] = useState(current);
  // What this editor last saved, until the agent's own policy catches up.
  const [committed, setCommitted] = useState<Policy>();
  const [query, setQuery] = useState("");
  const [inputError, setInputError] = useState("");
  const [channelError, setChannelError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [picked, setPicked] =
    useState<ReadonlyMap<string, Profile>>(noProfiles);
  const next = effective(draft, hosted);
  // Follow a policy saved elsewhere while nothing here is unsaved.
  if (basis !== current) {
    const clean = samePolicy(next, effective(committed ?? basis, hosted));
    setBasis(current);
    setCommitted(undefined);
    if (clean && !saving) setDraft(copy(current));
  }
  const saved = committed ?? current;
  const dirty = !samePolicy(next, effective(saved, hosted));

  const profiles = useSyncExternalStore(
    session?.profiles.subscribe ?? noSubscribe,
    () => session?.profiles.snapshot() ?? noProfiles,
    () => noProfiles,
  );
  const listed = draft.allowed.join(":");
  useEffect(() => {
    if (session && listed) void session.profiles.ensure(listed.split(":"));
  }, [session, listed]);
  const nameOf = (key: string) => {
    const profile = profiles.get(key) ?? picked.get(key);
    return profile && !profile.nameIsFallback
      ? profile.name
      : (abbreviatedPublicKey(key) ?? key);
  };

  const edit = (next: typeof draft) => {
    setDraft(next);
    setDone(false);
    setSaveError("");
  };
  const toggleChannel = (id: string, on: boolean) => {
    setChannelError("");
    if (!on)
      return edit({
        ...draft,
        channels: draft.channels.filter((item) => item !== id),
      });
    if (draft.channels.includes(id)) return;
    const limit = hosted ? MAX_HOSTED_CHANNELS : MAX_ALLOWED;
    if (draft.channels.length >= limit) {
      setChannelError(t(txt.maxChannels, { limit }));
      return;
    }
    edit({ ...draft, channels: [...draft.channels, id] });
  };
  const add = (key: string, profile?: Profile) => {
    setInputError("");
    if (key === agent.owner.toLowerCase()) {
      setInputError(t(txt.addYourself));
      return;
    }
    if (key === agent.pubkey) {
      setInputError(t(txt.ownList));
      return;
    }
    if (!draft.allowed.includes(key)) {
      if (draft.allowed.length >= MAX_ALLOWED) {
        setInputError(t(txt.maxPeople, { limit: MAX_ALLOWED }));
        return;
      }
      edit({ ...draft, allowed: [...draft.allowed, key] });
    }
    if (profile) setPicked((old) => new Map(old).set(key, profile));
    setQuery("");
  };
  const addTyped = () => {
    const key = normalizePubkey(query);
    if (key) return add(key);
    setInputError(t(txt.notKey));
  };
  const save = async () => {
    setSaving(true);
    setSaveError("");
    try {
      await agents.save(agent.key, { access: accessEdit(next, hosted) });
      setCommitted(next);
      setDraft(next);
      setDone(true);
    } catch (reason) {
      setSaveError(String(reason instanceof Error ? reason.message : reason));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      id={form}
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && !saving) void save();
      }}
    >
      <InlineHeader title={t(txt.whoCan)} />
      <Field label={t(txt.whoCan)} labelVisibility="hidden" nativeLabel={false}>
        <RadioGroup
          aria-label={t(txt.whoCan)}
          value={draft.mode}
          disabled={saving}
          onValueChange={(value) =>
            edit({ ...draft, mode: value as AgentAccessMode })
          }
        >
          <Radio value="owner_only" variant="card" label={t(txt.onlyMe)} />
          <Radio
            value="allowlist"
            variant="card"
            label={
              hosted && hostedChannels ? t(txt.peopleOrChannels) : t(txt.people)
            }
          />
          {!hosted && (
            <Radio
              value="channels"
              variant="card"
              label={t(txt.channelMembers)}
              description={t(txt.channelMembersHint)}
            />
          )}
        </RadioGroup>
      </Field>
      {draft.mode === "allowlist" && (
        <>
          <p className="text-body-sm text-subtle">
            {hosted ? t(txt.peopleHosted) : t(txt.peopleLocal)}
          </p>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <SearchField
                label={t(txt.addLabel)}
                placeholder={session ? t(txt.searchOrPaste) : t(txt.paste)}
                value={query}
                disabled={saving}
                error={inputError || undefined}
                onValueChange={(value) => {
                  setQuery(value);
                  setInputError("");
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  addTyped();
                }}
              />
            </div>
            <Button
              type="button"
              disabled={saving || !query.trim()}
              onClick={addTyped}
            >
              {t(txt.add)}
            </Button>
          </div>
          {session && (
            <SearchResults
              session={session}
              query={query}
              exclude={[...draft.allowed, agent.owner, agent.pubkey]}
              onAdd={add}
            />
          )}
          {draft.allowed.length ? (
            <ul aria-label={t(txt.allowedList)} className="grid gap-2">
              {draft.allowed.map((key) => (
                <PersonRow
                  key={key}
                  pubkey={key}
                  name={nameOf(key)}
                  picture={(profiles.get(key) ?? picked.get(key))?.picture}
                  action={
                    <IconButton
                      aria-label={t(txt.removeName, { name: nameOf(key) })}
                      title={t(txt.remove)}
                      icon={<XIcon size={16} aria-hidden="true" />}
                      disabled={saving}
                      onClick={() =>
                        edit({
                          ...draft,
                          allowed: draft.allowed.filter((k) => k !== key),
                        })
                      }
                    />
                  }
                />
              ))}
            </ul>
          ) : (
            <p role="status" className="text-body-sm text-subtle">
              {hosted ? t(txt.noOneHosted) : t(txt.noOne)}
            </p>
          )}
          {hosted && hostedChannels && (
            <>
              <p className="text-body-sm text-subtle">
                {t(txt.channelMembersHosted)}
              </p>
              <ChannelPicker
                session={session}
                agentPubkey={agent.pubkey}
                chosen={draft.channels}
                disabled={saving}
                error={channelError}
                onToggle={toggleChannel}
                hosted
              />
            </>
          )}
          {hosted && !next.allowed.length && !next.channels.length && (
            <p role="status" className="text-body-sm text-subtle">
              {t(txt.nobodyChosen)}
            </p>
          )}
        </>
      )}
      {draft.mode === "channels" && (
        <ChannelPicker
          session={session}
          agentPubkey={agent.pubkey}
          chosen={draft.channels}
          disabled={saving}
          error={channelError}
          onToggle={toggleChannel}
        />
      )}
      {!hosted && (
        <Switch
          label={t(txt.answerDms)}
          checked={draft.dmFromAnyone}
          disabled={saving}
          onCheckedChange={(checked) =>
            edit({ ...draft, dmFromAnyone: checked })
          }
        />
      )}
      {draft.dmFromAnyone && (
        <p role="note" className="text-body-sm text-danger">
          {t(txt.dmWarning)}
        </p>
      )}
      {hosted && draft.mode === "allowlist" && (
        <p role="note" className="text-body-sm text-subtle">
          {t(txt.hostedNote)}
        </p>
      )}
      {hosted && dirty && (
        <p role="note" className="text-body-sm text-subtle">
          {t(txt.restartNote)}
        </p>
      )}
      {!hosted && (draft.mode !== "owner_only" || draft.dmFromAnyone) && (
        <p role="note" className="text-body-sm text-subtle">
          {t(txt.visibleNote)}
        </p>
      )}
      {saveError && (
        <p role="alert" className="colmenis-field-error">
          {saveError}
        </p>
      )}
      {done && !dirty && (
        <p role="status" className="text-body-sm text-subtle">
          {hosted ? t(txt.savedRestart) : t(txt.saved)}
        </p>
      )}
      <div className="flex items-center gap-2">
        {dirty && (
          <Button
            type="button"
            variant="subtle"
            disabled={saving}
            onClick={() => {
              setDraft(copy(saved));
              setQuery("");
              setInputError("");
              setSaveError("");
            }}
          >
            {t(txt.cancel)}
          </Button>
        )}
        <AgentSaveButton
          form={form}
          saving={saving}
          disabled={!dirty || saving}
          dirty={dirty}
        />
      </div>
    </form>
  );
}

function ChannelPicker({
  session,
  agentPubkey,
  chosen,
  disabled,
  error,
  onToggle,
  hosted = false,
}: {
  hosted?: boolean;
  session: RelaySession | undefined;
  agentPubkey: string;
  chosen: readonly string[];
  disabled: boolean;
  error: string;
  onToggle(id: string, on: boolean): void;
}) {
  const queries = session?.channels;
  useEffect(() => queries?.ensureList(), [queries]);
  const list = useSyncExternalStore(
    queries?.subscribeList ?? noSubscribe,
    () => queries?.list() ?? noChannels,
    () => noChannels,
  );
  // Channels, not DMs or Solo chats, whose signed roster lists the agent.
  // A chosen channel stays listed after the agent leaves it, to be removed.
  const options = useMemo(() => {
    const names = new Map(list.channels.map(({ id, name }) => [id, name]));
    const member = list.channels
      .filter(
        (item) =>
          !item.huddle &&
          !item.archived &&
          !item.metadataPending &&
          (item.channelType === "stream" || item.channelType === "forum") &&
          !!item.members?.includes(agentPubkey),
      )
      .map(({ id, name }) => ({ id, name }));
    const listed = new Set(member.map(({ id }) => id));
    const known = new Map(list.channels.map((item) => [item.id, item]));
    const rest = chosen
      .filter((id) => !listed.has(id))
      .map((id) => {
        const item = known.get(id);
        // Said only once the list is read, or "not found" would be a guess.
        const problem: string | undefined =
          !hosted || list.status !== "ready"
            ? undefined
            : !item
              ? t(txt.notFound)
              : item.channelType === "dm" || item.channelType === "solo"
                ? t(txt.dmNoAccess)
                : t(txt.notInChannel);
        return { id, name: names.get(id) ?? id, problem };
      });
    const all: { id: string; name: string; problem?: string | undefined }[] = [
      ...member,
      ...rest,
    ];
    return all.sort((a, b) => a.name.localeCompare(b.name));
  }, [list, agentPubkey, chosen, hosted]);
  return (
    <>
      {options.length ? (
        <ul aria-label={t(txt.channels)} className="grid gap-2">
          {options.map(({ id, name, problem }) => (
            <li key={id}>
              <Checkbox
                label={`#${name}`}
                checked={chosen.includes(id)}
                disabled={disabled}
                onCheckedChange={(checked) => onToggle(id, checked)}
              />
              {problem && (
                <p className="pl-6 text-caption text-danger">{problem}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="text-body-sm text-subtle">
          {session ? t(txt.noChannels) : t(txt.connectFirst)}
        </p>
      )}
      {error && (
        <p role="alert" className="colmenis-field-error">
          {error}
        </p>
      )}
      {!hosted && !chosen.length && options.length > 0 && (
        <p role="status" className="text-body-sm text-subtle">
          {t(txt.noChannelChosen)}
        </p>
      )}
    </>
  );
}

function SearchResults({
  session,
  query,
  exclude,
  onAdd,
}: {
  session: RelaySession;
  query: string;
  exclude: readonly string[];
  onAdd(pubkey: string, profile: Profile): void;
}) {
  const search = useMemberSearch(session, query, true);
  const people = search.people.filter(
    (person) => !exclude.includes(person.pubkey),
  );
  if (search.error)
    return (
      <p role="alert" className="colmenis-field-error">
        {search.error}
      </p>
    );
  if (search.loading)
    return (
      <p role="status" className="text-body-sm text-subtle">
        {t(txt.searching)}
      </p>
    );
  if (!people.length) return null;
  return (
    <ul aria-label={t(txt.results)} className="grid gap-2">
      {people.map(({ pubkey, ...profile }) => (
        <PersonRow
          key={pubkey}
          pubkey={pubkey}
          name={profile.name}
          picture={profile.picture}
          action={
            <Button
              type="button"
              size="xs"
              aria-label={t(txt.addName, { name: profile.name })}
              onClick={() => onAdd(pubkey, profile)}
            >
              {t(txt.add)}
            </Button>
          }
        />
      ))}
    </ul>
  );
}

function PersonRow({
  pubkey,
  name,
  picture,
  action,
}: {
  pubkey: string;
  name: string;
  picture: string | undefined;
  action: ReactNode;
}) {
  const key = abbreviatedPublicKey(pubkey);
  return (
    <li className="flex min-w-0 items-center gap-3">
      <Avatar
        src={picture}
        alt=""
        fallback={name}
        size="small"
        shape="circle"
      />
      <span className="grid min-w-0 flex-1">
        <span className="truncate text-body-sm">{name}</span>
        {key && key !== name && (
          <span className="truncate text-caption text-subtle">{key}</span>
        )}
      </span>
      {action}
    </li>
  );
}
