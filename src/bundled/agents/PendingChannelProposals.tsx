// Colmenis addition (COL-450, ADR D98): channels agents in the cloud proposed.
// The person who asked reviews each as a form and, on Accept, creates the
// channel with their own key.
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DRAFT_GONE } from "../../features/agents/agent-drafts";
import {
  acceptChannelDraft,
  ChannelCreatedNotApproved,
  channelFormChanges,
  channelFormErrors,
  type ChannelDraft,
  type ChannelDraftForm,
  type ChannelKind,
  type ChannelVisibility,
  type RemoteChannelDrafts,
} from "../../features/agents/channel-drafts";
import { relayOrigin } from "../../features/communities/destination";
import {
  useProfileGeneration,
  useRelayConnection,
} from "../../features/relay/react";
import type { Profile } from "../../features/relay/contracts";
import type { RelayData } from "../../features/relay/service";
import type { RelaySession } from "../../features/relay/session";
import { Button } from "../../shared/design-system/ui/Button";
import { CountBadge } from "../../shared/design-system/ui/CountBadge";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import { Radio, RadioGroup } from "../../shared/design-system/ui/RadioGroup";
import { formatPublicKey } from "../../shared/identity/public-key";

/** How often an open Agents page asks the runtime for new proposals. */
const REFRESH_MS = 60_000;

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const gone = (error: unknown) => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && DRAFT_GONE.has(code);
};
const when = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

type ChannelDraftsState = Readonly<{
  drafts: readonly ChannelDraft[];
  status: "idle" | "ready" | "error";
  error?: string;
}>;

/** The requester's pending channel proposals, read on mount, on an interval
 * and when the window regains focus. */
function useChannelDrafts(source: RemoteChannelDrafts | undefined) {
  const [state, setState] = useState<ChannelDraftsState>({
    drafts: [],
    status: "idle",
  });
  const refresh = useCallback(async () => {
    if (!source || document.visibilityState === "hidden") return;
    try {
      const listed = await source.list({ signal: AbortSignal.timeout(30_000) });
      setState({
        status: "ready",
        drafts: listed.filter((draft) => draft.status === "pending"),
      });
    } catch (error) {
      // What was listed stays visible while the refresh fails.
      setState((previous) => ({
        drafts: previous.drafts,
        status: "error",
        error: message(error),
      }));
    }
  }, [source]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    const again = () => void refresh();
    window.addEventListener("focus", again);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", again);
      document.removeEventListener("visibilitychange", again);
    };
  }, [refresh]);
  const drop = useCallback(
    (id: string) =>
      setState((previous) => ({
        ...previous,
        drafts: previous.drafts.filter((draft) => draft.id !== id),
      })),
    [],
  );
  return { ...state, refresh, drop };
}

/** Whether `community` is the one this app is connected to. */
function sameCommunity(
  community: string | undefined,
  origin: string | undefined,
) {
  if (!community || !origin) return false;
  try {
    return relayOrigin(community) === origin;
  } catch {
    return false;
  }
}

/** Channels agents proposed, waiting for the person who asked. */
export function PendingChannelProposals({
  source,
  relay,
}: {
  source: RemoteChannelDrafts | undefined;
  relay: RelayData;
}) {
  const { drafts, status, error, refresh, drop } = useChannelDrafts(source);
  const [openId, setOpenId] = useState<string>();
  const open = drafts.find((draft) => draft.id === openId);
  if (!source || (!drafts.length && status !== "error")) return null;
  return (
    <section
      aria-label="Pending channel proposals"
      className="mb-4 grid gap-2 rounded-lg border border-default p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-body-sm font-medium">
          Pending channel proposals
          <CountBadge
            count={drafts.length}
            label={`${drafts.length} pending channel proposals`}
          />
        </h2>
        {status === "error" && (
          <Button variant="subtle" onClick={() => void refresh()}>
            Try again
          </Button>
        )}
      </div>
      {status === "error" && (
        <p role="alert" className="m-0 text-body-sm text-danger">
          {error ?? "Could not read channel proposals."}
        </p>
      )}
      <ul className="m-0 grid list-none gap-2 p-0">
        {drafts.map((draft) => (
          <li
            key={draft.id}
            className="flex items-center justify-between gap-3"
          >
            <span className="min-w-0">
              <span className="block truncate text-body-sm">
                Create #{draft.form.name}
              </span>
              <span className="block truncate text-caption text-secondary">
                Proposed by {draft.requestedByName}
                {draft.expiresAt === undefined
                  ? ""
                  : ` · Expires ${when.format(draft.expiresAt)}`}
              </span>
            </span>
            <Button variant="subtle" onClick={() => setOpenId(draft.id)}>
              Review
            </Button>
          </li>
        ))}
      </ul>
      {open && (
        <ChannelDraftReview
          key={open.id}
          source={source}
          relay={relay}
          draft={open}
          onClose={() => setOpenId(undefined)}
          onAnswered={() => {
            drop(open.id);
            setOpenId(undefined);
            void refresh();
          }}
          onGone={() => {
            drop(open.id);
            setOpenId(undefined);
          }}
        />
      )}
    </section>
  );
}

