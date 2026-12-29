import { richMessage } from "../features/settings/rich-text";
import { useActiveLocale } from "../i18n/locale";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Button } from "../shared/design-system/ui/Button";
import { Dialog } from "../shared/design-system/ui/Dialog";
import { InlineHeader } from "../shared/design-system/ui/Header";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Switch } from "../shared/design-system/ui/Switch";
import { gitScope } from "../plugins/git-scope";
import { installOnly, offeredManaged } from "../plugins/managed";
import type { PluginManager } from "../plugins/manager";
import type {
  Catalog,
  ImportPreview,
  ManagedEntry,
  ManagedPlugins as ManagedPolicy,
  ManagedState,
  PluginInfo,
} from "../plugins/types";
import { PluginAccessReview } from "./PluginAccessReview";
import type { UrlPluginSource } from "../features/navigation/targets";
import { importLocation, importRollbackWarning } from "./PluginImport";
import importStyles from "./PluginImport.module.css";
import styles from "./Settings.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    pluginsManagedAlreadyInstalledReason: {
      id: "plugins.managed.alreadyInstalledReason",
      defaultMessage:
        "This plugin is already installed. Use its own update controls.",
    },
    pluginsManagedListUnavailable: {
      id: "plugins.managed.listUnavailable",
      defaultMessage:
        "The plugin list is unavailable. Try again once it has loaded.",
    },
    pluginsManagedRecommended: {
      id: "plugins.managed.recommended",
      defaultMessage: "Recommended plugins",
    },
    pluginsManagedLoading: {
      id: "plugins.managed.loading",
      defaultMessage: "Loading the recommended plugin list…",
    },
    pluginsManagedUnavailableTitle: {
      id: "plugins.managed.unavailableTitle",
      defaultMessage: "Recommended plugins unavailable",
    },
    pluginsManagedRetry: {
      id: "plugins.managed.retry",
      defaultMessage: "Retry",
    },
    pluginsManagedLoadFailed: {
      id: "plugins.managed.loadFailed",
      defaultMessage:
        "Colmenis couldn’t load the recommended plugin list from {url}. {reason}",
    },
    pluginsManagedInvalidFile: {
      id: "plugins.managed.invalidFile",
      defaultMessage:
        "Colmenis couldn’t use the managed plugin file {path}. {reason}",
    },
    pluginsManagedRecommendedBy: {
      id: "plugins.managed.recommendedBy",
      defaultMessage: "Recommended by {source}",
    },
    pluginsManagedOtherSource: {
      id: "plugins.managed.otherSource",
      defaultMessage:
        "Installed from a different source. Remove it to review the recommended version. {location}",
    },
    pluginsManagedUpdateRecommended: {
      id: "plugins.managed.updateRecommended",
      defaultMessage: "Update recommended. {location}",
    },
    pluginsManagedLocationOnly: {
      id: "plugins.managed.locationOnly",
      defaultMessage: "{location}",
    },
    pluginsManagedReviewInstallNamed: {
      id: "plugins.managed.reviewInstallNamed",
      defaultMessage: "Review and install {id}",
    },
    pluginsManagedReviewUpdateNamed: {
      id: "plugins.managed.reviewUpdateNamed",
      defaultMessage: "Review update {id}",
    },
    pluginsManagedReviewInstall: {
      id: "plugins.managed.reviewInstall",
      defaultMessage: "Review and install",
    },
    pluginsManagedReviewUpdate: {
      id: "plugins.managed.reviewUpdate",
      defaultMessage: "Review update",
    },
    pluginsManagedIgnored: {
      id: "plugins.managed.ignored",
      defaultMessage: "Some entries in the managed plugin file were ignored:",
    },
    pluginsManagedManagedUpdates: {
      id: "plugins.managed.managedUpdates",
      defaultMessage: "Managed updates",
    },
    pluginsManagedDifferentVersion: {
      id: "plugins.managed.differentVersion",
      defaultMessage: "{source} recommends a different version of this plugin.",
    },
    pluginsManagedFollowRecommendation: {
      id: "plugins.managed.followRecommendation",
      defaultMessage: "Updates follow the recommendation from {source}.",
    },
    pluginsManagedNoPluginAtUrl: {
      id: "plugins.managed.noPluginAtUrl",
      defaultMessage: "No plugin found at this URL.",
    },
    pluginsManagedUrlWrongId: {
      id: "plugins.managed.urlWrongId",
      defaultMessage: "The plugin at this URL is {found}, not {wanted}.",
    },
    pluginsManagedNoSource: {
      id: "plugins.managed.noSource",
      defaultMessage: "No plugin source found.",
    },
    pluginsManagedCommitMismatch: {
      id: "plugins.managed.commitMismatch",
      defaultMessage:
        "The repository returned commit {commit}, not the recommended commit {wanted}.",
    },
    pluginsManagedUnknown: {
      id: "plugins.managed.unknown",
      defaultMessage: "unknown",
    },
    pluginsManagedPathWrongId: {
      id: "plugins.managed.pathWrongId",
      defaultMessage: "The plugin at {path} is {found}, not {wanted}.",
    },
    pluginsManagedFolderNoPlugin: {
      id: "plugins.managed.folderNoPlugin",
      defaultMessage: "This folder has no plugin at {path}.",
    },
    pluginsManagedCommitNoPlugin: {
      id: "plugins.managed.commitNoPlugin",
      defaultMessage: "This commit has no plugin at {path}.",
    },
    pluginsManagedNotConfirmed: {
      id: "plugins.managed.notConfirmed",
      defaultMessage:
        "Plugin installation wasn’t confirmed. Check the preview and try again.",
    },
    pluginsManagedPluginWord: {
      id: "plugins.managed.pluginWord",
      defaultMessage: "plugin",
    },
    pluginsManagedAlreadyInstalled: {
      id: "plugins.managed.alreadyInstalled",
      defaultMessage: "Already installed",
    },
    pluginsManagedClose: {
      id: "plugins.managed.close",
      defaultMessage: "Close",
    },
    pluginsManagedOpen: {
      id: "plugins.managed.open",
      defaultMessage: "Open plugin",
    },
    pluginsManagedUpdateTitle: {
      id: "plugins.managed.updateTitle",
      defaultMessage: "Update {name}",
    },
    pluginsManagedReviewAccess: {
      id: "plugins.managed.reviewAccess",
      defaultMessage: "Review <b>{name} Plugin</b> access",
    },
    pluginsManagedReviewNamed: {
      id: "plugins.managed.reviewNamed",
      defaultMessage: "Review {name}",
    },
    pluginsManagedTrustNote: {
      id: "plugins.managed.trustNote",
      defaultMessage:
        "{requested, select, yes {Requested by {name}} other {Recommended by {source}}}. Only install code you trust.",
    },
    pluginsManagedEnablePlugin: {
      id: "plugins.managed.enablePlugin",
      defaultMessage: "Enable plugin",
    },
    pluginsManagedStaysDisabled: {
      id: "plugins.managed.staysDisabled",
      defaultMessage: "This plugin will stay disabled.",
    },
    pluginsManagedTryAgain: {
      id: "plugins.managed.tryAgain",
      defaultMessage: "Try again",
    },
    pluginsManagedCancel: {
      id: "plugins.managed.cancel",
      defaultMessage: "Cancel",
    },
    pluginsManagedUpdate: {
      id: "plugins.managed.update",
      defaultMessage: "Update",
    },
    pluginsManagedInstall: {
      id: "plugins.managed.install",
      defaultMessage: "Install plugin",
    },
    pluginsManagedDownloading: {
      id: "plugins.managed.downloading",
      defaultMessage: "Downloading the plugin…",
    },
    pluginsManagedReadingFolder: {
      id: "plugins.managed.readingFolder",
      defaultMessage: "Reading the plugin folder…",
    },
    pluginsManagedReadingGit: {
      id: "plugins.managed.readingGit",
      defaultMessage:
        "Reading the plugin at the pinned commit… Git imports may take up to a minute.",
    },
    pluginsManagedSourceLabel: {
      id: "plugins.managed.sourceLabel",
      defaultMessage: "Managed plugin source",
    },
    pluginsManagedRequesterReason: {
      id: "plugins.managed.requesterReason",
      defaultMessage: "{name}: {reason}",
    },
    pluginsManagedSwitchSource: {
      id: "plugins.managed.switchSource",
      defaultMessage:
        "This update switches this plugin from Git to a packaged download. The URL below replaces its saved Git source.",
    },
    pluginsManagedSha: {
      id: "plugins.managed.sha",
      defaultMessage: "SHA-256: {hash}",
    },
    pluginsManagedFolderLive: {
      id: "plugins.managed.folderLive",
      defaultMessage: "Edits to the plugin in this folder update live.",
    },
    pluginsManagedCommit: {
      id: "plugins.managed.commit",
      defaultMessage: "Commit: {commit}",
    },
    pluginsManagedBundled: {
      id: "plugins.managed.bundled",
      defaultMessage:
        "This plugin is included with Colmenis. Update Colmenis to get its latest version.",
    },
    pluginsManagedSameRevision: {
      id: "plugins.managed.sameRevision",
      defaultMessage:
        "This plugin’s code already matches this revision. Updating records {source}’s recommended source and keeps the plugin as it is.",
    },
    pluginsManagedConflict: {
      id: "plugins.managed.conflict",
      defaultMessage:
        "{name} is already installed from {known, select, yes {{root}} other {an unknown source}}; remove it first to install it from {url}.",
    },
    pluginsManagedRequestedConflict: {
      id: "plugins.managed.requestedConflict",
      defaultMessage: "Requested by {requester}. {conflict}",
    },
    pluginsManagedPluginUpdates: {
      id: "plugins.managed.pluginUpdates",
      defaultMessage: "Plugin updates",
    },
    pluginsManagedSourceUrl: {
      id: "plugins.managed.sourceUrl",
      defaultMessage: "Source URL",
    },
    pluginsManagedPinned: {
      id: "plugins.managed.pinned",
      defaultMessage:
        "This plugin was installed from a single pinned file. To update it, install the newer version from the plugin marketplace or a new install link.",
    },
  }),
);

