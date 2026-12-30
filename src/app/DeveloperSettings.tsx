import styles from "./DeveloperSettings.module.css";
import { formatNumber } from "../i18n/format";
import { useActiveLocale } from "../i18n/locale";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Select } from "../shared/design-system/ui/Select";
import {
  developerSettings,
  isLogLevel,
  logLevel,
  LOG_LEVELS,
  subscribeLogLevel,
} from "../features/developer/logging";
import { clientMetrics } from "../features/developer/client-metrics";
import { ClientMetricsPanel } from "./ClientMetricsPanel";
import { SwitchPreferenceRow } from "../shared/design-system/ui/SwitchPreferenceRow";
import {
  importScenario,
  setImportScenario,
  subscribeImportScenario,
  type ImportScenario,
} from "../features/developer/agent-import-scenario";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsDeveloperReal: {
      id: "settings.developer.real",
      defaultMessage: "Real data",
    },
    settingsDeveloperNone: {
      id: "settings.developer.none",
      defaultMessage: "Nothing to import",
    },
    settingsDeveloperBoth: {
      id: "settings.developer.both",
      defaultMessage: "Other communities and old Colmenis",
    },
    settingsDeveloperCommunities: {
      id: "settings.developer.communities",
      defaultMessage: "Other communities only",
    },
    settingsDeveloperOld: {
      id: "settings.developer.old",
      defaultMessage: "Colmenis (Legacy) only",
    },
    settingsDeveloperRuntimeRequires: {
      id: "settings.developer.runtimeRequires",
      defaultMessage: "Runtime settings require the local development server.",
    },
    settingsDeveloperLevelFailed: {
      id: "settings.developer.levelFailed",
      defaultMessage: "Log level wasn’t saved. Try again.",
    },
    settingsDeveloperTitle: {
      id: "settings.developer.title",
      defaultMessage: "Developer",
    },
    settingsDeveloperSubtitle: {
      id: "settings.developer.subtitle",
      defaultMessage: "Activity and diagnostics for this session.",
    },
    settingsDeveloperBroker: {
      id: "settings.developer.broker",
      defaultMessage: "Broker activity",
    },
    settingsDeveloperBrokerSubtitle: {
      id: "settings.developer.brokerSubtitle",
      defaultMessage:
        "Running totals from the local relay broker. Updates every 5 seconds.",
    },
    settingsDeveloperQueries: {
      id: "settings.developer.queries",
      defaultMessage: "Queries",
    },
    settingsDeveloperErrors: {
      id: "settings.developer.errors",
      defaultMessage: "Errors",
    },
    settingsDeveloperMedia: {
      id: "settings.developer.media",
      defaultMessage: "Media",
    },
    settingsDeveloperConnections: {
      id: "settings.developer.connections",
      defaultMessage: "Connections",
    },
    settingsDeveloperBrokerUnavailable: {
      id: "settings.developer.brokerUnavailable",
      defaultMessage:
        "Broker stats aren’t available. Start the development relay broker on this origin to view them.",
    },
    settingsDeveloperRuntime: {
      id: "settings.developer.runtime",
      defaultMessage: "Runtime settings",
    },
    settingsDeveloperLogLevel: {
      id: "settings.developer.logLevel",
      defaultMessage: "Log level",
    },
    settingsDeveloperLogLevelDescription: {
      id: "settings.developer.logLevelDescription",
      defaultMessage:
        "Saved for this worktree, including browser relay diagnostics.",
    },
    settingsDeveloperLevels: {
      id: "settings.developer.levels",
      defaultMessage:
        "Info shows lifecycle messages; Debug shows every broker HTTP request and relay WebSocket frame; Trace adds safe protocol metadata. Message bodies and credentials are never included.",
    },
    settingsDeveloperImport: {
      id: "settings.developer.import",
      defaultMessage: "Agent import",
    },
    settingsDeveloperImportSubtitle: {
      id: "settings.developer.importSubtitle",
      defaultMessage:
        "Simulated findings leave agents unchanged. Real data uses actual imports, even when shown as a new community.",
    },
    settingsDeveloperImportFinds: {
      id: "settings.developer.importFinds",
      defaultMessage: "What Import finds",
    },
    settingsDeveloperNewCommunity: {
      id: "settings.developer.newCommunity",
      defaultMessage: "Show as a new community",
    },
    settingsDeveloperNewCommunityDescription: {
      id: "settings.developer.newCommunityDescription",
      defaultMessage:
        "The Agents page shows no agents or teams here, as a first visit would.",
    },
  }),
);

const importScenarios = (): readonly {
  value: ImportScenario;
  label: string;
}[] => {
  const intl = activeIntl();
  return [
    { value: "off", label: intl.formatMessage(messages.settingsDeveloperReal) },
    {
      value: "none",
      label: intl.formatMessage(messages.settingsDeveloperNone),
    },
    {
      value: "both",
      label: intl.formatMessage(messages.settingsDeveloperBoth),
    },
    {
      value: "communities",
      label: intl.formatMessage(messages.settingsDeveloperCommunities),
    },
    { value: "old", label: intl.formatMessage(messages.settingsDeveloperOld) },
  ];
};

type BrokerStats = {
  queries: number;
  errors: number;
  media: number;
  connects: number;
};

const STATS_POLL_MS = 5000;

/** Only the pinned development broker serves /api/relay/*. Missing stats in
 * that environment are normal, not an error. */
async function fetchStats(): Promise<BrokerStats | undefined> {
  try {
    const res = await fetch("/api/relay/stats");
    if (!res.ok) return undefined;
    return (await res.json()) as BrokerStats;
  } catch {
    return undefined;
  }
}

