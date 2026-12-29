import { useState, useSyncExternalStore } from "react";
import type { PageNavigation } from "../features/navigation/service";
import type { Agents } from "../features/agents/service";
import { AgentDefaults } from "../bundled/agents/AgentDefaults";
import { AgentEnvironment } from "../bundled/agents/AgentEnvironment";
import { BaseInstructions } from "../features/agents/BaseInstructions";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";

import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { SwitchPreferenceRow } from "../shared/design-system/ui/SwitchPreferenceRow";
import { ToastNotice } from "../shared/design-system/ui/Toast";
import { Button } from "../shared/design-system/ui/Button";
import {
  setRememberAgentsPreference,
  useRememberAgentsPreference,
} from "../features/messages/mention-preferences";
import { isTauri } from "@tauri-apps/api/core";
import { isApplePlatform } from "../features/shortcuts/format";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { Select } from "../shared/design-system/ui/Select";
import { useActiveLocale } from "../i18n/locale";
import {
  keepAwakeDelays,
  retryKeepAwake,
  setKeepAwakePreference,
  useKeepAwakeApplyError,
  useKeepAwakePreference,
  type KeepAwake,
} from "../features/agents/keep-awake";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsAgentsOff: { id: "settings.agents.off", defaultMessage: "Off" },
    settingsAgentsAuto: {
      id: "settings.agents.auto",
      defaultMessage: "While agents work",
    },
    settingsAgentsOn: { id: "settings.agents.on", defaultMessage: "Always" },
    settingsAgentsMinutes: {
      id: "settings.agents.minutes",
      defaultMessage: "{minutes, plural, one {# minute} other {# minutes}}",
    },
    settingsAgentsHours: {
      id: "settings.agents.hours",
      defaultMessage: "{hours, plural, one {# hour} other {# hours}}",
    },
    settingsAgentsTitle: {
      id: "settings.agents.title",
      defaultMessage: "Agent setup",
    },
    settingsAgentsBehavior: {
      id: "settings.agents.behavior",
      defaultMessage: "Agent behavior",
    },
    settingsAgentsRemember: {
      id: "settings.agents.remember",
      defaultMessage: "Remember mentioned agents",
    },
    settingsAgentsRememberDescription: {
      id: "settings.agents.rememberDescription",
      defaultMessage:
        "Keep the same agents selected for your next message in this channel or thread.",
    },
    settingsAgentsAwake: {
      id: "settings.agents.awake",
      defaultMessage: "Keep this Mac awake",
    },
    settingsAgentsAwakeDescription: {
      id: "settings.agents.awakeDescription",
      defaultMessage:
        "So agents can keep answering. Closing the lid still puts it to sleep.",
    },
    settingsAgentsStayAwake: {
      id: "settings.agents.stayAwake",
      defaultMessage: "Stay awake after agents finish",
    },
    settingsAgentsPreferenceUnsaved: {
      id: "settings.agents.preferenceUnsaved",
      defaultMessage: "Agent preference wasn’t saved",
    },
    settingsAgentsRetryRemember: {
      id: "settings.agents.retryRemember",
      defaultMessage: "Retry saving mentioned agents",
    },
    settingsAgentsTryAgain: {
      id: "settings.agents.tryAgain",
      defaultMessage: "Try again",
    },
    settingsAgentsAwakeUnsaved: {
      id: "settings.agents.awakeUnsaved",
      defaultMessage: "Keep-awake setting wasn’t saved",
    },
  }),
);

const keepAwakeModes = () =>
  [
    {
      value: "off",
      label: activeIntl().formatMessage(messages.settingsAgentsOff),
    },
    {
      value: "auto",
      label: activeIntl().formatMessage(messages.settingsAgentsAuto),
    },
    {
      value: "on",
      label: activeIntl().formatMessage(messages.settingsAgentsOn),
    },
  ] as const;
const delayLabel = (minutes: number) =>
  minutes < 60
    ? activeIntl().formatMessage(messages.settingsAgentsMinutes, { minutes })
    : activeIntl().formatMessage(messages.settingsAgentsHours, {
        hours: minutes / 60,
      });
const noSubscribe = () => () => {};

