import { useEffect, useState } from "react";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { Radio, RadioGroup } from "../../../shared/design-system/ui/RadioGroup";
import { SearchField } from "../../../shared/design-system/ui/SearchField";
import type {
  AgentChannelCreation,
  AgentCreation,
  AgentCreationMode,
  CommunityPerson,
} from "../organizations/agent-creation";
import type { AgentCreationPort } from "./communities";
import { commonText } from "./common-text";
import { ErrorLine } from "./parts";
import { useLoad, usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const creationText = plain(
  defineMessages({
    modeEveryone: {
      id: "admin.agentCreation.modeEveryone",
      defaultMessage: "Everyone",
    },
    modeEveryoneDescription: {
      id: "admin.agentCreation.modeEveryoneDescription",
      defaultMessage: "Every member and administrator of the community.",
    },
    modeSelected: {
      id: "admin.agentCreation.modeSelected",
      defaultMessage: "Selected members",
    },
    modeSelectedDescription: {
      id: "admin.agentCreation.modeSelectedDescription",
      defaultMessage: "Community administrators and the members you choose.",
    },
    modeAdmins: {
      id: "admin.agentCreation.modeAdmins",
      defaultMessage: "Admins only",
    },
    modeAdminsDescription: {
      id: "admin.agentCreation.modeAdminsDescription",
      defaultMessage: "Only the administrators of the community.",
    },
    channelDraft: {
      id: "admin.agentCreation.channelDraft",
      defaultMessage: "Agent channel proposals require your acceptance",
    },
    channelDraftDescription: {
      id: "admin.agentCreation.channelDraftDescription",
      defaultMessage:
        "An agent proposes a channel and the person who asked creates it, with their own account.",
    },
    channelDirect: {
      id: "admin.agentCreation.channelDirect",
      defaultMessage: "Agents create channels directly",
    },
    channelDirectDescription: {
      id: "admin.agentCreation.channelDirectDescription",
      defaultMessage:
        "Every agent of this community creates channels on its own.",
    },
    title: {
      id: "admin.agentCreation.title",
      defaultMessage: "Agent creation in {name}",
    },
    description: {
      id: "admin.agentCreation.description",
      defaultMessage: "Who may create agents in this community.",
    },
    loading: {
      id: "admin.agentCreation.loading",
      defaultMessage: "Loading agent creation",
    },
    whoMayCreate: {
      id: "admin.agentCreation.whoMayCreate",
      defaultMessage: "Who may create agents",
    },
    guestsNote: {
      id: "admin.agentCreation.guestsNote",
      defaultMessage:
        "Guests can never create agents. Organization owners and administrators always can.",
    },
    orgLimit: {
      id: "admin.agentCreation.orgLimit",
      defaultMessage:
        "Organization limit: {limit, plural, one {# agent} other {# agents}} per person. Colmenis operators set it.",
    },
    keptSelected: {
      id: "admin.agentCreation.keptSelected",
      defaultMessage:
        "The {count} selected {count, plural, one {member is} other {members are}} kept, and apply again if you choose Selected members.",
    },
    howChannels: {
      id: "admin.agentCreation.howChannels",
      defaultMessage: "How agents create channels",
    },
    directWarning: {
      id: "admin.agentCreation.directWarning",
      defaultMessage:
        "On 2026-12-23 an agent created 12 channels without asking anyone. With this setting every agent of this community can create channels without asking anyone. Only continue if you want that.",
    },
    confirmSave: {
      id: "admin.agentCreation.confirmSave",
      defaultMessage: "Confirm and save",
    },
    selectedSection: {
      id: "admin.agentCreation.selectedSection",
      defaultMessage: "Selected members",
    },
    creatorsTitle: {
      id: "admin.agentCreation.creatorsTitle",
      defaultMessage: "Members who may create agents",
    },
    noCreators: {
      id: "admin.agentCreation.noCreators",
      defaultMessage: "No one yet. Only the administrators may create agents.",
    },
    removePerson: {
      id: "admin.agentCreation.removePerson",
      defaultMessage: "Remove {name}",
    },
    addMembers: {
      id: "admin.agentCreation.addMembers",
      defaultMessage: "Add members",
    },
    findMembers: {
      id: "admin.agentCreation.findMembers",
      defaultMessage: "Find members",
    },
    loadingMembers: {
      id: "admin.agentCreation.loadingMembers",
      defaultMessage: "Loading members",
    },
    noMatch: {
      id: "admin.agentCreation.noMatch",
      defaultMessage: "No member matches.",
    },
    noOthers: {
      id: "admin.agentCreation.noOthers",
      defaultMessage: "No other members to add.",
    },
    addPerson: {
      id: "admin.agentCreation.addPerson",
      defaultMessage: "Add {name}",
    },
  }),
);

const MEMBERS_PER_PAGE = 50;

const MODES: readonly {
  value: AgentCreationMode;
  label: MessageDescriptor;
  description: MessageDescriptor;
}[] = [
  {
    value: "everyone",
    label: creationText.modeEveryone,
    description: creationText.modeEveryoneDescription,
  },
  {
    value: "selected",
    label: creationText.modeSelected,
    description: creationText.modeSelectedDescription,
  },
  {
    value: "admins",
    label: creationText.modeAdmins,
    description: creationText.modeAdminsDescription,
  },
];

// Colmenis addition (COL-450, ADR D98): how agents make channels.
const CHANNEL_MODES: readonly {
  value: AgentChannelCreation;
  label: MessageDescriptor;
  description: MessageDescriptor;
}[] = [
  {
    value: "draft",
    label: creationText.channelDraft,
    description: creationText.channelDraftDescription,
  },
  {
    value: "direct",
    label: creationText.channelDirect,
    description: creationText.channelDirectDescription,
  },
];

const label = (person: CommunityPerson) =>
  person.name ?? person.email ?? person.userId;

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** The server's own words for a refusal; the panel's general ones otherwise. */
const words = (error: unknown) =>
  error instanceof Error && error.message ? error.message : undefined;

/** Who may create agents in one community: everyone, selected members or its
 * administrators. Builderlab keeps the setting; organization owners and
 * administrators always may, and guests never. */
export function AgentCreationForm({
  source,
  communityId,
  name,
  limit,
  onClose,
  onSaved,
}: {
  source: AgentCreationPort;
  communityId: string;
  name: string;
  /** The organization's per-person agent limit, where the reader may see it. */
  limit?: number | undefined;
  onClose(): void;
  onSaved(): void;
}) {
  const intl = activeIntl();
  const current = useLoad<AgentCreation>(
    (signal) => source.agentCreation(communityId, signal),
    communityId,
  );
  const { pending, error, run } = useSubmit();
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={intl.formatMessage(creationText.title, { name })}
      description={intl.formatMessage(creationText.description)}
      actions={
        <Button disabled={pending} onClick={onClose}>
          {intl.formatMessage(commonText.cancel)}
        </Button>
      }
    >
      {current.state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(creationText.loading)}>
          <div className="min-h-24" />
        </LoadingRegion>
      ) : current.state.kind === "failed" ? (
        <div className="grid gap-3">
          <ErrorLine
            error={current.state.error}
            message={words(current.state.error)}
          />
          <div>
            <Button onClick={current.reload}>
              {intl.formatMessage(commonText.tryAgain)}
            </Button>
          </div>
        </div>
      ) : (
        <Editor
          key={`${current.state.value.mode}:${current.state.value.channelCreation}:${current.state.value.creators
            .map((person) => person.userId)
            .join(",")}`}
          source={source}
          communityId={communityId}
          start={current.state.value}
          limit={limit}
          pending={pending}
          error={error}
          run={run}
          onSaved={onSaved}
        />
      )}
    </Dialog>
  );
}

