import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl, activeRichIntl } from "../../../i18n/intl";
import { AgentInstructions } from "../../../features/agents/AgentInstructions";
import { ModelFamilyMenu } from "../../../features/agents/ModelFamilyMenu";
import type { AgentCreateProps } from "../../../features/agents/service";
import { focusWithKeyboard } from "../../../shared/design-system/useKeyboardFocusVisibility";
import { Button } from "../../../shared/design-system/ui/Button";
import { Select } from "../../../shared/design-system/ui/Select";
import { SettingsGroup } from "../../../shared/design-system/ui/SettingsGroup";
import inlineStyles from "../../../shared/InlineReference.module.css";
import {
  type AgentClient,
  MAX_INSTRUCTIONS_LENGTH,
  type RemoteAgentModelCatalog,
  validInstructions,
} from "../agents/client";
import { formatNumber } from "../../../i18n/format";
import { oauthTarget } from "../oauth/browser";
import { sessionSite, type BuilderlabSession } from "../session";
import { SignInAction } from "./SignInAction";
import { effortLabel, modelChoice } from "./models";

const messages = plain(
  defineMessages({
    invalidChoice: {
      id: "builderlabAgents.create.invalidChoice",
      defaultMessage:
        "Choose a model and thinking level and check the instructions.",
    },
    loadFailed: {
      id: "builderlabAgents.create.loadFailed",
      defaultMessage: "Could not load models.",
    },
    model: { id: "builderlabAgents.create.model", defaultMessage: "Model" },
    chooseModel: {
      id: "builderlabAgents.create.chooseModel",
      defaultMessage: "Choose a model",
    },
    thinking: {
      id: "builderlabAgents.create.thinking",
      defaultMessage: "Thinking",
    },
    chooseThinking: {
      id: "builderlabAgents.create.chooseThinking",
      defaultMessage: "Choose thinking",
    },
    account: {
      id: "builderlabAgents.create.account",
      defaultMessage:
        "Runs on your Builderlab account. Usage and billing are at <link>{address}</link>.",
    },
    wrongAccount: {
      id: "builderlabAgents.create.wrongAccount",
      defaultMessage:
        "These choices belong to another Builderlab account. Choose a model and thinking level again.",
    },
    noModels: {
      id: "builderlabAgents.create.noModels",
      defaultMessage:
        "No models are available. Retry when the catalog is available.",
    },
    loadingModels: {
      id: "builderlabAgents.create.loadingModels",
      defaultMessage: "Loading models…",
    },
    retryModels: {
      id: "builderlabAgents.create.retryModels",
      defaultMessage: "Retry models",
    },
    limit: {
      id: "builderlabAgents.create.limit",
      defaultMessage: "Up to {max} characters.",
    },
  }),
);

export type CreationConfig = {
  instructions: string;
  modelId: string;
  reasoningEffort: string;
  subject?: string;
};
export const EMPTY_CREATION: CreationConfig = {
  instructions: "",
  modelId: "",
  reasoningEffort: "",
};

export function creationConfig(value: unknown): CreationConfig {
  const config = value as Partial<CreationConfig> | undefined;
  if (
    !config ||
    !validInstructions(config.instructions) ||
    typeof config.modelId !== "string" ||
    !config.modelId.trim() ||
    typeof config.reasoningEffort !== "string" ||
    !config.reasoningEffort.trim() ||
    typeof config.subject !== "string"
  )
    throw new Error(activeIntl().formatMessage(messages.invalidChoice));
  return config as CreationConfig;
}

export function createCreationAction(session: BuilderlabSession) {
  return function CreationAction({ disabled }: { disabled: boolean }) {
    return <SignInAction session={session} disabled={disabled} />;
  };
}

