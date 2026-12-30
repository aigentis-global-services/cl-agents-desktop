import { useState, useSyncExternalStore } from "react";
import { SettingsSectionLink } from "../features/navigation/SettingsSectionLink";
import type { SpeechService } from "../features/speech/service";
import { useDictation } from "../features/speech/use-dictation";
import { OwnedContribution } from "../plugins/OwnedContribution";
import { Button } from "../shared/design-system/ui/Button";
import { Field } from "../shared/design-system/ui/Field";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";
import { Radio, RadioGroup } from "../shared/design-system/ui/RadioGroup";
import { useActiveLocale } from "../i18n/locale";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsSpeechTitle: {
      id: "settings.speech.title",
      defaultMessage: "Speech to text",
    },
    settingsSpeechSubtitle: {
      id: "settings.speech.subtitle",
      defaultMessage:
        "Features that listen turn what you say into text with this provider. It receives the audio while you speak.",
    },
    settingsSpeechNoProvider: {
      id: "settings.speech.noProvider",
      defaultMessage:
        "No speech provider is available on this device. Turn one on in",
    },
    settingsSpeechManagePlugins: {
      id: "settings.speech.managePlugins",
      defaultMessage: "Manage plugins",
    },
    settingsSpeechProvider: {
      id: "settings.speech.provider",
      defaultMessage: "Speech provider",
    },
    settingsSpeechSettingsUnavailable: {
      id: "settings.speech.settingsUnavailable",
      defaultMessage:
        "{label} settings are unavailable. You can turn its plugin off in",
    },
    settingsSpeechTryIt: {
      id: "settings.speech.tryIt",
      defaultMessage: "Try it",
    },
    settingsSpeechStop: { id: "settings.speech.stop", defaultMessage: "Stop" },
    settingsSpeechStart: {
      id: "settings.speech.start",
      defaultMessage: "Start listening",
    },
    settingsSpeechSelectCommunity: {
      id: "settings.speech.selectCommunity",
      defaultMessage:
        "Select a community to try speech to text. It bills that community.",
    },
    settingsSpeechListening: {
      id: "settings.speech.listening",
      defaultMessage: "Listening…",
    },
    settingsSpeechStarting: {
      id: "settings.speech.starting",
      defaultMessage: "Starting…",
    },
  }),
);

/** Chooses the provider that turns speech into text on this device, shows
 * its settings, and lets the person try it. Providers are plugins. */
export function SpeechSettings({
  speech,
  community,
  active,
  onSection,
}: {
  speech: Pick<
    SpeechService,
    | "backend"
    | "status"
    | "subscribe"
    | "setBackend"
    | "providers"
    | "statusOf"
    | "listen"
  >;
  /** The selected community's relay URL, which a try bills. */
  community?: string | undefined;
  active(): boolean;
  onSection?: ((section: string) => void) | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const backend = useSyncExternalStore(
    speech.subscribe,
    speech.backend,
    speech.backend,
  );
  const status = useSyncExternalStore(
    speech.subscribe,
    speech.status,
    speech.status,
  );
  const providers = useSyncExternalStore(
    speech.subscribe,
    speech.providers,
    speech.providers,
  );
  const shown = providers.find((provider) => provider.key === backend);
  const choose = (key: string) => {
    if (active()) speech.setBackend(key);
  };
  const [heard, setHeard] = useState("");
  const [problem, setProblem] = useState("");
  const dictation = useDictation(speech, {
    onText: setHeard,
    onEnd: setHeard,
    onError: (_, message) => setProblem(message),
  });
  const listening = dictation.state !== "idle";
  const tryIt = () => {
    if (!active()) return;
    if (listening) return dictation.stop();
    setHeard("");
    setProblem("");
    dictation.start(community ? { community } : {});
  };
  return (
    <section tabIndex={-1} aria-labelledby="speech-settings-title">
      <Header
        id="speech-settings-title"
        title={intl.formatMessage(messages.settingsSpeechTitle)}
        subtitle={intl.formatMessage(messages.settingsSpeechSubtitle)}
      />
      {providers.length === 0 ? (
        <p role="status" className="mt-4 text-body-sm text-secondary">
          {intl.formatMessage(messages.settingsSpeechNoProvider)}{" "}
          <SettingsSectionLink section="plugins" open={onSection}>
            {intl.formatMessage(messages.settingsSpeechManagePlugins)}
          </SettingsSectionLink>
          .
        </p>
      ) : (
        <div
          data-colmenis-ui=""
          className="mt-section-gap flex flex-col items-start gap-section-gap"
        >
          <div className="w-full max-w-md">
            <InlineHeader
              title={intl.formatMessage(messages.settingsSpeechProvider)}
            />
            <Field
              label={intl.formatMessage(messages.settingsSpeechProvider)}
              labelVisibility="hidden"
              nativeLabel={false}
            >
              <RadioGroup
                aria-label={intl.formatMessage(messages.settingsSpeechProvider)}
                value={backend ?? ""}
                onValueChange={choose}
                // The listen keeps its provider, so the choice waits for Stop.
                disabled={listening}
              >
                {providers.map((provider) => (
                  <Radio
                    key={provider.key}
                    value={provider.key}
                    variant="card"
                    label={provider.label}
                    description={provider.description}
                  />
                ))}
              </RadioGroup>
            </Field>
          </div>
          {shown?.Settings && (
            <div className="w-full">
              <InlineHeader title={shown.label} />
              <OwnedContribution
                entry={shown}
                registry={{ snapshot: () => providers }}
                fallback={
                  <p role="alert" className="text-body-sm text-secondary">
                    {intl.formatMessage(
                      messages.settingsSpeechSettingsUnavailable,
                      { label: shown.label },
                    )}{" "}
                    <SettingsSectionLink section="plugins" open={onSection}>
                      {intl.formatMessage(messages.settingsSpeechManagePlugins)}
                    </SettingsSectionLink>
                    .
                  </p>
                }
              >
                {(entry, owned) => {
                  const Settings = entry.Settings;
                  return (
                    Settings && <Settings active={() => active() && owned()} />
                  );
                }}
              </OwnedContribution>
            </div>
          )}
          <div className="flex w-full max-w-md flex-col items-start gap-2">
            <InlineHeader
              title={intl.formatMessage(messages.settingsSpeechTryIt)}
            />
            <Button
              variant="outline"
              disabled={
                !listening &&
                (status === "unavailable" ||
                  status === "needs-setup" ||
                  !community)
              }
              onClick={tryIt}
            >
              {listening
                ? intl.formatMessage(messages.settingsSpeechStop)
                : intl.formatMessage(messages.settingsSpeechStart)}
            </Button>
            {!community && (
              <p className="m-0 text-body-sm text-secondary">
                {intl.formatMessage(messages.settingsSpeechSelectCommunity)}
              </p>
            )}
            {(heard || listening) && (
              <p role="status" aria-live="polite" className="m-0 text-body-sm">
                {heard ||
                  (dictation.state === "listening"
                    ? intl.formatMessage(messages.settingsSpeechListening)
                    : intl.formatMessage(messages.settingsSpeechStarting))}
              </p>
            )}
            {problem && (
              <p role="alert" className="m-0 text-body-sm text-danger">
                {problem}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