function Editor({
  source,
  communityId,
  start,
  limit,
  pending,
  error,
  run,
  onSaved,
}: {
  source: AgentCreationPort;
  communityId: string;
  start: AgentCreation;
  limit: number | undefined;
  pending: boolean;
  error: unknown;
  run: ReturnType<typeof useSubmit>["run"];
  onSaved(): void;
}) {
  const intl = activeIntl();
  const [mode, setMode] = useState(start.mode);
  const [creators, setCreators] = useState<readonly CommunityPerson[]>(
    start.creators,
  );
  const [channelCreation, setChannelCreation] = useState(start.channelCreation);
  const startIds = start.creators.map((person) => person.userId);
  const ids = creators.map((person) => person.userId);
  const channelsChanged = channelCreation !== start.channelCreation;
  const changed =
    mode !== start.mode || !sameSet(ids, startIds) || channelsChanged;
  // Turning direct creation on asks for one more click, after the warning.
  const confirming = channelsChanged && channelCreation === "direct";

  const save = async () => {
    const saved = await run(async (signal) => {
      await source.updateAgentCreation(
        communityId,
        {
          ...(mode !== start.mode ? { mode } : {}),
          ...(!sameSet(ids, startIds) ? { creators: ids } : {}),
          ...(channelsChanged ? { channelCreation } : {}),
        },
        signal,
      );
    });
    if (saved) onSaved();
  };

  return (
    <div className="grid gap-4">
      <Field
        label={intl.formatMessage(creationText.whoMayCreate)}
        nativeLabel={false}
      >
        <RadioGroup
          aria-label={intl.formatMessage(creationText.whoMayCreate)}
          value={mode}
          onValueChange={(value) => setMode(value as AgentCreationMode)}
        >
          {MODES.map((choice) => (
            <Radio
              key={choice.value}
              value={choice.value}
              variant="card"
              label={intl.formatMessage(choice.label)}
              description={intl.formatMessage(choice.description)}
            />
          ))}
        </RadioGroup>
      </Field>
      <p className="m-0 text-caption text-subtle">
        {intl.formatMessage(creationText.guestsNote)}
      </p>
      {limit !== undefined && (
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(creationText.orgLimit, { limit })}
        </p>
      )}
      {mode === "selected" && (
        <Creators
          source={source}
          communityId={communityId}
          creators={creators}
          onChange={setCreators}
        />
      )}
      {mode !== "selected" && creators.length > 0 && (
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(creationText.keptSelected, {
            count: creators.length,
          })}
        </p>
      )}
      <Field
        label={intl.formatMessage(creationText.howChannels)}
        nativeLabel={false}
      >
        <RadioGroup
          aria-label={intl.formatMessage(creationText.howChannels)}
          value={channelCreation}
          onValueChange={(value) =>
            setChannelCreation(value as AgentChannelCreation)
          }
        >
          {CHANNEL_MODES.map((choice) => (
            <Radio
              key={choice.value}
              value={choice.value}
              variant="card"
              label={intl.formatMessage(choice.label)}
              description={intl.formatMessage(choice.description)}
            />
          ))}
        </RadioGroup>
      </Field>
      {confirming && (
        <p role="note" className="m-0 text-body-sm text-danger">
          {intl.formatMessage(creationText.directWarning)}
        </p>
      )}
      {error !== undefined && (
        <ErrorLine error={error} message={words(error)} />
      )}
      <div className="flex justify-end">
        <Button
          variant="prominent"
          loading={pending}
          disabled={!changed || pending}
          onClick={() => void save()}
        >
          {confirming
            ? intl.formatMessage(creationText.confirmSave)
            : intl.formatMessage(commonText.saveChanges)}
        </Button>
      </div>
    </div>
  );
}

