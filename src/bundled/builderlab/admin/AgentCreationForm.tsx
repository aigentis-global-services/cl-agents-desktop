import { useEffect, useState } from "react";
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
import { ErrorLine } from "./parts";
import { useLoad, usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

const MEMBERS_PER_PAGE = 50;

const MODES: readonly {
  value: AgentCreationMode;
  label: string;
  description: string;
}[] = [
  {
    value: "everyone",
    label: "Everyone",
    description: "Every member and administrator of the community.",
  },
  {
    value: "selected",
    label: "Selected members",
    description: "Community administrators and the members you choose.",
  },
  {
    value: "admins",
    label: "Admins only",
    description: "Only the administrators of the community.",
  },
];

// Colmenis addition (COL-450, ADR D98): how agents make channels.
const CHANNEL_MODES: readonly {
  value: AgentChannelCreation;
  label: string;
  description: string;
}[] = [
  {
    value: "draft",
    label: "Agent channel proposals require your acceptance",
    description:
      "An agent proposes a channel and the person who asked creates it, with their own account.",
  },
  {
    value: "direct",
    label: "Agents create channels directly",
    description: "Every agent of this community creates channels on its own.",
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
      title={`Agent creation in ${name}`}
      description="Who may create agents in this community."
      actions={
        <Button disabled={pending} onClick={onClose}>
          Cancel
        </Button>
      }
    >
      {current.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading agent creation">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : current.state.kind === "failed" ? (
        <div className="grid gap-3">
          <ErrorLine
            error={current.state.error}
            message={words(current.state.error)}
          />
          <div>
            <Button onClick={current.reload}>Try again</Button>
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
      <Field label="Who may create agents" nativeLabel={false}>
        <RadioGroup
          aria-label="Who may create agents"
          value={mode}
          onValueChange={(value) => setMode(value as AgentCreationMode)}
        >
          {MODES.map((choice) => (
            <Radio
              key={choice.value}
              value={choice.value}
              variant="card"
              label={choice.label}
              description={choice.description}
            />
          ))}
        </RadioGroup>
      </Field>
      <p className="m-0 text-caption text-subtle">
        Guests can never create agents. Organization owners and administrators
        always can.
      </p>
      {limit !== undefined && (
        <p className="m-0 text-caption text-subtle">
          Organization limit: {limit} {limit === 1 ? "agent" : "agents"} per
          person. Colmenis operators set it.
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
          The {creators.length} selected{" "}
          {creators.length === 1 ? "member is" : "members are"} kept, and apply
          again if you choose Selected members.
        </p>
      )}
      <Field label="How agents create channels" nativeLabel={false}>
        <RadioGroup
          aria-label="How agents create channels"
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
              label={choice.label}
              description={choice.description}
            />
          ))}
        </RadioGroup>
      </Field>
      {confirming && (
        <p role="note" className="m-0 text-body-sm text-danger">
          On 2026-12-23 an agent created 12 channels without asking anyone. With
          this setting every agent of this community can create channels without
          asking anyone. Only continue if you want that.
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
          {confirming ? "Confirm and save" : "Save changes"}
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
      <section aria-label="Selected members" className="grid gap-2">
        <p className="m-0 text-label-sm">Members who may create agents</p>
        {creators.length === 0 ? (
          <p className="m-0 text-body-sm text-subtle">
            No one yet. Only the administrators may create agents.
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
                  aria-label={`Remove ${label(person)}`}
                  onClick={() =>
                    onChange(creators.filter((c) => c.userId !== person.userId))
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-label="Add members" className="grid gap-2">
        <SearchField
          label="Find members"
          placeholder="Name or email"
          value={query}
          onValueChange={setQuery}
        />
        {members.state.kind === "loading" ? (
          <LoadingRegion pending label="Loading members">
            <div className="min-h-8" />
          </LoadingRegion>
        ) : members.state.kind === "failed" ? (
          <div className="grid gap-2">
            <ErrorLine
              error={members.state.error}
              message={words(members.state.error)}
            />
            <div>
              <Button onClick={members.reload}>Try again</Button>
            </div>
          </div>
        ) : candidates.length === 0 && !members.hasMore ? (
          <p className="m-0 text-body-sm text-subtle">
            {search ? "No member matches." : "No other members to add."}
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
                  aria-label={`Add ${label(person)}`}
                  onClick={() => onChange([...creators, person])}
                >
                  Add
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
              Show more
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