type Authorize = (
  repository: string,
) => Promise<{ repository: string; token: string } | null>;

/** An agent's request for a local folder, which the review reads again. */
type FolderEntry = Readonly<{
  id: string;
  folder: string;
  path: string;
  state: ManagedState;
}>;
type ReviewEntry = ManagedEntry | FolderEntry;

const location = (entry: ReviewEntry) =>
  "url" in entry
    ? entry.url
    : "folder" in entry
      ? importLocation({ source: entry.folder, commit: null }, entry.path)
      : [
          entry.repository,
          entry.reference,
          ...(entry.path === "." ? [] : [entry.path]),
        ].join(" · ");

export function ManagedPlugins({
  plugins,
  managed,
  catalog,
  busy,
  authorizeGit,
  holdReview,
}: {
  plugins: PluginManager;
  managed: ManagedPolicy | undefined;
  catalog: Catalog;
  busy: boolean;
  authorizeGit?: Authorize | undefined;
  holdReview?: (() => () => void) | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const [reviewingId, setReviewingId] = useState<string>();
  const trigger = useRef<HTMLElement | null>(null);
  // Opening Settings after a failed first fetch retries once, so restored
  // connectivity shows up without waiting for the next scheduled attempt.
  const retried = useRef(false);
  const unavailable = !!plugins.imports && managed?.status === "unavailable";
  useEffect(() => {
    if (!unavailable || busy || retried.current) return;
    retried.current = true;
    void plugins.refreshManaged();
  }, [unavailable, busy, plugins]);
  if (!plugins.imports || !managed) return null;
  const source = managed.status === "ready" ? managed.source : "";
  const reviewingEntry =
    managed.status === "ready"
      ? managed.plugins.find((item) => item.id === reviewingId)
      : undefined;
  const installOnlyReview =
    reviewingEntry && installOnly(source, reviewingEntry);
  const installedReason = (current: Catalog) =>
    current.plugins.some((plugin) => plugin.manifest.id === reviewingId)
      ? intl.formatMessage(messages.pluginsManagedAlreadyInstalledReason)
      : undefined;
  // Rendered outside the group: installing the last pending row empties the group.
  const review = reviewingId ? (
    <ManagedPluginReview
      plugins={plugins}
      catalog={catalog}
      busy={busy}
      source={source}
      entry={reviewingEntry}
      refusal={installOnlyReview ? installedReason(catalog) : undefined}
      recheck={
        installOnlyReview
          ? () => {
              const { configuration } = plugins.snapshot();
              return configuration.status === "ready"
                ? installedReason(configuration.catalog)
                : intl.formatMessage(messages.pluginsManagedListUnavailable);
            }
          : undefined
      }
      authorizeGit={authorizeGit}
      holdReview={holdReview}
      returnFocus={() => trigger.current}
      onClose={() => setReviewingId(undefined)}
    />
  ) : null;
  const rows =
    managed.status === "ready"
      ? managed.plugins.filter((entry) => offeredManaged(entry, managed.source))
      : [];
  const section =
    managed.status === "loading" ? (
      <section
        aria-labelledby="managed-plugins-title"
        className={styles.pluginCoreSection}
      >
        <InlineHeader
          id="managed-plugins-title"
          title={intl.formatMessage(messages.pluginsManagedRecommended)}
        />
        <p role="status" className="m-0 text-body-sm text-muted break-words">
          {intl.formatMessage(messages.pluginsManagedLoading)}
        </p>
      </section>
    ) : managed.status === "unavailable" ? (
      <section
        aria-labelledby="managed-plugins-title"
        className={styles.pluginCoreSection}
      >
        <InlineHeader
          id="managed-plugins-title"
          title={intl.formatMessage(messages.pluginsManagedUnavailableTitle)}
          actions={
            <Button
              size="sm"
              variant="subtle"
              disabled={busy}
              onClick={() => void plugins.refreshManaged()}
            >
              {intl.formatMessage(messages.pluginsManagedRetry)}
            </Button>
          }
        />
        <p role="status" className="m-0 text-body-sm text-muted break-words">
          {intl.formatMessage(messages.pluginsManagedLoadFailed, {
            url: managed.url,
            reason: managed.reason,
          })}
        </p>
      </section>
    ) : managed.status === "invalid" ? (
      <section
        aria-labelledby="managed-plugins-title"
        className={styles.pluginCoreSection}
      >
        <InlineHeader
          id="managed-plugins-title"
          title={intl.formatMessage(messages.pluginsManagedUnavailableTitle)}
        />
        <p role="status" className="m-0 text-body-sm text-muted break-words">
          {intl.formatMessage(messages.pluginsManagedInvalidFile, {
            path: managed.path,
            reason: managed.reason,
          })}
        </p>
      </section>
    ) : rows.length || managed.problems.length ? (
      <section
        aria-labelledby="managed-plugins-title"
        className={styles.pluginCoreSection}
      >
        <InlineHeader
          id="managed-plugins-title"
          title={
            rows.length
              ? intl.formatMessage(messages.pluginsManagedRecommendedBy, {
                  source: managed.source,
                })
              : intl.formatMessage(messages.pluginsManagedRecommended)
          }
        />
        {rows.length > 0 && (
          <SettingsGroup>
            {rows.map((entry) => (
              <PreferenceRow
                key={entry.id}
                title={entry.id}
                subtitle={
                  entry.state === "other"
                    ? intl.formatMessage(messages.pluginsManagedOtherSource, {
                        location: location(entry),
                      })
                    : entry.state === "outdated"
                      ? intl.formatMessage(
                          messages.pluginsManagedUpdateRecommended,
                          { location: location(entry) },
                        )
                      : location(entry)
                }
                trailing={
                  entry.state === "other" ? undefined : (
                    <Button
                      size="sm"
                      variant={
                        entry.state === "missing" ? "prominent" : "subtle"
                      }
                      disabled={busy}
                      aria-label={
                        entry.state === "missing"
                          ? intl.formatMessage(
                              messages.pluginsManagedReviewInstallNamed,
                              { id: entry.id },
                            )
                          : intl.formatMessage(
                              messages.pluginsManagedReviewUpdateNamed,
                              { id: entry.id },
                            )
                      }
                      onClick={(event) => {
                        trigger.current = event.currentTarget;
                        setReviewingId(entry.id);
                      }}
                    >
                      {entry.state === "missing"
                        ? intl.formatMessage(
                            messages.pluginsManagedReviewInstall,
                          )
                        : intl.formatMessage(
                            messages.pluginsManagedReviewUpdate,
                          )}
                    </Button>
                  )
                }
              />
            ))}
          </SettingsGroup>
        )}
        {managed.problems.length > 0 && (
          <div role="status" className="mt-3 text-body-sm text-muted">
            <p className="m-0">
              {intl.formatMessage(messages.pluginsManagedIgnored)}
            </p>
            <ul className="mb-0 mt-1 list-disc space-y-1 break-words pl-4">
              {managed.problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    ) : null;
  // The review stays at one position so a changing group never remounts it mid-install.
  return (
    <>
      {section}
      {review}
    </>
  );
}

/** Details-page replacement for the generic update check, which would follow the reference tip. */
export function ManagedPluginUpdate({
  plugins,
  catalog,
  busy,
  source,
  entry,
  authorizeGit,
  holdReview,
  returnFocus,
}: {
  plugins: PluginManager;
  catalog: Catalog;
  busy: boolean;
  source: string;
  entry: ManagedEntry;
  authorizeGit?: Authorize | undefined;
  holdReview?: (() => () => void) | undefined;
  returnFocus?: () => HTMLElement | null;
}) {
  const intl = activeIntl();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section
      aria-label={intl.formatMessage(messages.pluginsManagedManagedUpdates)}
      className="flex flex-col gap-2"
    >
      <p className="m-0 text-body-sm text-muted">
        {entry.state === "outdated"
          ? intl.formatMessage(messages.pluginsManagedDifferentVersion, {
              source,
            })
          : intl.formatMessage(messages.pluginsManagedFollowRecommendation, {
              source,
            })}
      </p>
      {entry.state === "outdated" && (
        <div>
          <Button
            ref={trigger}
            size="sm"
            variant="prominent"
            disabled={busy}
            onClick={() => setOpen(true)}
          >
            {intl.formatMessage(messages.pluginsManagedReviewUpdate)}
          </Button>
        </div>
      )}
      {open && (
        <ManagedPluginReview
          plugins={plugins}
          catalog={catalog}
          busy={busy}
          source={source}
          entry={entry}
          authorizeGit={authorizeGit}
          holdReview={holdReview}
          returnFocus={() => returnFocus?.() ?? trigger.current}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

type Review =
  | { status: "loading" }
  | { status: "error"; reason: string }
  | { status: "ready"; preview: ImportPreview; path: string; key: string };

const entryKey = (entry: ReviewEntry) =>
  ("url" in entry
    ? [entry.url, entry.sha256]
    : "folder" in entry
      ? [entry.folder, entry.path]
      : [entry.repository, entry.reference, entry.commit, entry.path]
  ).join("\n");

export function ManagedPluginReview({
  plugins,
  catalog,
  busy: managing,
  source,
  entry,
  authorizeGit,
  holdReview,
  requestedBy,
  refusal,
  recheck,
  confirm,
  returnFocus,
  onInstalled,
  onOpen,
  onClose,
}: {
  plugins: PluginManager;
  catalog: Catalog;
  busy: boolean;
  source: string;
  /** The live recommendation; undefined once the policy no longer lists it. */
  entry: ReviewEntry | undefined;
  authorizeGit?: Authorize | undefined;
  holdReview?: (() => () => void) | undefined;
  /** An agent's request, reviewed in place of a recommendation. */
  requestedBy?: Readonly<{ name: string; reason: string }> | undefined;
  /** Refuses the install as the review opens, before downloading anything. */
  refusal?: string | undefined;
  /** Run as the owner confirms; a returned reason refuses the install. */
  recheck?: (() => string | undefined) | undefined;
  /** Marks the install as confirmed until the returned function runs. */
  confirm?: (() => () => void) | undefined;
  returnFocus: () => HTMLElement | null;
  /** Reports whether the install added the plugin or replaced one present as it started. */
  onInstalled?: (outcome: "installed" | "updated") => void;
  /** Shows the installed plugin a refusal names. */
  onOpen?: (() => void) | undefined;
  onClose: () => void;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const cancel = useRef<HTMLButtonElement>(null);
  const imports = plugins.imports;
  const key = entry && entryKey(entry);
  useEffect(() => holdReview?.(), [holdReview]);
  const [attempt, setAttempt] = useState(0);
  const [review, setReview] = useState<Review>({ status: "loading" });
  const [installing, setInstalling] = useState(false);
  // Open plugin shows the named plugin at once and lets this dialog finish
  // closing before it unmounts, so focus returns to the details it opened.
  const [opened, setOpened] = useState(false);
  const [enable, setEnable] = useState(true);
  // Installing refreshes the catalog before enabling; the dialog keeps what it started with.
  const [frozen, setFrozen] = useState<PluginInfo | null>();
  const token = useRef("");
  const working = useRef(false);
  const latest = useRef({ catalog, entry });
  latest.current = { catalog, entry };
  const live = entry
    ? catalog.plugins.find((plugin) => plugin.manifest.id === entry.id)
    : undefined;
  const existing = frozen === undefined ? live : (frozen ?? undefined);
  const discard = (value: string) =>
    void imports?.discard(value).catch(() => {});
  const acquire = useEffectEvent(
    async (current: { active: boolean }, wanted: ReviewEntry) => {
      if (!imports) return;
      try {
        if ("url" in wanted) {
          const preview = await imports.url(wanted.url, wanted.sha256);
          if (!preview)
            throw new Error(
              intl.formatMessage(messages.pluginsManagedNoPluginAtUrl),
            );
          if (!current.active) {
            discard(preview.token);
            return;
          }
          const found = preview.candidates[0];
          if (found?.manifest.id === wanted.id) {
            token.current = preview.token;
            setReview({
              status: "ready",
              preview,
              path: found.path,
              key: entryKey(wanted),
            });
            return;
          }
          discard(preview.token);
          throw new Error(
            found
              ? intl.formatMessage(messages.pluginsManagedUrlWrongId, {
                  found: found.manifest.id,
                  wanted: wanted.id,
                })
              : (preview.warnings[0] ??
                  intl.formatMessage(messages.pluginsManagedNoPluginAtUrl)),
          );
        }
        const folder = "folder" in wanted;
        // An update reads the installed plugin's saved folder, as Settings' Update does.
        const signed = folder ? null : await authorizeGit?.(wanted.repository);
        const preview = !folder
          ? await imports.git(
              signed?.repository ?? wanted.repository,
              wanted.reference,
              signed?.token,
              ...gitScope(wanted.commit, wanted.path),
            )
          : wanted.state === "missing"
            ? await imports.folder(wanted.folder)
            : await imports.previewFolder(wanted.id);
        if (!preview)
          throw new Error(intl.formatMessage(messages.pluginsManagedNoSource));
        if (!current.active) {
          discard(preview.token);
          return;
        }
        if (!folder && preview.commit?.toLowerCase() !== wanted.commit) {
          discard(preview.token);
          throw new Error(
            intl.formatMessage(messages.pluginsManagedCommitMismatch, {
              commit:
                preview.commit ??
                intl.formatMessage(messages.pluginsManagedUnknown),
              wanted: wanted.commit,
            }),
          );
        }
        const candidate = preview.candidates.find(
          (item) => item.path === wanted.path,
        );
        if (candidate?.manifest.id === wanted.id) {
          token.current = preview.token;
          setReview({
            status: "ready",
            preview,
            path: wanted.path,
            key: entryKey(wanted),
          });
          return;
        }
        discard(preview.token);
        const prefix =
          wanted.path === "." ? "Selected folder:" : `${wanted.path}:`;
        throw new Error(
          candidate
            ? intl.formatMessage(messages.pluginsManagedPathWrongId, {
                path: wanted.path,
                found: candidate.manifest.id,
                wanted: wanted.id,
              })
            : (preview.warnings.find((warning) => warning.startsWith(prefix)) ??
                (folder
                  ? intl.formatMessage(messages.pluginsManagedFolderNoPlugin, {
                      path: wanted.path,
                    })
                  : intl.formatMessage(messages.pluginsManagedCommitNoPlugin, {
                      path: wanted.path,
                    }))),
        );
      } catch (reason) {
        if (current.active)
          setReview({
            status: "error",
            reason: reason instanceof Error ? reason.message : String(reason),
          });
      }
    },
  );
  const close = useEffectEvent(() => onClose());
  // biome-ignore lint/correctness/useExhaustiveDependencies: a retry is a new attempt, a changed recommendation is a new entry, and a refused one downloads nothing.
  useEffect(() => {
    if (working.current) return;
    const wanted = latest.current.entry;
    if (!wanted) {
      close();
      return;
    }
    if (refusal) return;
    const current = { active: true };
    setReview({ status: "loading" });
    // Deferred so Strict Mode's retired mount never acquires the import slot.
    queueMicrotask(() => {
      if (current.active) void acquire(current, wanted);
    });
    return () => {
      current.active = false;
      if (token.current && !working.current) discard(token.current);
      if (!working.current) token.current = "";
    };
  }, [attempt, key, refusal]);

  const ready = review.status === "ready" && review.key === key;
  const candidate = ready
    ? review.preview.candidates.find((item) => item.path === review.path)
    : undefined;
  const updating = !!existing;
  const sameRevision = !!candidate && candidate.revision === existing?.revision;
  const rollbackWarning =
    existing?.source === "external"
      ? importRollbackWarning(candidate, existing)
      : null;

  async function install() {
    const wanted = latest.current.entry;
    if (
      !candidate ||
      !ready ||
      installing ||
      !wanted ||
      entryKey(wanted) !== review.key
    )
      return;
    const refusal = recheck?.();
    if (refusal) {
      setReview({ status: "error", reason: refusal });
      return;
    }
    const alreadyInstalled = latest.current.catalog.plugins.some(
      (plugin) => plugin.manifest.id === wanted.id,
    );
    setFrozen(
      latest.current.catalog.plugins.find(
        (plugin) => plugin.manifest.id === wanted.id,
      ) ?? null,
    );
    setInstalling(true);
    working.current = true;
    const value = review.preview.token;
    const unconfirm = confirm?.();
    try {
      const success = await plugins.installImport(value, candidate.path);
      if (!success) {
        setFrozen(undefined);
        setReview({
          status: "error",
          reason:
            plugins.snapshot().error ??
            intl.formatMessage(messages.pluginsManagedNotConfirmed),
        });
        return;
      }
      token.current = "";
      await imports?.discard(value).catch(() => {});
      if (!alreadyInstalled && enable)
        await plugins.change("enable", wanted.id);
      onInstalled?.(alreadyInstalled ? "updated" : "installed");
      onClose();
    } finally {
      unconfirm?.();
      working.current = false;
      setInstalling(false);
    }
  }

  const busy = installing || managing || !ready;
  const name =
    candidate?.manifest.name ??
    entry?.id ??
    intl.formatMessage(messages.pluginsManagedPluginWord);
  if ((refusal || opened) && !installing)
    return (
      <Dialog
        open={!opened}
        onOpenChange={(next) => {
          if (!next) onClose();
        }}
        onOpenChangeComplete={(open) => {
          if (!open && opened) onClose();
        }}
        initialFocus={cancel}
        title={intl.formatMessage(messages.pluginsManagedAlreadyInstalled)}
        description={refusal}
        size="compact"
        dismissOnOutsideClick
        finalFocus={returnFocus}
        actions={
          <>
            <Button ref={cancel} onClick={onClose}>
              {intl.formatMessage(messages.pluginsManagedClose)}
            </Button>
            {onOpen && (
              <Button
                variant="prominent"
                onClick={() => {
                  setOpened(true);
                  onOpen();
                }}
              >
                {intl.formatMessage(messages.pluginsManagedOpen)}
              </Button>
            )}
          </>
        }
      />
    );
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      initialFocus={cancel}
      title={
        ready
          ? updating
            ? intl.formatMessage(messages.pluginsManagedUpdateTitle, { name })
            : richMessage(messages.pluginsManagedReviewAccess, {
                name,
                b: (chunks) => <strong>{chunks}</strong>,
              })
          : intl.formatMessage(messages.pluginsManagedReviewNamed, {
              name:
                entry?.id ??
                intl.formatMessage(messages.pluginsManagedPluginWord),
            })
      }
      description={
        ready && !updating
          ? intl.formatMessage(messages.pluginsManagedTrustNote, {
              requested: requestedBy ? "yes" : "no",
              name: requestedBy?.name ?? "",
              source,
            })
          : undefined
      }
      size={ready && updating ? "compact" : "wide"}
      preventClose={installing}
      dismissOnOutsideClick
      finalFocus={returnFocus}
      leadingActions={
        ready && !updating ? (
          <Switch
            label={intl.formatMessage(messages.pluginsManagedEnablePlugin)}
            checked={enable}
            disabled={busy}
            onCheckedChange={setEnable}
          />
        ) : ready && existing?.enabled === false ? (
          <p className="m-0 text-body-sm text-muted">
            {intl.formatMessage(messages.pluginsManagedStaysDisabled)}
          </p>
        ) : undefined
      }
      actions={
        <>
          {review.status === "error" && (
            <Button onClick={() => setAttempt((count) => count + 1)}>
              {intl.formatMessage(messages.pluginsManagedTryAgain)}
            </Button>
          )}
          <Button ref={cancel} disabled={installing} onClick={onClose}>
            {ready
              ? intl.formatMessage(messages.pluginsManagedCancel)
              : intl.formatMessage(messages.pluginsManagedClose)}
          </Button>
          {ready && (
            <Button
              variant="prominent"
              disabled={busy || existing?.source === "bundled"}
              loading={installing}
              onClick={() => void install()}
            >
              {updating
                ? intl.formatMessage(messages.pluginsManagedUpdate)
                : intl.formatMessage(messages.pluginsManagedInstall)}
            </Button>
          )}
        </>
      }
    >
      {!ready && review.status !== "error" && (
        <p role="status">
          {entry && "url" in entry
            ? intl.formatMessage(messages.pluginsManagedDownloading)
            : entry && "folder" in entry
              ? intl.formatMessage(messages.pluginsManagedReadingFolder)
              : intl.formatMessage(messages.pluginsManagedReadingGit)}
        </p>
      )}
      {review.status === "error" && (
        <p role="alert" className="error break-words">
          {review.reason}
        </p>
      )}
      {ready && candidate && entry && (
        <section
          aria-label={intl.formatMessage(messages.pluginsManagedSourceLabel)}
          className="text-body-sm"
        >
          {requestedBy?.reason && (
            <p className="mb-4 mt-0 break-words">
              {updating
                ? intl.formatMessage(messages.pluginsManagedRequesterReason, {
                    name: requestedBy.name,
                    reason: requestedBy.reason,
                  })
                : requestedBy.reason}
            </p>
          )}
          {"url" in entry &&
            existing?.source === "external" &&
            existing.updateSource &&
            "repository" in existing.updateSource && (
              <p className="mb-4 mt-0 break-words">
                {intl.formatMessage(messages.pluginsManagedSwitchSource)}
              </p>
            )}
          <code className={`${importStyles.sourcePath} break-all`}>
            {/* A folder as this review read it, which is what installs. */}
            {"folder" in entry
              ? importLocation(review.preview, review.path)
              : location(entry)}
          </code>
          {/* Hashes break anywhere; the folder note is prose. */}
          <p
            className={`mb-4 mt-1 ${"folder" in entry ? "break-words" : "break-all"} text-caption text-muted`}
          >
            {"url" in entry
              ? intl.formatMessage(messages.pluginsManagedSha, {
                  hash: entry.sha256,
                })
              : "folder" in entry
                ? intl.formatMessage(messages.pluginsManagedFolderLive)
                : intl.formatMessage(messages.pluginsManagedCommit, {
                    commit: review.preview.commit ?? "",
                  })}
          </p>
          {existing?.source === "bundled" ? (
            <p className="m-0">
              {intl.formatMessage(messages.pluginsManagedBundled)}
            </p>
          ) : (
            <>
              {sameRevision && (
                <p className="mb-4 mt-0">
                  {intl.formatMessage(messages.pluginsManagedSameRevision, {
                    source,
                  })}
                </p>
              )}
              <PluginAccessReview
                manifest={candidate.manifest}
                previousManifest={existing?.manifest}
              />
              {rollbackWarning && (
                <p className="mb-0 mt-4">{rollbackWarning}</p>
              )}
            </>
          )}
        </section>
      )}
    </Dialog>
  );
}

/**
 * Reviews a plugin's or a link's request to install a single artifact from a URL.
 * Git requests use the import dialog instead.
 */
export function UrlPluginInstallReview({
  plugins,
  catalog,
  busy,
  source,
  requester,
  holdReview,
  request,
  returnFocus,
  onOpenInstalled,
  onClose,
}: {
  plugins: PluginManager;
  catalog: Catalog;
  busy: boolean;
  source: UrlPluginSource;
  requester: string;
  holdReview?: (() => () => void) | undefined;
  /** A plugin's pending request, settled by this review. */
  request?:
    | Readonly<{
        id: number;
        claim(id: number): boolean;
        confirm(id: number): () => void;
        settle(id: number, outcome: "installed" | "updated"): void;
        end(id: number): void;
      }>
    | undefined;
  returnFocus: () => HTMLElement | null;
  /** Shows the installed plugin when a different source already holds it. */
  onOpenInstalled?: ((id: string) => void) | undefined;
  onClose?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  const [claimed, setClaimed] = useState(!request);
  const [closed, setClosed] = useState(false);
  const mounted = useRef(false);
  const claimOnce = useEffectEvent(() => {
    if (request && !claimed && request.claim(request.id)) setClaimed(true);
  });
  const endOnce = useEffectEvent(() => {
    if (!mounted.current) request?.end(request.id);
  });
  useEffect(() => {
    mounted.current = true;
    claimOnce();
    return () => {
      mounted.current = false;
      queueMicrotask(endOnce);
    };
  }, []);
  if (!claimed || closed || !plugins.imports) return null;
  const current = catalog.plugins.find(
    (plugin) => plugin.manifest.id === source.id,
  );
  const saved = current?.updateSource;
  const conflict =
    current?.source !== "external" ||
    (saved && ("url" in saved || "repository" in saved))
      ? undefined
      : intl.formatMessage(messages.pluginsManagedConflict, {
          name: current.manifest.name,
          known: saved ? "yes" : "no",
          root: saved ? saved.root : "",
          url: source.url,
        });
  const close = () => {
    setClosed(true);
    if (request) request.end(request.id);
    onClose?.();
  };
  return (
    <ManagedPluginReview
      plugins={plugins}
      catalog={catalog}
      busy={busy}
      source={requester}
      entry={{ ...source, state: current ? "outdated" : "missing" }}
      holdReview={holdReview}
      requestedBy={{ name: requester, reason: "" }}
      // A link's refusal stands alone; a plugin's request says who asked.
      refusal={
        conflict && request
          ? intl.formatMessage(messages.pluginsManagedRequestedConflict, {
              requester,
              conflict,
            })
          : conflict
      }
      confirm={request && (() => request.confirm(request.id))}
      returnFocus={returnFocus}
      onInstalled={(outcome) => request?.settle(request.id, outcome)}
      onOpen={onOpenInstalled && (() => onOpenInstalled(source.id))}
      onClose={close}
    />
  );
}

/** Details for a plugin installed from a pinned artifact URL, which has no update check. */
export function UrlPluginDetails({
  source,
}: {
  source: Readonly<{ url: string; sha256: string }>;
}) {
  const intl = activeIntl();
  return (
    <section
      aria-label={intl.formatMessage(messages.pluginsManagedPluginUpdates)}
      className="text-body-sm"
    >
      <h3 className={`${importStyles.sourceHeading} text-caption`}>
        {intl.formatMessage(messages.pluginsManagedSourceUrl)}
      </h3>
      <code className={`${importStyles.sourcePath} break-all`}>
        {source.url}
      </code>
      <p className="mb-2 mt-1 break-all text-caption text-muted">
        {intl.formatMessage(messages.pluginsManagedSha, {
          hash: source.sha256,
        })}
      </p>
      <p className="m-0 text-muted">
        {intl.formatMessage(messages.pluginsManagedPinned)}
      </p>
    </section>
  );
}
