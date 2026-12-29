import { useEffect, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { GitBranchIcon, GlobeIcon } from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import { AdminApiError, type AdminClient } from "./client";
import { dateTime } from "./format";
import {
  knowledgeErrorMessage,
  ownKnowledgeText,
  waitText,
} from "./own-knowledge-text";
import { ErrorLine } from "./parts";
import { SourceForm } from "./SourceForm";
import type { Knowledge, KnowledgeSource, SourceRun } from "./schema";
import { useSubmit } from "./use-submit";

const SCHEDULE_TEXT = {
  manual: ownKnowledgeText.scheduleManual,
  daily: ownKnowledgeText.scheduleDaily,
  weekly: ownKnowledgeText.scheduleWeekly,
} as const;
const RUN_TEXT = {
  queued: ownKnowledgeText.runQueued,
  running: ownKnowledgeText.runRunning,
  succeeded: ownKnowledgeText.runSucceeded,
  failed: ownKnowledgeText.runFailed,
  quota_exceeded: ownKnowledgeText.runQuota,
  too_large: ownKnowledgeText.runTooLarge,
  cancelled: ownKnowledgeText.runCancelled,
  paused_budget: ownKnowledgeText.runPaused,
  unknown: ownKnowledgeText.runUnknown,
} as const;
const REASON_TEXT: Record<string, keyof typeof ownKnowledgeText> = {
  address_not_public: "reasonAddressNotPublic",
  nothing_fetched: "reasonNothingFetched",
  robots_unavailable: "reasonRobotsUnavailable",
  files_per_base: "reasonFilesPerBase",
  community_storage: "reasonCommunityStorage",
  time_limit: "reasonTimeLimit",
  temporarily_unavailable: "reasonTemporarilyUnavailable",
  source_removed: "reasonSourceRemoved",
  invalid_config: "reasonInvalidConfig",
  budget_exceeded: "reasonBudgetExceeded",
  repository_not_found: "reasonRepositoryNotFound",
  repository_unavailable: "reasonRepositoryUnavailable",
  rate_limited: "reasonRateLimited",
  branch_not_found: "reasonBranchNotFound",
  files_per_source: "reasonFilesPerSource",
  repository_size: "reasonRepositorySize",
  listing_too_large: "reasonRepositorySize",
};

/** What a source's last run did, with the reason when it did not succeed. */
function runText(run: SourceRun): string {
  const intl = activeIntl();
  const state = intl.formatMessage(RUN_TEXT[run.state]);
  if (
    run.state === "queued" ||
    run.state === "running" ||
    run.state === "paused_budget"
  )
    return state;
  const detail = run.reason
    ? intl.formatMessage(
        ownKnowledgeText[REASON_TEXT[run.reason] ?? "reasonOther"],
      )
    : intl.formatMessage(ownKnowledgeText.runCounts, {
        pages: run.pagesFetched,
        changed: run.filesChanged,
        removed: run.filesRemoved,
      });
  return intl.formatMessage(ownKnowledgeText.runLine, { state, detail });
}

const targetOf = (source: KnowledgeSource) =>
  source.kind === "git" && source.branch
    ? `${source.target}@${source.branch}`
    : source.target;

/** Re-renders each second while `active`, for a countdown. */
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** The Git and web sources of an own base: add, last run and next sync,
 * "Sync now" with the wait after a `sync_too_soon`, and remove. */
export function KnowledgeSources({
  client,
  orgId,
  knowledge,
  sources,
  archived,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  sources: readonly KnowledgeSource[];
  archived: boolean;
  onChanged(): void;
}) {
  const intl = activeIntl();
  const fetched = sources.filter((source) => source.kind !== "upload");
  const [adding, setAdding] = useState<"web" | "git">();
  const [removing, setRemoving] = useState<KnowledgeSource>();
  /** When each source may be synced by hand again, in epoch milliseconds. */
  const [waits, setWaits] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<string>();
  const [failure, setFailure] = useState<unknown>();
  const [syncing, setSyncing] = useState<string>();
  const now = useNow(Object.keys(waits).length > 0);
  const remaining = (source: KnowledgeSource) =>
    Math.max(0, Math.ceil(((waits[source.sourceId] ?? 0) - now) / 1000));
  useEffect(() => {
    if (Object.values(waits).some((until) => until > now)) return;
    if (Object.keys(waits).length > 0) setWaits({});
  }, [waits, now]);

  const sync = async (source: KnowledgeSource) => {
    setSyncing(source.sourceId);
    setNotice(undefined);
    setFailure(undefined);
    try {
      const { queued } = await client.syncKnowledgeSource(
        orgId,
        knowledge.knowledgeId,
        source.sourceId,
        new AbortController().signal,
      );
      setNotice(
        intl.formatMessage(
          queued ? ownKnowledgeText.syncQueued : ownKnowledgeText.syncRunning,
          { target: targetOf(source) },
        ),
      );
      onChanged();
    } catch (error) {
      const wait =
        error instanceof AdminApiError && error.code === "sync_too_soon"
          ? error.retryAfterSeconds
          : undefined;
      if (wait)
        setWaits((all) => ({
          ...all,
          [source.sourceId]: Date.now() + wait * 1000,
        }));
      setFailure(error);
    } finally {
      setSyncing(undefined);
    }
  };

  return (
    <section
      aria-label={intl.formatMessage(ownKnowledgeText.sourcesTitle)}
      className="grid gap-3"
    >
      <InlineHeader
        title={intl.formatMessage(ownKnowledgeText.sourcesTitle)}
        level={3}
        actions={
          <>
            <Button disabled={archived} onClick={() => setAdding("web")}>
              <GlobeIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.addWeb)}
            </Button>
            <Button disabled={archived} onClick={() => setAdding("git")}>
              <GitBranchIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.addGit)}
            </Button>
          </>
        }
      />
      {notice && (
        <p role="status" className="m-0 text-body-sm">
          {notice}
        </p>
      )}
      {failure !== undefined && (
        <ErrorLine error={failure} message={knowledgeErrorMessage(failure)} />
      )}
      {fetched.length === 0 ? (
        <EmptyState
          icon={<GlobeIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(ownKnowledgeText.sourcesEmptyTitle)}
          description={intl.formatMessage(
            ownKnowledgeText.sourcesEmptyDescription,
          )}
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {fetched.map((source) => {
            const wait = remaining(source);
            const target = targetOf(source);
            return (
              <li key={source.sourceId}>
                <ManagementRow
                  icon={
                    source.kind === "git" ? (
                      <GitBranchIcon size={20} />
                    ) : (
                      <GlobeIcon size={20} />
                    )
                  }
                  title={target}
                  detail={[
                    intl.formatMessage(
                      source.kind === "git"
                        ? ownKnowledgeText.kindGit
                        : ownKnowledgeText.kindWeb,
                    ),
                    source.schedule && source.schedule !== "unknown"
                      ? intl.formatMessage(ownKnowledgeText.sourceSchedule, {
                          schedule: intl.formatMessage(
                            SCHEDULE_TEXT[source.schedule],
                          ),
                        })
                      : undefined,
                    source.lastSyncAt
                      ? intl.formatMessage(ownKnowledgeText.sourceLast, {
                          when: dateTime(source.lastSyncAt),
                        })
                      : intl.formatMessage(ownKnowledgeText.sourceNever),
                    source.nextSyncAt
                      ? intl.formatMessage(ownKnowledgeText.sourceNext, {
                          when: dateTime(source.nextSyncAt),
                        })
                      : undefined,
                    source.lastRun ? runText(source.lastRun) : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  actions={
                    <>
                      <Button
                        size="sm"
                        loading={syncing === source.sourceId}
                        disabled={archived || wait > 0}
                        aria-label={intl.formatMessage(
                          wait > 0
                            ? ownKnowledgeText.syncWaitFor
                            : ownKnowledgeText.syncNowFor,
                          { target, time: waitText(wait) },
                        )}
                        onClick={() => void sync(source)}
                      >
                        {wait > 0
                          ? intl.formatMessage(ownKnowledgeText.syncWait, {
                              time: waitText(wait),
                            })
                          : intl.formatMessage(ownKnowledgeText.syncNow)}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        aria-label={intl.formatMessage(
                          ownKnowledgeText.removeSourceFor,
                          { target },
                        )}
                        onClick={() => setRemoving(source)}
                      >
                        {intl.formatMessage(ownKnowledgeText.removeSource)}
                      </Button>
                    </>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
      {adding && (
        <SourceForm
          key={adding}
          client={client}
          orgId={orgId}
          knowledge={knowledge}
          kind={adding}
          onClose={() => setAdding(undefined)}
          onAdded={() => {
            setAdding(undefined);
            onChanged();
          }}
        />
      )}
      {removing && (
        <RemoveSource
          client={client}
          orgId={orgId}
          knowledge={knowledge}
          source={removing}
          onClose={() => setRemoving(undefined)}
          onRemoved={() => {
            setRemoving(undefined);
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function RemoveSource({
  client,
  orgId,
  knowledge,
  source,
  onClose,
  onRemoved,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  source: KnowledgeSource;
  onClose(): void;
  onRemoved(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(ownKnowledgeText.removeSourceTitle, {
        target: targetOf(source),
      })}
      description={intl.formatMessage(ownKnowledgeText.removeSourceDescription)}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(ownKnowledgeText.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                await client.removeKnowledgeSource(
                  orgId,
                  knowledge.knowledgeId,
                  source.sourceId,
                  signal,
                );
              }).then((done) => done && onRemoved())
            }
          >
            {intl.formatMessage(ownKnowledgeText.removeSourceConfirm)}
          </Button>
        </>
      }
    >
      {error !== undefined && (
        <ErrorLine error={error} message={knowledgeErrorMessage(error)} />
      )}
    </AlertDialog>
  );
}
