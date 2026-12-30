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
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { formatDate } from "../../i18n/format";
import { activeIntl } from "../../i18n/intl";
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
const formatWhen = (date: Date | number) =>
  formatDate(date, { dateStyle: "medium", timeStyle: "short" });

const messages = plain(
  defineMessages({
    pendingLabel: {
      id: "channelProposals.pending.label",
      defaultMessage: "Pending channel proposals",
    },
    pendingCount: {
      id: "channelProposals.pending.count",
      defaultMessage: "{count} pending channel proposals",
    },
    retry: { id: "channelProposals.retry", defaultMessage: "Try again" },
    readFailed: {
      id: "channelProposals.readFailed",
      defaultMessage: "Could not read channel proposals.",
    },
    createChannel: {
      id: "channelProposals.create",
      defaultMessage: "Create #{name}",
    },
    proposedBy: {
      id: "channelProposals.proposedBy",
      defaultMessage: "Proposed by {name}",
    },
    expires: {
      id: "channelProposals.expires",
      defaultMessage: "Expires {date}",
    },
    review: { id: "channelProposals.review", defaultMessage: "Review" },
    saved: { id: "channelProposals.saved", defaultMessage: "Saved." },
    connectFirst: {
      id: "channelProposals.connectFirst",
      defaultMessage: "Connect to the channel's community first.",
    },
    proposedThis: {
      id: "channelProposals.review.description",
      defaultMessage:
        "{name} proposed this channel. Nothing is created until you accept.",
    },
    reject: { id: "channelProposals.reject", defaultMessage: "Reject" },
    save: { id: "channelProposals.save", defaultMessage: "Save" },
    finishAccepting: {
      id: "channelProposals.finishAccepting",
      defaultMessage: "Finish accepting",
    },
    accept: { id: "channelProposals.accept", defaultMessage: "Accept" },
    channelName: {
      id: "channelProposals.field.name",
      defaultMessage: "Channel name",
    },
    purpose: {
      id: "channelProposals.field.purpose",
      defaultMessage: "Purpose",
    },
    visibility: {
      id: "channelProposals.field.visibility",
      defaultMessage: "Visibility",
    },
    open: { id: "channelProposals.visibility.open", defaultMessage: "Open" },
    openHint: {
      id: "channelProposals.visibility.openHint",
      defaultMessage: "Anyone in the community can join.",
    },
    private: {
      id: "channelProposals.visibility.private",
      defaultMessage: "Private",
    },
    privateHint: {
      id: "channelProposals.visibility.privateHint",
      defaultMessage: "Only the people you add can see it.",
    },
    type: { id: "channelProposals.field.type", defaultMessage: "Type" },
    stream: { id: "channelProposals.type.stream", defaultMessage: "Stream" },
    streamHint: {
      id: "channelProposals.type.streamHint",
      defaultMessage: "A running conversation.",
    },
    forum: { id: "channelProposals.type.forum", defaultMessage: "Forum" },
    forumHint: {
      id: "channelProposals.type.forumHint",
      defaultMessage: "Topics with threads.",
    },
    community: {
      id: "channelProposals.field.community",
      defaultMessage: "Community",
    },
    people: { id: "channelProposals.people", defaultMessage: "People" },
    agents: { id: "channelProposals.agents", defaultMessage: "Agents" },
    switchCommunity: {
      id: "channelProposals.switchCommunity",
      defaultMessage:
        "Switch to this community to accept. You can still save or reject the proposal.",
    },
    none: { id: "channelProposals.none", defaultMessage: "None." },
    removeNamed: {
      id: "channelProposals.removeNamed",
      defaultMessage: "Remove {name}",
    },
    remove: { id: "channelProposals.remove", defaultMessage: "Remove" },
  }),
);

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
  const intl = activeIntl();
  const { drafts, status, error, refresh, drop } = useChannelDrafts(source);
  const [openId, setOpenId] = useState<string>();
  const open = drafts.find((draft) => draft.id === openId);
  if (!source || (!drafts.length && status !== "error")) return null;
  return (
    <section
      aria-label={intl.formatMessage(messages.pendingLabel)}
      className="mb-4 grid gap-2 rounded-lg border border-default p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 flex items-center gap-2 text-body-sm font-medium">
          {intl.formatMessage(messages.pendingLabel)}
          <CountBadge
            count={drafts.length}
            label={intl.formatMessage(messages.pendingCount, {
              count: drafts.length,
            })}
          />
        </h2>
        {status === "error" && (
          <Button variant="subtle" onClick={() => void refresh()}>
            {intl.formatMessage(messages.retry)}
          </Button>
        )}
      </div>
      {status === "error" && (
        <p role="alert" className="m-0 text-body-sm text-danger">
          {error ?? intl.formatMessage(messages.readFailed)}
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
                {intl.formatMessage(messages.createChannel, {
                  name: draft.form.name,
                })}
              </span>
              <span className="block truncate text-caption text-secondary">
                {intl.formatMessage(messages.proposedBy, {
                  name: draft.requestedByName,
                })}
                {draft.expiresAt === undefined
                  ? ""
                  : ` · ${intl.formatMessage(messages.expires, {
                      date: formatWhen(draft.expiresAt),
                    })}`}
              </span>
            </span>
            <Button variant="subtle" onClick={() => setOpenId(draft.id)}>
              {intl.formatMessage(messages.review)}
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
  const intl = activeIntl();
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
      setNote(intl.formatMessage(messages.saved));
    });
  const accept = () =>
    guard("accept", async () => {
      if (!session) throw new Error(intl.formatMessage(messages.connectFirst));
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
      title={intl.formatMessage(messages.createChannel, {
        name: draft.form.name,
      })}
      description={intl.formatMessage(messages.proposedThis, {
        name: draft.requestedByName,
      })}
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
            {intl.formatMessage(messages.reject)}
          </Button>
          <Button
            variant="subtle"
            loading={pending === "save"}
            disabled={busy || channelExists || invalid || !changed}
            onClick={() => void save()}
          >
            {intl.formatMessage(messages.save)}
          </Button>
          <Button
            variant="primary"
            loading={pending === "accept"}
            disabled={busy || invalid || !here || !session}
            onClick={() => void accept()}
          >
            {channelExists
              ? intl.formatMessage(messages.finishAccepting)
              : intl.formatMessage(messages.accept)}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field
          label={intl.formatMessage(messages.channelName)}
          error={errors.name}
        >
          <Input
            value={form.name}
            disabled={locked}
            onChange={(event) => update({ name: event.target.value })}
          />
        </Field>
        <Field
          label={intl.formatMessage(messages.purpose)}
          optional
          error={errors.purpose}
        >
          <Input
            value={form.purpose}
            disabled={locked}
            onChange={(event) => update({ purpose: event.target.value })}
          />
        </Field>
        <Field
          label={intl.formatMessage(messages.visibility)}
          nativeLabel={false}
        >
          <RadioGroup
            aria-label={intl.formatMessage(messages.visibility)}
            value={form.visibility}
            disabled={locked}
            onValueChange={(value) =>
              update({ visibility: value as ChannelVisibility })
            }
          >
            <Radio
              value="open"
              label={intl.formatMessage(messages.open)}
              description={intl.formatMessage(messages.openHint)}
            />
            <Radio
              value="private"
              label={intl.formatMessage(messages.private)}
              description={intl.formatMessage(messages.privateHint)}
            />
          </RadioGroup>
        </Field>
        <Field label={intl.formatMessage(messages.type)} nativeLabel={false}>
          <RadioGroup
            aria-label={intl.formatMessage(messages.type)}
            value={form.channelType}
            disabled={locked}
            onValueChange={(value) =>
              update({ channelType: value as ChannelKind })
            }
          >
            <Radio
              value="stream"
              label={intl.formatMessage(messages.stream)}
              description={intl.formatMessage(messages.streamHint)}
            />
            <Radio
              value="forum"
              label={intl.formatMessage(messages.forum)}
              description={intl.formatMessage(messages.forumHint)}
            />
          </RadioGroup>
        </Field>
        <Field label={intl.formatMessage(messages.community)} nativeLabel>
          <Input value={draft.community ?? ""} readOnly />
        </Field>
        <People
          label={intl.formatMessage(messages.people)}
          keys={form.members}
          session={session}
          disabled={locked}
          onChange={(members) => update({ members })}
        />
        <People
          label={intl.formatMessage(messages.agents)}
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
            {intl.formatMessage(messages.switchCommunity)}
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
  const intl = activeIntl();
  return (
    <section aria-label={label} className="grid gap-1">
      <p className="m-0 text-label-sm">{label}</p>
      {keys.length === 0 ? (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(messages.none)}
        </p>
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
  const intl = activeIntl();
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
        aria-label={intl.formatMessage(messages.removeNamed, { name })}
        onClick={onRemove}
      >
        {intl.formatMessage(messages.remove)}
      </Button>
    </li>
  );
}
