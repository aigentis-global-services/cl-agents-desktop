import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { localAgentsEnabled } from "../../features/agents/local-agents";
import type {
  Agents,
  RegisteredAgentType,
} from "../../features/agents/service";
import {
  ContributionBoundary,
  contributionKey,
} from "../../features/conversation/ContributionBoundary";
import { CircleNotchIcon } from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { ProviderDialog } from "./ProviderDialog";
import type { PageNavigation } from "../../features/navigation/service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "../../features/agents/text";

const txt = plain(
  defineMessages({
    title: { id: "agents.defaults.title", defaultMessage: "Harness defaults" },
    unavailableAria: {
      id: "agents.defaults.unavailableAria",
      defaultMessage: "{name}, unavailable",
    },
    unavailable: {
      id: "agents.defaults.unavailable",
      defaultMessage: "Unavailable",
    },
    setUp: { id: "agents.defaults.setUp", defaultMessage: "Set up {name}" },
    model: { id: "agents.defaults.model", defaultMessage: "Default model" },
    checking: { id: "agents.defaults.checking", defaultMessage: "Checking…" },
    edit: { id: "agents.defaults.edit", defaultMessage: "Edit configuration" },
  }),
);

const NONE: readonly never[] = [];

export function AgentDefaults({
  agents,
  navigation,
  onProvider,
}: {
  agents: Agents;
  navigation?: PageNavigation | undefined;
  onProvider?: ((provider?: string) => void) | undefined;
}) {
  const types = useSyncExternalStore(
    agents.subscribe,
    agents.types,
    agents.types,
  );
  // While the build doesn't create local agents, a local harness that isn't
  // installed hides its setup; installed ones and those an existing agent uses
  // keep their row, so those agents stay signed in.
  const agentRows = useSyncExternalStore(
    agents.subscribe,
    () => (localAgentsEnabled() ? NONE : agents.snapshot().agents),
    () => NONE,
  );
  const inUse = useMemo(
    () => new Set(agentRows.map((agent) => agent.type)),
    [agentRows],
  );
  useEffect(() => {
    for (const { provider } of types) {
      if (!provider) continue;
      try {
        void Promise.resolve(provider.check()).catch(() => {});
      } catch {
        // A failed contribution must not block the other providers.
      }
    }
  }, [types]);
  return (
    <div className="mt-section-gap">
      <InlineHeader title={t(txt.title)} />
      <SettingsGroup>
        {types.map((type) => {
          if (!type.provider) return null;
          const fallback = (
            <PreferenceRow
              title={type.title}
              trailing={
                <Button
                  size="sm"
                  disabled
                  aria-label={t(txt.unavailableAria, { name: type.title })}
                >
                  {t(txt.unavailable)}
                </Button>
              }
            />
          );
          return (
            <ContributionBoundary
              key={contributionKey(type)}
              fallback={fallback}
            >
              <ProviderDefaults
                type={type}
                provider={type.provider}
                inUse={inUse.has(type.key)}
                navigation={navigation}
                onProvider={onProvider}
              />
            </ContributionBoundary>
          );
        })}
      </SettingsGroup>
    </div>
  );
}

function ProviderDefaults({
  type,
  provider,
  inUse,
  navigation,
  onProvider,
}: {
  type: RegisteredAgentType;
  provider: NonNullable<RegisteredAgentType["provider"]>;
  inUse: boolean;
  navigation?: PageNavigation | undefined;
  onProvider?: ((provider?: string) => void) | undefined;
}) {
  const state = useSyncExternalStore(
    provider.subscribe,
    provider.snapshot,
    provider.snapshot,
  );
  const [localOpen, setLocalOpen] = useState(false);
  const routed = navigation?.target.kind === "settings" && !!onProvider;
  const open = routed
    ? navigation.target.kind === "settings" &&
      navigation.target.provider === type.key
    : localOpen;
  const setOpen = (open: boolean) => {
    if (!routed) setLocalOpen(open);
    else if (!navigation.signal.aborted)
      onProvider(open ? type.key : undefined);
  };
  const focusTarget = useRef<HTMLElement>(null);
  const checking = state.readiness === "checking";
  const statusOnly =
    state.readiness === "attention" && state.attentionLabel === null;
  // A recheck must not unmount the focused inline defaults control.
  const [settledReadiness, setSettledReadiness] = useState(state.readiness);
  if (!checking && settledReadiness !== state.readiness) {
    setSettledReadiness(state.readiness);
  }
  const label =
    state.readiness === "attention"
      ? (state.attentionLabel ?? t(txt.setUp, { name: type.title }))
      : type.title;
  const Icon = type.icon;
  const notInstalled =
    !localAgentsEnabled() &&
    !type.remote &&
    !inUse &&
    state.readiness === "attention";
  const DefaultControl = provider.DefaultControl;
  const select = () => {
    if (state.readiness === "attention" && provider.attentionAction) {
      try {
        provider.attentionAction();
        return;
      } catch {
        // Fall back to the provider's recovery guidance.
      }
    }
    setOpen(true);
  };
  if (notInstalled) return null;
  return (
    <>
      <PreferenceRow
        title={type.title}
        icon={Icon && <Icon size={20} />}
        subtitle={
          statusOnly ? (
            <span
              ref={(node) => {
                focusTarget.current = node;
              }}
              tabIndex={-1}
            >
              {state.attentionDescription}
            </span>
          ) : state.readiness === "attention" ? (
            state.attentionDescription
          ) : undefined
        }
        trailing={(description) => {
          if (statusOnly) return null;
          return (checking ? settledReadiness : state.readiness) === "ready" &&
            DefaultControl ? (
            <div
              ref={(node) => {
                if (node) focusTarget.current = node.querySelector("button");
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="text-body-sm text-subtle">{t(txt.model)}</span>
              <DefaultControl
                onConfigure={() => {
                  setOpen(true);
                }}
              />
            </div>
          ) : (
            <Button
              ref={(node) => {
                focusTarget.current = node;
              }}
              size="sm"
              aria-label={`${label}, ${state.readiness}`}
              aria-describedby={description["aria-describedby"]}
              aria-busy={checking || undefined}
              disabled={checking}
              onClick={select}
            >
              {checking && (
                <CircleNotchIcon
                  size={17}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              )}
              {checking
                ? t(txt.checking)
                : state.readiness === "attention"
                  ? label
                  : t(txt.edit)}
            </Button>
          );
        }}
      />
      {open && (
        <ProviderDialog
          type={type}
          finalFocus={focusTarget}
          visit={routed}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