export function AgentSettings({
  agents,
  active = true,
  navigation,
  onProvider,
  sectionPlugins,
  keepAwakeAvailable = isTauri() && isApplePlatform(navigator.platform),
}: {
  agents?: Agents | undefined;
  active?: boolean;
  navigation?: PageNavigation | undefined;
  onProvider?: ((provider?: string) => void) | undefined;
  /** The names of the plugins that can replace a base instruction section. */
  sectionPlugins?: ((section: string) => readonly string[]) | undefined;
  /** Only the macOS app can keep the computer awake. */
  keepAwakeAvailable?: boolean;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const activeAgents = active ? agents : undefined;
  const mayRestart = useSyncExternalStore(
    activeAgents?.subscribe ?? noSubscribe,
    () => {
      if (!activeAgents) return false;
      const types = activeAgents.types();
      return activeAgents
        .snapshot()
        .running.some((agent) =>
          types
            .find((type) => type.key === agent.type)
            ?.mayRestartForBaseInstructions?.(agent),
        );
    },
  );
  const rememberAgents = useRememberAgentsPreference();
  const keepAwake = useKeepAwakePreference();
  const keepAwakeApplyError = useKeepAwakeApplyError();
  const [mentionError, setMentionError] = useState<string | null>(null);
  const [keepAwakeError, setKeepAwakeError] = useState<string | null>(null);
  const changeRememberAgents = (enabled: boolean) =>
    setMentionError(setRememberAgentsPreference(enabled));
  const changeKeepAwake = (change: Partial<KeepAwake>) =>
    setKeepAwakeError(setKeepAwakePreference({ ...keepAwake, ...change }));
  return (
    <section aria-labelledby="agent-settings-title">
      <Header
        id="agent-settings-title"
        title={intl.formatMessage(messages.settingsAgentsTitle)}
      />
      {agents && active && (
        <AgentDefaults
          agents={agents}
          navigation={navigation}
          onProvider={onProvider}
        />
      )}
      {/* Mounted while the section is hidden, so a save that settles after
          leaving it keeps its error and value. */}
      {agents && <AgentEnvironment />}
      <div className="mt-section-gap">
        <InlineHeader
          title={intl.formatMessage(messages.settingsAgentsBehavior)}
        />
        <SettingsGroup>
          <SwitchPreferenceRow
            label={intl.formatMessage(messages.settingsAgentsRemember)}
            description={intl.formatMessage(
              messages.settingsAgentsRememberDescription,
            )}
            checked={rememberAgents}
            onCheckedChange={changeRememberAgents}
          />
          {keepAwakeAvailable && (
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAgentsAwake)}
              subtitle={intl.formatMessage(
                messages.settingsAgentsAwakeDescription,
              )}
              trailing={
                <Select
                  label={intl.formatMessage(messages.settingsAgentsAwake)}
                  variant="compact"
                  value={keepAwake.mode}
                  groups={[{ label: "", options: keepAwakeModes() }]}
                  onValueChange={(mode) =>
                    changeKeepAwake({ mode: mode as KeepAwake["mode"] })
                  }
                />
              }
            />
          )}
          {keepAwakeAvailable && keepAwake.mode === "auto" && (
            <PreferenceRow
              title={intl.formatMessage(messages.settingsAgentsStayAwake)}
              trailing={
                <Select
                  label={intl.formatMessage(messages.settingsAgentsStayAwake)}
                  variant="compact"
                  value={String(keepAwake.after)}
                  groups={[
                    {
                      label: "",
                      options: keepAwakeDelays.map((minutes) => ({
                        value: String(minutes),
                        label: delayLabel(minutes),
                      })),
                    },
                  ]}
                  onValueChange={(after) =>
                    changeKeepAwake({ after: Number(after) })
                  }
                />
              }
            />
          )}
        </SettingsGroup>
      </div>
      {agents && (
        <BaseInstructions
          store={agents.storage}
          replacedBy={sectionPlugins}
          mayRestart={mayRestart}
        />
      )}
      {active && mentionError && (
        <ToastNotice
          title={intl.formatMessage(messages.settingsAgentsPreferenceUnsaved)}
          description={mentionError}
        >
          <Button
            type="button"
            size="sm"
            onClick={() => changeRememberAgents(rememberAgents)}
          >
            {intl.formatMessage(messages.settingsAgentsRetryRemember)}
          </Button>
        </ToastNotice>
      )}
      {/* One notice at a time; whether the Mac sleeps matters more than
          whether the choice outlives a restart. */}
      {active &&
        (keepAwakeAvailable && keepAwakeApplyError ? (
          <ToastNotice title={keepAwakeApplyError}>
            <Button type="button" size="sm" onClick={retryKeepAwake}>
              {intl.formatMessage(messages.settingsAgentsTryAgain)}
            </Button>
          </ToastNotice>
        ) : (
          keepAwakeError && (
            <ToastNotice
              title={intl.formatMessage(messages.settingsAgentsAwakeUnsaved)}
              description={keepAwakeError}
            >
              <Button
                type="button"
                size="sm"
                onClick={() => changeKeepAwake(keepAwake)}
              >
                {intl.formatMessage(messages.settingsAgentsTryAgain)}
              </Button>
            </ToastNotice>
          )
        ))}
    </section>
  );
}