export function DeveloperSettings() {
  useActiveLocale();
  const intl = activeIntl();
  const level = useSyncExternalStore(subscribeLogLevel, logLevel);
  const scenario = useSyncExternalStore(
    subscribeImportScenario,
    importScenario,
  );
  const [settingsReady, setSettingsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settingsError, setSettingsError] = useState<string>();
  useEffect(() => {
    let alive = true;
    void developerSettings()
      .then(() => {
        if (alive) setSettingsReady(true);
      })
      .catch(() => {
        if (alive)
          setSettingsError(
            activeIntl().formatMessage(
              messages.settingsDeveloperRuntimeRequires,
            ),
          );
      });
    return () => {
      alive = false;
    };
  }, []);
  async function saveLevel(value: string) {
    if (!isLogLevel(value)) return;
    setSaving(true);
    setSettingsError(undefined);
    try {
      await developerSettings(value);
    } catch {
      setSettingsError(
        intl.formatMessage(messages.settingsDeveloperLevelFailed),
      );
    } finally {
      setSaving(false);
    }
  }
  const brokerAvailable = import.meta.env.VITE_COLMENIS_LIVE === "1";
  const [stats, setStats] = useState<BrokerStats>();

  useEffect(() => {
    if (!brokerAvailable) return;
    let alive = true;
    async function poll() {
      const next = await fetchStats();
      if (alive) setStats(next);
    }
    void poll();
    const timer = setInterval(poll, STATS_POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <section aria-labelledby="developer-settings-title">
      <Header
        id="developer-settings-title"
        title={intl.formatMessage(messages.settingsDeveloperTitle)}
        subtitle={intl.formatMessage(messages.settingsDeveloperSubtitle)}
      />
      <div className="grid grid-cols-1 gap-section-gap">
        {brokerAvailable && (
          <section aria-labelledby="broker-activity-title">
            <InlineHeader
              id="broker-activity-title"
              title={intl.formatMessage(messages.settingsDeveloperBroker)}
              subtitle={intl.formatMessage(
                messages.settingsDeveloperBrokerSubtitle,
              )}
            />
            <SettingsGroup layout="form">
              {stats ? (
                <dl className={styles.metrics}>
                  {(
                    [
                      [
                        intl.formatMessage(messages.settingsDeveloperQueries),
                        stats.queries,
                      ],
                      [
                        intl.formatMessage(messages.settingsDeveloperErrors),
                        stats.errors,
                      ],
                      [
                        intl.formatMessage(messages.settingsDeveloperMedia),
                        stats.media,
                      ],
                      [
                        intl.formatMessage(
                          messages.settingsDeveloperConnections,
                        ),
                        stats.connects,
                      ],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-body-sm text-muted">{label}</dt>
                      <dd className="m-0 text-heading tabular-nums">
                        {Number.isFinite(value) ? formatNumber(value) : "–"}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p role="status" className="m-0 text-body-sm text-muted">
                  {intl.formatMessage(
                    messages.settingsDeveloperBrokerUnavailable,
                  )}
                </p>
              )}
            </SettingsGroup>
          </section>
        )}
        {clientMetrics.enabled && <ClientMetricsPanel />}
        <div className="space-y-2">
          <InlineHeader
            title={intl.formatMessage(messages.settingsDeveloperRuntime)}
          />
          <SettingsGroup layout="form">
            <PreferenceRow
              title={intl.formatMessage(messages.settingsDeveloperLogLevel)}
              subtitle={intl.formatMessage(
                messages.settingsDeveloperLogLevelDescription,
              )}
              trailing={
                <Select
                  label={intl.formatMessage(messages.settingsDeveloperLogLevel)}
                  variant="compact"
                  value={level}
                  disabled={!settingsReady || saving}
                  onValueChange={(value) => void saveLevel(value)}
                  groups={[
                    {
                      label: "",
                      options: Object.keys(LOG_LEVELS).map((value) => ({
                        value,
                        label: value.charAt(0).toUpperCase() + value.slice(1),
                      })),
                    },
                  ]}
                />
              }
            />
            <p className="m-0 text-body-sm text-subtle">
              {intl.formatMessage(messages.settingsDeveloperLevels)}
            </p>
            {settingsError && (
              <p role="alert" className="m-0 text-body-sm text-muted">
                {settingsError}
              </p>
            )}
          </SettingsGroup>
        </div>
        <div className="space-y-2">
          <InlineHeader
            title={intl.formatMessage(messages.settingsDeveloperImport)}
            subtitle={intl.formatMessage(
              messages.settingsDeveloperImportSubtitle,
            )}
          />
          <SettingsGroup layout="form">
            <PreferenceRow
              title={intl.formatMessage(messages.settingsDeveloperImportFinds)}
              trailing={
                <Select
                  label={intl.formatMessage(
                    messages.settingsDeveloperImportFinds,
                  )}
                  variant="compact"
                  value={scenario.scenario}
                  onValueChange={(value) => {
                    const next = importScenarios().find(
                      (item) => item.value === value,
                    );
                    if (next) setImportScenario({ scenario: next.value });
                  }}
                  groups={[{ label: "", options: [...importScenarios()] }]}
                />
              }
            />
            <SwitchPreferenceRow
              label={intl.formatMessage(messages.settingsDeveloperNewCommunity)}
              description={intl.formatMessage(
                messages.settingsDeveloperNewCommunityDescription,
              )}
              checked={scenario.empty}
              onCheckedChange={(empty) => setImportScenario({ empty })}
            />
          </SettingsGroup>
        </div>
      </div>
    </section>
  );
}