type Pending = "save" | "accept" | "reject";

function ChannelDraftReview({
  source,
  relay,
  draft,
  onClose,
  onAnswered,
  onGone,
}: {
  source: RemoteChannelDrafts;
  relay: RelayData;
  draft: ChannelDraft;
  onClose(): void;
  onAnswered(): void;
  onGone(): void;
}) {
  const connection = useRelayConnection(relay);
  const session =
    connection.status === "ready" ? connection.session : undefined;
  const here = sameCommunity(draft.community, connection.origin);
  // The saved form: what a save or an accept compares against.
  const [saved, setSaved] = useState(draft);
  const [form, setForm] = useState<ChannelDraftForm>(draft.form);
  const [pending, setPending] = useState<Pending>();
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  // Set once the channel exists, so a retry only repeats the approval.
  const created = useRef<string>(undefined);
  const [channelExists, setChannelExists] = useState(false);
  const errors = channelFormErrors(form);
  const invalid = Object.keys(errors).length > 0;
  const changed = Object.keys(channelFormChanges(saved.form, form)).length > 0;
  const busy = !!pending;
  const locked = busy || channelExists;
  const update = (patch: Partial<ChannelDraftForm>) => {
    setNote("");
    setForm((previous) => ({ ...previous, ...patch }));
  };

  const guard = async (kind: Pending, step: () => Promise<void>) => {
    setPending(kind);
    setError("");
    setNote("");
    try {
      await step();
    } catch (reason) {
      if (gone(reason)) {
        onGone();
        return;
      }
      setError(message(reason));
    } finally {
      setPending(undefined);
    }
  };
  const save = () =>
    guard("save", async () => {
      const next = await source.update({
        draftId: draft.id,
        changes: channelFormChanges(saved.form, form),
        signal: AbortSignal.timeout(30_000),
      });
      setSaved(next);
      setNote("Saved.");
    });
  const accept = () =>
    guard("accept", async () => {
      if (!session)
        throw new Error("Connect to the channel's community first.");
      try {
        await acceptChannelDraft({
          draft: saved,
          form,
          source,
          createChannel: (input) => session.channelCreation.create(input),
          signal: AbortSignal.timeout(60_000),
          channelId: created.current,
        });
      } catch (reason) {
        if (reason instanceof ChannelCreatedNotApproved) {
          created.current = reason.channelId;
          setChannelExists(true);
        }
        throw reason;
      }
      onAnswered();
    });
  const reject = () =>
    guard("reject", async () => {
      await source.reject({
        draftId: draft.id,
        signal: AbortSignal.timeout(30_000),
      });
      onAnswered();
    });

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
      title={`Create #${draft.form.name}`}
      description={`${draft.requestedByName} proposed this channel. Nothing is created until you accept.`}
      height="content"
      chromeSpacing="padded"
      preventClose={busy}
      actions={
        <>
          <Button
            variant="subtle"
            loading={pending === "reject"}
            disabled={busy || channelExists}
            onClick={() => void reject()}
          >
            Reject
          </Button>
          <Button
            variant="subtle"
            loading={pending === "save"}
            disabled={busy || channelExists || invalid || !changed}
            onClick={() => void save()}
          >
            Save
          </Button>
          <Button
            variant="primary"
            loading={pending === "accept"}
            disabled={busy || invalid || !here || !session}
            onClick={() => void accept()}
          >
            {channelExists ? "Finish accepting" : "Accept"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Channel name" error={errors.name}>
          <Input
            value={form.name}
            disabled={locked}
            onChange={(event) => update({ name: event.target.value })}
          />
        </Field>
        <Field label="Purpose" optional error={errors.purpose}>
          <Input
            value={form.purpose}
            disabled={locked}
            onChange={(event) => update({ purpose: event.target.value })}
          />
        </Field>
        <Field label="Visibility" nativeLabel={false}>
          <RadioGroup
            aria-label="Visibility"
            value={form.visibility}
            disabled={locked}
            onValueChange={(value) =>
              update({ visibility: value as ChannelVisibility })
            }
          >
            <Radio
              value="open"
              label="Open"
              description="Anyone in the community can join."
            />
            <Radio
              value="private"
              label="Private"
              description="Only the people you add can see it."
            />
          </RadioGroup>
        </Field>
        <Field label="Type" nativeLabel={false}>
          <RadioGroup
            aria-label="Type"
            value={form.channelType}
            disabled={locked}
            onValueChange={(value) =>
              update({ channelType: value as ChannelKind })
            }
          >
            <Radio
              value="stream"
              label="Stream"
              description="A running conversation."
            />
            <Radio
              value="forum"
              label="Forum"
              description="Topics with threads."
            />
          </RadioGroup>
        </Field>
        <Field label="Community" nativeLabel>
          <Input value={draft.community ?? ""} readOnly />
        </Field>
        <People
          label="People"
          keys={form.members}
          session={session}
          disabled={locked}
          onChange={(members) => update({ members })}
        />
        <People
          label="Agents"
          keys={form.agents}
          session={session}
          disabled={locked}
          onChange={(agents) => update({ agents })}
        />
        {errors.people && (
          <p className="m-0 text-body-sm text-danger">{errors.people}</p>
        )}
        {!here && (
          <p className="m-0 text-body-sm text-secondary">
            Switch to this community to accept. You can still save or reject the
            proposal.
          </p>
        )}
        {note && <p className="m-0 text-body-sm text-secondary">{note}</p>}
        {error && (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function People({
  label,
  keys,
  session,
  disabled,
  onChange,
}: {
  label: string;
  keys: readonly string[];
  session: RelaySession | undefined;
  disabled: boolean;
  onChange(keys: readonly string[]): void;
}) {
  return (
    <section aria-label={label} className="grid gap-1">
      <p className="m-0 text-label-sm">{label}</p>
      {keys.length === 0 ? (
        <p className="m-0 text-body-sm text-subtle">None.</p>
      ) : (
        <ul className="m-0 grid list-none gap-1 p-0">
          {keys.map((key) => (
            <Person
              key={key}
              pubkey={key}
              session={session}
              disabled={disabled}
              onRemove={() => onChange(keys.filter((item) => item !== key))}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

const noSubscribe = () => () => {};
const noProfiles: ReadonlyMap<string, Profile> = new Map();
const readNoProfiles = () => noProfiles;

function Person({
  pubkey,
  session,
  disabled,
  onRemove,
}: {
  pubkey: string;
  session: RelaySession | undefined;
  disabled: boolean;
  onRemove(): void;
}) {
  const profiles = useSyncExternalStore(
    session?.profiles.subscribe ?? noSubscribe,
    session?.profiles.snapshot ?? readNoProfiles,
    session?.profiles.snapshot ?? readNoProfiles,
  );
  const generation = useProfileGeneration(session?.profiles);
  useEffect(() => {
    void generation;
    void session?.profiles.ensure([pubkey]).catch(() => {});
  }, [session, pubkey, generation]);
  const profile = profiles.get(pubkey);
  const name =
    profile && !profile.nameIsFallback
      ? profile.name
      : (formatPublicKey(pubkey) ?? pubkey);
  return (
    <li className="flex items-center justify-between gap-2">
      <span className="min-w-0 truncate text-body-sm" title={pubkey}>
        {name}
      </span>
      <Button
        size="sm"
        disabled={disabled}
        aria-label={`Remove ${name}`}
        onClick={onRemove}
      >
        Remove
      </Button>
    </li>
  );
}
