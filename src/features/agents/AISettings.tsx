// "AI setup": Automatic or Custom, as one Settings row whose
// Custom rows open in place under it. Create agent and an agent's Identity
// settings share it. The recommendation names its source when supplied.
import { type ComponentType, type ReactNode, useEffect, useState } from "react";
import styles from "./AISettings.module.css";
import { SettingsAiIcon } from "../../shared/design-system/icons";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { Select } from "../../shared/design-system/ui/Select";
import { SettingsGroupExpand } from "../../shared/design-system/ui/SettingsGroup";
import { type RecommendedCandidate, recommendedSetup } from "./recommended";
import type { ModelRoute } from "./model-routes";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t, rich } from "./text";

const txt = plain(
  defineMessages({
    effortLow: { id: "agents.aiSettings.effortLow", defaultMessage: "Low" },
    effortMedium: {
      id: "agents.aiSettings.effortMedium",
      defaultMessage: "Medium",
    },
    effortHigh: { id: "agents.aiSettings.effortHigh", defaultMessage: "High" },
    effortXhigh: {
      id: "agents.aiSettings.effortXhigh",
      defaultMessage: "Extra high",
    },
    skipped: {
      id: "agents.aiSettings.skipped",
      defaultMessage:
        "Colmenis’s usual pick, {skipped}, isn’t set up on this computer, so this agent uses {model}.",
    },
    checking: {
      id: "agents.aiSettings.checking",
      defaultMessage: "Checking this computer…",
    },
    noRecommended: {
      id: "agents.aiSettings.noRecommended",
      defaultMessage:
        "No recommended model is available, so this uses {title}’s default.",
    },
    chooseOwn: {
      id: "agents.aiSettings.chooseOwn",
      defaultMessage: "Choose your own settings.",
    },
    recommendedBy: {
      id: "agents.aiSettings.recommendedBy",
      defaultMessage: "Recommended by {name}.",
    },
    useRecommended: {
      id: "agents.aiSettings.useRecommended",
      defaultMessage: "Use recommended settings.",
    },
    title: { id: "agents.aiSettings.title", defaultMessage: "AI setup" },
    setToTitle: {
      id: "agents.aiSettings.setToTitle",
      defaultMessage: "Set to {model} (recommended)",
    },
    setTo: {
      id: "agents.aiSettings.setTo",
      defaultMessage: "<lead>Set to</lead> {model} <tail>(recommended)</tail>",
    },
    automatic: {
      id: "agents.aiSettings.automatic",
      defaultMessage: "Automatic",
    },
    custom: { id: "agents.aiSettings.custom", defaultMessage: "Custom" },
  }),
);

const effortLabel = (effort: string) =>
  effort === "xhigh"
    ? t(txt.effortXhigh)
    : effort === "low"
      ? t(txt.effortLow)
      : effort === "medium"
        ? t(txt.effortMedium)
        : effort === "high"
          ? t(txt.effortHigh)
          : `${effort.charAt(0).toUpperCase()}${effort.slice(1)}`;

type Mark = ComponentType<{ size?: number | string }> | undefined;

/** Shared decorative mode/harness mark for settings and agent cards. */
export function AISettingsIcon({
  automatic,
  harnessIcon: HarnessIcon,
  compact = false,
}: {
  automatic: boolean;
  harnessIcon?: Mark;
  compact?: boolean;
}) {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return HarnessIcon ? (
    <span
      className={`inline-grid shrink-0 ${compact ? "size-4.5" : "size-5"} ${styles.mark}`}
      data-cycling={automatic && visible}
      aria-hidden="true"
    >
      <span className={styles.ai}>
        <SettingsAiIcon size={compact ? 18 : 20} />
      </span>
      <span className={styles.harness}>
        <HarnessIcon size={compact ? 18 : 20} />
      </span>
    </span>
  ) : (
    <SettingsAiIcon size={compact ? 18 : 20} aria-hidden="true" />
  );
}

/** What Automatic picked, with a plain explanation when it skipped a harness.
 * This sits inside a Select option, so it contains no interactive controls. */
export function UsesLine({
  icon: Icon,
  title,
  candidate,
  skipped,
}: Readonly<{
  icon: Mark;
  /** The harness's name, read with the value by assistive technology. */
  title: string;
  candidate: Pick<RecommendedCandidate, "label" | "effort">;
  /** The usual pick's harness, when it isn't set up here. */
  skipped?: string | undefined;
}>) {
  const value = `${candidate.label} · ${effortLabel(candidate.effort)}`;
  return (
    <span>
      <span className="text-caption text-subtle">
        {Icon && (
          <span className="inline-flex align-baseline" aria-hidden="true">
            <Icon size={12} />
          </span>
        )}
        <span className="sr-only">{title}:</span>{" "}
        <span title={value}>{value}</span>
      </span>
      {skipped && (
        <>
          {" "}
          <span className="mt-1 block text-body-sm">
            {t(txt.skipped, { skipped, model: candidate.label })}
          </span>
        </>
      )}
    </span>
  );
}

