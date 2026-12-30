import { useActiveLocale } from "../i18n/locale";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { InlineHeader } from "../shared/design-system/ui/Header";
import styles from "./DeveloperSettings.module.css";
import { Button } from "../shared/design-system/ui/Button";
import { Accordion } from "../shared/design-system/ui/Accordion";
import { useEffect, useState } from "react";
import {
  clientMetrics,
  type OpenSource,
} from "../features/developer/client-metrics";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    metricsSourceMemory: {
      id: "metrics.sourceMemory",
      defaultMessage: "Memory",
    },
    metricsSourceDisk: { id: "metrics.sourceDisk", defaultMessage: "Disk" },
    metricsSourceDiskLate: {
      id: "metrics.sourceDiskLate",
      defaultMessage: "Disk, late",
    },
    metricsSourceServer: {
      id: "metrics.sourceServer",
      defaultMessage: "Server",
    },
    metricsLoadTitle: {
      id: "metrics.loadTitle",
      defaultMessage: "Wait {wait}, render {render}",
    },
    metricsLoadDetail: {
      id: "metrics.loadDetail",
      defaultMessage: "wait {wait} · render {render} · p90 {p90}",
    },
    metricsNoOpens: { id: "metrics.noOpens", defaultMessage: "No opens yet" },
    metricsPhaseOpen: { id: "metrics.phaseOpen", defaultMessage: "App open" },
    metricsPhaseReconnect: {
      id: "metrics.phaseReconnect",
      defaultMessage: "Reconnect {index}",
    },
    metricsPhaseLatest: {
      id: "metrics.phaseLatest",
      defaultMessage: "Latest reconnect",
    },
    metricsCpuLine: {
      id: "metrics.cpuLine",
      defaultMessage: "{label}: {time} for {count} events",
    },
    metricsTitle: { id: "metrics.title", defaultMessage: "Client performance" },
    metricsSubtitle: {
      id: "metrics.subtitle",
      defaultMessage: "This window, since launch. Data stays on this device.",
    },
    metricsExport: { id: "metrics.export", defaultMessage: "Export JSON" },
    metricsReset: { id: "metrics.reset", defaultMessage: "Reset" },
    metricsChannelOpens: {
      id: "metrics.channelOpens",
      defaultMessage: "Channel opens",
    },
    metricsMedianLoad: {
      id: "metrics.medianLoad",
      defaultMessage: "Median load",
    },
    metricsFromCache: { id: "metrics.fromCache", defaultMessage: "From cache" },
    metricsSkipped: {
      id: "metrics.skipped",
      defaultMessage: "{count} opens not timed: no visible messages to paint.",
    },
    metricsChannelLoad: {
      id: "metrics.channelLoad",
      defaultMessage: "Channel load",
    },
    metricsChannelLoadSubtitle: {
      id: "metrics.channelLoadSubtitle",
      defaultMessage:
        "Median load time by source. Wait and render medians may not add up to the total.",
    },
    metricsWaitLegend: {
      id: "metrics.waitLegend",
      defaultMessage: "Wait: disk read or server request",
    },
    metricsRenderLegend: {
      id: "metrics.renderLegend",
      defaultMessage: "Render: rows in memory to on screen",
    },
    metricsLive: { id: "metrics.live", defaultMessage: "Live subscriptions" },
    metricsLiveSubtitle: {
      id: "metrics.liveSubtitle",
      defaultMessage:
        "A subscription is live after stored events arrive (EOSE), and settled when live or failed.",
    },
    metricsNoConnections: {
      id: "metrics.noConnections",
      defaultMessage: "No connection measurements yet.",
    },
    metricsConnected: { id: "metrics.connected", defaultMessage: "Connected" },
    metricsAllSettledCount: {
      id: "metrics.allSettledCount",
      defaultMessage: "All {routes} settled",
    },
    metricsAllSettled: {
      id: "metrics.allSettled",
      defaultMessage: "All settled",
    },
    metricsEach: {
      id: "metrics.each",
      defaultMessage: "Each, median / slowest",
    },
    metricsFailed: { id: "metrics.failed", defaultMessage: "Failed" },
    metricsHistory: {
      id: "metrics.history",
      defaultMessage: "Connection history",
    },
    metricsColConnection: {
      id: "metrics.colConnection",
      defaultMessage: "Connection",
    },
    metricsColSettled: { id: "metrics.colSettled", defaultMessage: "Settled" },
    metricsSettledIn: {
      id: "metrics.settledIn",
      defaultMessage: "{routes} in {time}",
    },
    metricsDetailsTitle: {
      id: "metrics.detailsTitle",
      defaultMessage: "Main thread and reads",
    },
    metricsBlocked: {
      id: "metrics.blocked",
      defaultMessage:
        "Main thread blocked 50 ms or more: {count} times, {total} in total",
    },
    metricsVerifyRead: {
      id: "metrics.verifyRead",
      defaultMessage: "Checking signatures of relay reads",
    },
    metricsVerifyRestore: {
      id: "metrics.verifyRestore",
      defaultMessage: "Checking signatures of disk restores",
    },
    metricsFold: {
      id: "metrics.fold",
      defaultMessage: "Building timelines from events",
    },
    metricsReadsDuring: {
      id: "metrics.readsDuring",
      defaultMessage:
        "Reads during {phase}: {queries} ({background} background), {kb} KB",
    },
  }),
);