export function createCreationFields(
  client: AgentClient,
  session: BuilderlabSession,
) {
  function CreateConfiguration({
    config,
    onChange,
    disabled,
    harnessControl,
    onReadyChange,
  }: AgentCreateProps & {
    harnessControl: ReactNode;
    onReadyChange?: (ready: boolean) => void;
  }) {
    const intl = activeIntl();
    const draft = config as CreationConfig;
    const login = useSyncExternalStore(session.subscribe, session.snapshot);
    const [catalog, setCatalog] = useState<
      RemoteAgentModelCatalog & { login: typeof login }
    >();
    const loaded = catalog?.login === login ? catalog : undefined;
    const models = loaded?.models;
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    const controls = useRef<HTMLDivElement>(null);
    // The account's own site: its Builderlab server's, deployment path kept.
    // oauthTarget validates the build's as the server creation signs in to.
    oauthTarget();
    const portal = new URL(sessionSite(session));
    // biome-ignore lint/correctness/useExhaustiveDependencies: revision retries catalog loading without changing the draft.
    useEffect(() => {
      if (login.status !== "signed-in") return;
      const controller = new AbortController();
      setCatalog(undefined);
      setError("");
      void client.modelCatalog(controller.signal).then(
        (next) => {
          if (!controller.signal.aborted) setCatalog({ ...next, login });
        },
        (reason) => {
          if (!controller.signal.aborted)
            setError(
              reason instanceof Error
                ? reason.message
                : intl.formatMessage(messages.loadFailed),
            );
        },
      );
      return () => controller.abort();
    }, [client, login, revision]);
    const suggestion = useRef<CreationConfig>(undefined);
    // biome-ignore lint/correctness/useExhaustiveDependencies: each loaded catalog suggests once; later draft edits are the person's.
    useEffect(() => {
      if (!loaded || !login.account) return;
      const last = suggestion.current;
      const suggested =
        draft.modelId === last?.modelId &&
        draft.reasoningEffort === last.reasoningEffort &&
        draft.subject === last.subject;
      const blank = !draft.modelId && !draft.reasoningEffort;
      // Only blank or still-suggested choices follow a newly loaded catalog.
      if (!suggested && !(blank && loaded.recommended)) return;
      const next = {
        ...draft,
        modelId: "",
        reasoningEffort: "",
        ...loaded.recommended,
        subject: login.account.subject,
      };
      suggestion.current = next;
      onChange(next, { suggested: true });
    }, [catalog]);
    const signedIn = login.status === "signed-in";
    const choicesDisabled = disabled || !signedIn || !models?.length;
    const model = models?.find((choice) => choice.id === draft.modelId);
    const supported = !!model?.supportedReasoningEfforts.includes(
      draft.reasoningEffort,
    );
    const wrongAccount =
      draft.subject && draft.subject !== login.account?.subject;
    const ready =
      login.status === "signed-in" &&
      !login.checking &&
      !!model &&
      supported &&
      draft.subject === login.account?.subject &&
      validInstructions(draft.instructions);
    useLayoutEffect(() => {
      onReadyChange?.(ready);
    }, [onReadyChange, ready]);
    return (
      <div ref={controls} className="grid gap-4">
        {login.status === "signed-in" && !!models?.length && (
          <input
            className="sr-only"
            name="builderlab-model"
            value={model ? draft.modelId : ""}
            required
            disabled={disabled}
            tabIndex={-1}
            aria-hidden="true"
            onChange={() => {}}
            onFocus={() => {
              const trigger =
                controls.current?.querySelector<HTMLButtonElement>(
                  'button[aria-haspopup="menu"]',
                );
              if (trigger) focusWithKeyboard(trigger);
            }}
          />
        )}
        <SettingsGroup>
          {harnessControl}
          <ModelFamilyMenu
            label={intl.formatMessage(messages.model)}
            align="end"
            selected={
              model
                ? modelChoice(model)
                : { id: "", label: intl.formatMessage(messages.chooseModel) }
            }
            models={(models ?? []).map(modelChoice)}
            disabled={choicesDisabled}
            onChange={(modelId) => {
              suggestion.current = undefined;
              onChange({
                ...draft,
                modelId,
                reasoningEffort: "",
                subject: login.account?.subject,
              });
            }}
          />
          <Select
            label={intl.formatMessage(messages.thinking)}
            variant="preference"
            align="end"
            name="builderlab-effort"
            required
            value={supported ? draft.reasoningEffort : ""}
            placeholder={intl.formatMessage(messages.chooseThinking)}
            disabled={choicesDisabled || !model || !!wrongAccount}
            groups={[
              {
                label: "",
                options: (model?.supportedReasoningEfforts ?? []).map(
                  (value) => ({ value, label: effortLabel(value) }),
                ),
              },
            ]}
            onValueChange={(reasoningEffort) => {
              suggestion.current = undefined;
              onChange({ ...draft, reasoningEffort });
            }}
          />
        </SettingsGroup>
        <p className="m-0 text-body-sm text-secondary">
          {activeRichIntl().formatMessage(messages.account, {
            address: `${portal.host}${portal.pathname.replace(/\/$/, "")}`,
            link: (address: ReactNode[]) => (
              <a
                key="portal"
                className={inlineStyles.link}
                href={portal.href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {address}
              </a>
            ),
          })}
        </p>
        {signedIn && wrongAccount && (
          <p role="status" className="m-0 text-body-sm text-secondary">
            {intl.formatMessage(messages.wrongAccount)}
          </p>
        )}
        {signedIn && !models?.length && (
          <p
            role={error ? "alert" : "status"}
            className={`m-0 text-body-sm ${error ? "text-danger" : "text-secondary"}`}
          >
            {models
              ? intl.formatMessage(messages.noModels)
              : error || intl.formatMessage(messages.loadingModels)}
          </p>
        )}
        {login.status === "signed-in" && (error || models?.length === 0) && (
          <div>
            <Button
              disabled={disabled}
              onClick={() => setRevision((value) => value + 1)}
            >
              {intl.formatMessage(messages.retryModels)}
            </Button>
          </div>
        )}
      </div>
    );
  }

  function Create({ config, onChange, disabled }: AgentCreateProps) {
    const intl = activeIntl();
    const draft = config as CreationConfig;
    return (
      <AgentInstructions
        creation
        description={intl.formatMessage(messages.limit, {
          max: formatNumber(MAX_INSTRUCTIONS_LENGTH),
        })}
        value={draft.instructions}
        disabled={disabled}
        onChange={(instructions) => onChange({ ...draft, instructions })}
      />
    );
  }

  return { Create, CreateConfiguration };
}