/** "Checking this computer…", held back a second so a quick check doesn't
 * flash it; until then a blank line as tall as the result. */
export function Checking() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span className="colmenis-uses-line inline-flex items-center">
      {shown ? t(txt.checking) : "\u00a0"}
    </span>
  );
}

/** A plugin's model route that Automatic runs on, in place of one model. */
export function RouteLine({
  icon: Icon,
  title,
  route,
}: Readonly<{ icon: Mark; title: string; route: ModelRoute }>) {
  const value = route.description
    ? `${route.label} · ${route.description}`
    : route.label;
  return (
    <span className="text-caption text-subtle">
      {Icon && (
        <span className="inline-flex align-baseline" aria-hidden="true">
          <Icon size={12} />
        </span>
      )}
      <span className="sr-only">{title}:</span>{" "}
      <span title={value}>{value}</span>
    </span>
  );
}

/** Keep pending/default status visible; settled model details belong in the
 * menu. `route` is the harness's Automatic model route, when a plugin offers
 * one: it picks each turn's model, with `resolved` as its fallback. */
export function runsOnDetails(
  type: Readonly<{ title: string; icon?: Mark }>,
  resolved: RecommendedCandidate | null | undefined,
  route?: ModelRoute,
) {
  if (route)
    return {
      modelName: route.label,
      model: <RouteLine icon={type.icon} title={type.title} route={route} />,
    };
  if (resolved === undefined) return { summary: <Checking /> };
  if (resolved) {
    return {
      modelName: resolved.label,
      model: (
        <UsesLine icon={type.icon} title={type.title} candidate={resolved} />
      ),
    };
  }
  return {
    summary: t(txt.noRecommended, { title: type.title }),
  };
}

export function AISettings({
  automatic,
  harnessIcon: HarnessIcon,
  modelName,
  model,
  summary,
  action,
  automaticHint,
  manualHint = t(txt.chooseOwn),
  disabled = false,
  onChange,
  children,
}: Readonly<{
  automatic: boolean;
  harnessIcon?: Mark;
  /** The selected model's display name; absent while it is being resolved. */
  modelName?: string | undefined;
  /** Settled model details shown in Automatic's menu option. */
  model?: ReactNode;
  /** Pending, unavailable or error status, kept visible in the closed row. */
  summary?: ReactNode;
  /** A next step after the summary, such as a link, outside its live region. */
  action?: ReactNode;
  /** What Automatic means, in its menu. */
  automaticHint?: string;
  manualHint?: string;
  disabled?: boolean;
  onChange(automatic: boolean): void;
  /** The custom rows, opened in place while Custom is selected. */
  children: ReactNode;
}>) {
  const { recommendedBy, description: configuredDescription } =
    recommendedSetup();
  const description =
    [
      recommendedBy && t(txt.recommendedBy, { name: recommendedBy }),
      automaticHint ?? configuredDescription,
    ]
      .filter(Boolean)
      .join(" ") || t(txt.useRecommended);
  return (
    <>
      <PreferenceRow
        icon={
          <AISettingsIcon automatic={automatic} harnessIcon={HarnessIcon} />
        }
        title={t(txt.title)}
        // One lasting live region, announced as it changes (from checking to
        // available); a link or button in `action` stays outside it.
        subtitle={
          <span className="grid min-w-0 gap-1">
            {automatic && modelName && (
              <span
                className="flex min-w-0 items-baseline gap-1"
                title={t(txt.setToTitle, { model: modelName })}
              >
                {rich(txt.setTo, {
                  lead: (chunks) => <span className="shrink-0">{chunks}</span>,
                  model: <span className="truncate">{modelName}</span>,
                  tail: (chunks) => <span className="shrink-0">{chunks}</span>,
                })}
              </span>
            )}
            <span
              role="status"
              className={automatic && summary ? undefined : "sr-only"}
            >
              {automatic && summary}
            </span>
            {automatic && action && <span>{action}</span>}
          </span>
        }
        trailing={(control) => (
          <Select
            describedBy={control["aria-describedby"]}
            label={t(txt.title)}
            variant="compact"
            align="end"
            value={automatic ? "automatic" : "manual"}
            disabled={disabled}
            groups={[
              {
                label: "",
                options: [
                  {
                    value: "automatic",
                    label: t(txt.automatic),
                    description: (
                      <span className="grid gap-1.5 text-caption">
                        {description && (
                          <span className="text-body-sm">{description}</span>
                        )}
                        {model && (
                          <>
                            {" "}
                            <span className="text-subtle">{model}</span>
                          </>
                        )}
                      </span>
                    ),
                  },
                  {
                    value: "manual",
                    label: t(txt.custom),
                    description: manualHint,
                  },
                ],
              },
            ]}
            onValueChange={(value) => onChange(value === "automatic")}
          />
        )}
      />
      <SettingsGroupExpand open={!automatic}>{children}</SettingsGroupExpand>
    </>
  );
}