const METRICS_POLL_MS = 2000;
const ms = (value: number | undefined) =>
  value === undefined ? "–" : `${Math.round(value)} ms`;
type Summary = ReturnType<typeof clientMetrics.summary>;
type Loads = Summary["opens"]["bySource"][OpenSource];
type Phase = Summary["phases"][number];

const sources = (): readonly [OpenSource, string][] => {
  const intl = activeIntl();
  return [
    ["memory", intl.formatMessage(messages.metricsSourceMemory)],
    ["disk", intl.formatMessage(messages.metricsSourceDisk)],
    ["disk-late", intl.formatMessage(messages.metricsSourceDiskLate)],
    ["network", intl.formatMessage(messages.metricsSourceServer)],
  ];
};
// Emphasis: the wait is what caching and relay work change; render is context.
const WAIT = "bg-affordance-accent-prominent";
const RENDER = "bg-current text-metadata";

function Swatch({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2 rounded-full ${className}`}
    />
  );
}

/** One source's median open as wait + render, scaled to the slowest source. */
function LoadRow({
  label,
  loads,
  scale,
}: {
  label: string;
  loads: Loads;
  scale: number;
}) {
  const intl = activeIntl();
  const wait = loads.waitP50 ?? 0;
  const render = loads.renderP50 ?? 0;
  const width = (value: number) => `${(value / scale) * 100}%`;
  return (
    <li className={styles.loadRow}>
      <span className="text-body-sm">
        {label} <span className="text-metadata tabular-nums">{loads.n}</span>
      </span>
      <span className="text-body-sm tabular-nums">{ms(loads.p50)}</span>
      <span
        className={styles.loadBar}
        title={intl.formatMessage(messages.metricsLoadTitle, {
          wait: ms(wait),
          render: ms(render),
        })}
      >
        {loads.n > 0 && wait > 0 && (
          <span className={WAIT} style={{ width: width(wait) }} />
        )}
        {loads.n > 0 && (
          <span className={RENDER} style={{ width: width(render) }} />
        )}
      </span>
      <span className={`${styles.loadDetail} text-metadata tabular-nums`}>
        {loads.n
          ? intl.formatMessage(messages.metricsLoadDetail, {
              wait: ms(wait),
              render: ms(render),
              p90: ms(loads.p90),
            })
          : intl.formatMessage(messages.metricsNoOpens)}
      </span>
    </li>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-metadata">{label}</dt>
      <dd className="m-0 text-heading tabular-nums">{value}</dd>
    </div>
  );
}

const phaseName = (phase: Phase, index: number) => {
  const intl = activeIntl();
  return phase.kind === "open"
    ? intl.formatMessage(messages.metricsPhaseOpen)
    : index
      ? intl.formatMessage(messages.metricsPhaseReconnect, { index })
      : intl.formatMessage(messages.metricsPhaseLatest);
};

export function ClientMetricsPanel() {
  useActiveLocale();
  const intl = activeIntl();
  const [summary, setSummary] = useState(clientMetrics.summary);
  useEffect(() => {
    const timer = setInterval(
      () => setSummary(clientMetrics.summary()),
      METRICS_POLL_MS,
    );
    return () => clearInterval(timer);
  }, []);
  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(clientMetrics.export(), null, 2)], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `colmenis-client-metrics-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    link.click();
    // WebKit may still be reading the blob when click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const { opens, mainThread, phases } = summary;
  // A late disk restore is rare; show its row only when it happened.
  const rows = sources().filter(
    ([source]) => source !== "disk-late" || opens.bySource[source].n,
  );
  const scale = Math.max(
    1,
    ...rows.map(
      ([source]) =>
        (opens.bySource[source].waitP50 ?? 0) +
        (opens.bySource[source].renderP50 ?? 0),
    ),
  );
  const [first, ...reconnects] = phases;
  const cpu = (stage: string) => mainThread.cpu[stage];
  const cpuLine = (label: string, stage: string) => {
    const entry = cpu(stage);
    return entry
      ? intl.formatMessage(messages.metricsCpuLine, {
          label,
          time: ms(entry.ms),
          count: entry.count,
        })
      : "";
  };

  return (
    <section
      aria-labelledby="client-performance-title"
      className="grid grid-cols-1 gap-8"
    >
      <div className={styles.metricsHeader}>
        <InlineHeader
          id="client-performance-title"
          title={intl.formatMessage(messages.metricsTitle)}
          subtitle={intl.formatMessage(messages.metricsSubtitle)}
          actions={
            <div className={styles.actions}>
              <Button type="button" size="sm" onClick={download}>
                {intl.formatMessage(messages.metricsExport)}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  clientMetrics.reset();
                  setSummary(clientMetrics.summary());
                }}
              >
                {intl.formatMessage(messages.metricsReset)}
              </Button>
            </div>
          }
        />
        <SettingsGroup layout="form">
          <dl className={styles.metrics}>
            <Stat
              label={intl.formatMessage(messages.metricsChannelOpens)}
              value={String(opens.n)}
            />
            <Stat
              label={intl.formatMessage(messages.metricsMedianLoad)}
              value={ms(opens.p50)}
            />
            <Stat
              label={intl.formatMessage(messages.metricsFromCache)}
              value={
                opens.cacheHitRate === undefined
                  ? "–"
                  : `${Math.round(opens.cacheHitRate * 100)}%`
              }
            />
          </dl>
          {opens.skipped > 0 && (
            <p className="m-0 text-body-sm text-muted">
              {intl.formatMessage(messages.metricsSkipped, {
                count: opens.skipped,
              })}
            </p>
          )}
        </SettingsGroup>
      </div>

      <section aria-labelledby="metrics-loads">
        <InlineHeader
          id="metrics-loads"
          title={intl.formatMessage(messages.metricsChannelLoad)}
          subtitle={intl.formatMessage(messages.metricsChannelLoadSubtitle)}
        />
        <SettingsGroup layout="form">
          <p className="m-0 flex flex-wrap gap-x-4 text-metadata">
            <span className="flex items-center gap-1.5">
              <Swatch className={WAIT} />{" "}
              {intl.formatMessage(messages.metricsWaitLegend)}
            </span>
            <span className="flex items-center gap-1.5">
              <Swatch className={RENDER} />{" "}
              {intl.formatMessage(messages.metricsRenderLegend)}
            </span>
          </p>
          <ul className="m-0 list-none space-y-6 p-0">
            {rows.map(([source, label]) => (
              <LoadRow
                key={source}
                label={label}
                loads={opens.bySource[source]}
                scale={scale}
              />
            ))}
          </ul>
        </SettingsGroup>
      </section>

      <section aria-labelledby="metrics-live">
        <InlineHeader
          id="metrics-live"
          title={intl.formatMessage(messages.metricsLive)}
          subtitle={intl.formatMessage(messages.metricsLiveSubtitle)}
        />
        <SettingsGroup layout="form">
          {!first && (
            <p className="m-0 text-body-sm text-muted">
              {intl.formatMessage(messages.metricsNoConnections)}
            </p>
          )}
          {first && (
            <dl className={styles.metrics}>
              <Stat
                label={intl.formatMessage(messages.metricsConnected)}
                value={ms(first.authMs)}
              />
              <Stat
                label={
                  first.routes
                    ? intl.formatMessage(messages.metricsAllSettledCount, {
                        routes: first.routes,
                      })
                    : intl.formatMessage(messages.metricsAllSettled)
                }
                value={ms(first.coverageMs)}
              />
              <Stat
                label={intl.formatMessage(messages.metricsEach)}
                value={`${ms(first.routeMs.p50)} / ${ms(first.routeMs.max)}`}
              />
              <Stat
                label={intl.formatMessage(messages.metricsFailed)}
                value={String(first.routeErrors)}
              />
            </dl>
          )}
          {reconnects.length > 0 && (
            <section
              className={styles.history}
              // biome-ignore lint/a11y/noNoninteractiveTabindex: Scroll owner supports keyboard panning of connection history.
              tabIndex={0}
              aria-label={intl.formatMessage(messages.metricsHistory)}
            >
              <table className="text-body-sm tabular-nums">
                <thead>
                  <tr>
                    <th scope="col">
                      {intl.formatMessage(messages.metricsColConnection)}
                    </th>
                    <th scope="col">
                      {intl.formatMessage(messages.metricsConnected)}
                    </th>
                    <th scope="col">
                      {intl.formatMessage(messages.metricsColSettled)}
                    </th>
                    <th scope="col">
                      {intl.formatMessage(messages.metricsFailed)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {phases.map((phase, index) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: phases are append-only
                    <tr key={index}>
                      <th scope="row">{phaseName(phase, index)}</th>
                      <td>{ms(phase.authMs)}</td>
                      <td>
                        {intl.formatMessage(messages.metricsSettledIn, {
                          routes: phase.routes,
                          time: ms(phase.coverageMs),
                        })}
                      </td>
                      <td>{phase.routeErrors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </SettingsGroup>
      </section>

      <Accordion
        items={[
          {
            value: "details",
            title: intl.formatMessage(messages.metricsDetailsTitle),
            content: (
              <ul className="m-0 list-none space-y-1 p-0 text-body-sm tabular-nums">
                <li>
                  {intl.formatMessage(messages.metricsBlocked, {
                    count: mainThread.longTasks,
                    total: ms(mainThread.longTaskMs),
                  })}
                </li>
                {[
                  cpuLine(
                    intl.formatMessage(messages.metricsVerifyRead),
                    "verify.read",
                  ),
                  cpuLine(
                    intl.formatMessage(messages.metricsVerifyRestore),
                    "verify.restore",
                  ),
                  cpuLine(intl.formatMessage(messages.metricsFold), "fold"),
                ]
                  .filter(Boolean)
                  .map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                {phases.map((phase, index) => (
                  <li
                    // biome-ignore lint/suspicious/noArrayIndexKey: append-only phases
                    key={`reads-${index}`}
                  >
                    {intl.formatMessage(messages.metricsReadsDuring, {
                      phase: phaseName(phase, index).toLowerCase(),
                      queries: phase.queries,
                      background: phase.background,
                      kb: Math.round(phase.bytes / 1024),
                    })}
                  </li>
                ))}
              </ul>
            ),
          },
        ]}
      />
    </section>
  );
}