function Creators({
  source,
  communityId,
  creators,
  onChange,
}: {
  source: AgentCreationPort;
  communityId: string;
  creators: readonly CommunityPerson[];
  onChange(creators: readonly CommunityPerson[]): void;
}) {
  const intl = activeIntl();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const members = usePagedList(async (cursor, signal) => {
    const page = await source.communityMembers(
      communityId,
      { query: search || undefined, limit: MEMBERS_PER_PAGE, cursor },
      signal,
    );
    return {
      items: [...page.members],
      ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
    };
  }, `${communityId}|${search}`);
  const chosen = new Set(creators.map((person) => person.userId));
  const candidates = members.items.filter(
    (person) => !chosen.has(person.userId),
  );

  return (
    <div className="grid gap-3">
      <section
        aria-label={intl.formatMessage(creationText.selectedSection)}
        className="grid gap-2"
      >
        <p className="m-0 text-label-sm">
          {intl.formatMessage(creationText.creatorsTitle)}
        </p>
        {creators.length === 0 ? (
          <p className="m-0 text-body-sm text-subtle">
            {intl.formatMessage(creationText.noCreators)}
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-1 p-0">
            {creators.map((person) => (
              <li
                key={person.userId}
                className="flex items-center justify-between gap-2"
              >
                <PersonText person={person} />
                <Button
                  size="sm"
                  aria-label={intl.formatMessage(creationText.removePerson, {
                    name: label(person),
                  })}
                  onClick={() =>
                    onChange(creators.filter((c) => c.userId !== person.userId))
                  }
                >
                  {intl.formatMessage(commonText.remove)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        aria-label={intl.formatMessage(creationText.addMembers)}
        className="grid gap-2"
      >
        <SearchField
          label={intl.formatMessage(creationText.findMembers)}
          placeholder={intl.formatMessage(commonText.nameOrEmail)}
          value={query}
          onValueChange={setQuery}
        />
        {members.state.kind === "loading" ? (
          <LoadingRegion
            pending
            label={intl.formatMessage(creationText.loadingMembers)}
          >
            <div className="min-h-8" />
          </LoadingRegion>
        ) : members.state.kind === "failed" ? (
          <div className="grid gap-2">
            <ErrorLine
              error={members.state.error}
              message={words(members.state.error)}
            />
            <div>
              <Button onClick={members.reload}>
                {intl.formatMessage(commonText.tryAgain)}
              </Button>
            </div>
          </div>
        ) : candidates.length === 0 && !members.hasMore ? (
          <p className="m-0 text-body-sm text-subtle">
            {search
              ? intl.formatMessage(creationText.noMatch)
              : intl.formatMessage(creationText.noOthers)}
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-1 p-0">
            {candidates.map((person) => (
              <li
                key={person.userId}
                className="flex items-center justify-between gap-2"
              >
                <PersonText person={person} />
                <Button
                  size="sm"
                  aria-label={intl.formatMessage(creationText.addPerson, {
                    name: label(person),
                  })}
                  onClick={() => onChange([...creators, person])}
                >
                  {intl.formatMessage(commonText.add)}
                </Button>
              </li>
            ))}
          </ul>
        )}
        {members.hasMore && (
          <div>
            <Button
              loading={members.loadingMore}
              onClick={() => void members.loadMore()}
            >
              {intl.formatMessage(commonText.showMore)}
            </Button>
          </div>
        )}
        {members.moreError !== undefined && (
          <ErrorLine
            error={members.moreError}
            message={words(members.moreError)}
          />
        )}
      </section>
    </div>
  );
}

function PersonText({ person }: { person: CommunityPerson }) {
  return (
    <span className="min-w-0 break-words text-body-sm">
      {label(person)}
      {person.name && person.email && (
        <span className="block text-caption text-subtle">{person.email}</span>
      )}
    </span>
  );
}
