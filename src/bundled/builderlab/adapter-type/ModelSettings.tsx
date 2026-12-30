import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";
import { AgentSaveButton } from "../../../features/agents/AgentSaveButton";
import { ModelFamilyMenu } from "../../../features/agents/ModelFamilyMenu";
import { BuilderlabLogoIcon } from "../../../shared/design-system/icons";
import { formatNumber } from "../../../i18n/format";
import { Button } from "../../../shared/design-system/ui/Button";
import { Field } from "../../../shared/design-system/ui/Field";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { PreferenceRow } from "../../../shared/design-system/ui/PreferenceRow";
import { Select } from "../../../shared/design-system/ui/Select";
import { SettingsGroup } from "../../../shared/design-system/ui/SettingsGroup";
import { Textarea } from "../../../shared/design-system/ui/Textarea";
import { useToastNotification } from "../../../shared/design-system/ui/Toast";
import {
  MAX_INSTRUCTIONS_LENGTH,
  validInstructions,
  type AgentClient,
  type RemoteAgent,
  type RemoteAgentModel,
} from "../agents/client";
import type { BuilderlabSession } from "../session";
import { AccountRecoverySheet, SettingsErrorSheet } from "./SignInFooter";
import { SignInAction } from "./SignInAction";
import { effortLabel, modelChoice } from "./models";

const messages = plain(
  defineMessages({
    setupRequired: {
      id: "modelSettings.status.setupRequired",
      defaultMessage: "Choose a model and thinking level to finish setup.",
    },
    modelUnavailable: {
      id: "modelSettings.status.modelUnavailable",
      defaultMessage:
        "The saved model is no longer available. Choose another model and thinking level.",
    },
    effortUnsupported: {
      id: "modelSettings.status.effortUnsupported",
      defaultMessage:
        "The saved thinking level is no longer supported. Choose a supported level.",
    },
    unknownStatus: {
      id: "modelSettings.status.unknown",
      defaultMessage:
        "The server has not confirmed the saved model selection. Choose a model and thinking level.",
    },
    loadFailed: {
      id: "modelSettings.loadFailed",
      defaultMessage: "Could not load model settings.",
    },
    accountMismatch: {
      id: "modelSettings.accountMismatch",
      defaultMessage:
        "Sign in to the Builderlab account that loaded these settings.",
    },
    activeOnly: {
      id: "builderlabAgents.settings.activeOnly",
      defaultMessage: "Only Active agents can have their settings edited.",
    },
    notFound: {
      id: "builderlabAgents.access.notFound",
      defaultMessage: "Agent not found in this Builderlab account.",
    },
    saved: {
      id: "modelSettings.saved",
      defaultMessage: "Model preferences saved",
    },
    stillLoading: {
      id: "modelSettings.stillLoading",
      defaultMessage: "Still loading…",
    },
    loadingModels: {
      id: "modelSettings.loadingModels",
      defaultMessage: "Loading models…",
    },
    loadingSettings: {
      id: "modelSettings.loadingSettings",
      defaultMessage: "Loading settings…",
    },
    slowModels: {
      id: "modelSettings.slowModels",
      defaultMessage: "Models are taking longer to load.",
    },
    slowSettings: {
      id: "modelSettings.slowSettings",
      defaultMessage: "Settings are taking longer to load.",
    },
    retryModels: {
      id: "modelSettings.retryModels",
      defaultMessage: "Retry models",
    },
    retry: { id: "modelSettings.retry", defaultMessage: "Retry" },
    tryAgain: { id: "modelSettings.tryAgain", defaultMessage: "Try again" },
    loadSettingsFailed: {
      id: "modelSettings.error.loadSettings",
      defaultMessage: "Couldn’t load settings",
    },
    saveFailed: {
      id: "modelSettings.error.save",
      defaultMessage: "Couldn’t save changes",
    },
    loadModelsFailed: {
      id: "modelSettings.error.loadModels",
      defaultMessage: "Couldn’t load models",
    },
    savedModel: {
      id: "modelSettings.savedModel",
      defaultMessage: "Saved model: {name}.",
    },
    savedThinking: {
      id: "modelSettings.savedThinking",
      defaultMessage: "Saved thinking: {name}.",
    },
    harness: { id: "modelSettings.harness", defaultMessage: "Harness" },
    signInHint: {
      id: "modelSettings.signInHint",
      defaultMessage:
        "Sign in to edit settings. You can still message this agent.",
    },
    model: { id: "modelSettings.model", defaultMessage: "Model" },
    chooseModel: {
      id: "modelSettings.chooseModel",
      defaultMessage: "Choose a model",
    },
    thinking: { id: "modelSettings.thinking", defaultMessage: "Thinking" },
    chooseThinking: {
      id: "modelSettings.chooseThinking",
      defaultMessage: "Choose thinking",
    },
    noModels: {
      id: "modelSettings.noModels",
      defaultMessage:
        "No models are available. Retry when the catalog is available.",
    },
    instructions: {
      id: "modelSettings.instructions",
      defaultMessage: "Instructions",
    },
    limit: {
      id: "modelSettings.limit",
      defaultMessage: "Up to {max} characters.",
    },
    textOrEmpty: {
      id: "modelSettings.textOrEmpty",
      defaultMessage: "Use text or leave this empty.",
    },
  }),
);
const modelStatus = (status: string) => {
  const intl = activeIntl();
  switch (status) {
    case "setup-required":
      return intl.formatMessage(messages.setupRequired);
    case "model-unavailable":
      return intl.formatMessage(messages.modelUnavailable);
    case "effort-unsupported":
      return intl.formatMessage(messages.effortUnsupported);
    default:
      return intl.formatMessage(messages.unknownStatus);
  }
};
const message = (reason: unknown) =>
  reason instanceof Error
    ? reason.message
    : typeof reason === "string"
      ? reason
      : activeIntl().formatMessage(messages.loadFailed);
const accessDenied = (reason: unknown) =>
  reason instanceof Error && "status" in reason && reason.status === 403;

export function ModelSettings({
  client,
  session,
  settings,
  harnessControl,
  openIdentity,
}: {
  client: AgentClient;
  session: BuilderlabSession;
  openIdentity?: (() => void) | undefined;
  harnessControl?: (action: ReactNode) => ReactNode;
  settings:
    | { agent: RemoteAgent; subject: string; email?: string }
    | { pending: boolean; error: unknown; retry(): void };
}) {
  const intl = activeIntl();
  const login = useSyncExternalStore(session.subscribe, session.snapshot);
  const [retrySignIn, setRetrySignIn] = useState<
    "switching" | "waiting" | "ready"
  >();
  const reducedMotion = useReducedMotion();
  const signedIn = login.status === "signed-in";
  const waitingToRetry =
    retrySignIn === "switching" || retrySignIn === "waiting";
  useEffect(() => {
    // Account sign-out may finish asynchronously; only its published state
    // starts the browser account-switch wait.
    if (retrySignIn === "switching") {
      if (login.status === "signed-out") setRetrySignIn("waiting");
      return;
    }
    if (signedIn) {
      setRetrySignIn(undefined);
      return;
    }
    if (retrySignIn !== "waiting") return;
    const timer = setTimeout(() => setRetrySignIn("ready"), 3000);
    return () => clearTimeout(timer);
  }, [login.status, signedIn, retrySignIn]);
  const agent = "agent" in settings ? settings.agent : undefined;
  const subject = "subject" in settings ? settings.subject : undefined;
  const mismatch =
    signedIn && subject !== undefined && login.account?.subject !== subject;
  const email = mismatch && "email" in settings ? settings.email : undefined;
  const form = useId();
  const notify = useToastNotification();
  const [saved, setSaved] = useState(agent);
  const [models, setModels] = useState<readonly RemoteAgentModel[]>();
  const [modelId, setModelId] = useState(agent?.modelId ?? "");
  const [effort, setEffort] = useState(agent?.reasoningEffort ?? "");
  const [instructions, setInstructions] = useState(agent?.instructions ?? "");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>("");
  const [catalogError, setCatalogError] = useState<unknown>("");
  const loadError = "error" in settings ? settings.error : "";
  const accessError = [loadError, error, catalogError].find(accessDenied);
  const accountProblem =
    signedIn &&
    (mismatch || login.account?.canUseRemoteAgents === false || !!accessError);
  const hasAccess = signedIn && !accountProblem;
  const busy = !saved || loading || saving || !hasAccess;
  useEffect(() => {
    if (!signedIn) {
      setError("");
      setCatalogError("");
    }
  }, [signedIn]);
  const [revision, setRevision] = useState(0);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const current = new AbortController();
    controller.current = current;
    return () => current.abort();
  }, []);
  useEffect(() => {
    if (!agent) return;
    setSaved(agent);
    setModelId(agent.modelId ?? "");
    setEffort(agent.reasoningEffort ?? "");
    setInstructions(agent.instructions ?? "");
  }, [agent]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision retries a failed catalog request while keeping the draft.
  useEffect(() => {
    if (!agent || login.status !== "signed-in") return;
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    const current = new AbortController();
    setLoading(true);
    setCatalogError("");
    void client
      .modelCatalog(current.signal)
      .then(
        (catalog) => {
          if (!current.signal.aborted) setModels(catalog.models);
        },
        (reason) => {
          if (!current.signal.aborted) setCatalogError(reason);
        },
      )
      .finally(() => {
        if (!current.signal.aborted) setLoading(false);
      });
    return () => current.abort();
  }, [client, agent, revision, login, hasAccess]);
  const model = models?.find((choice) => choice.id === modelId);
  const valid = !!model?.supportedReasoningEfforts.includes(effort);
  const modelChanged =
    modelId !== (saved?.modelId ?? "") ||
    effort !== (saved?.reasoningEffort ?? "");
  const instructionsChanged = instructions !== (saved?.instructions ?? "");
  // The server leaves the status out when it couldn't check a saved model.
  const status =
    saved?.modelSelectionStatus ??
    (saved?.modelId ? "valid" : "setup-required");
  const needsModel = status !== "valid";
  const saveModel = modelChanged || (!instructionsChanged && needsModel);
  const disabled =
    !hasAccess ||
    !saved ||
    saving ||
    !validInstructions(instructions) ||
    (!instructionsChanged && !saveModel) ||
    (saveModel && (loading || !valid));
  const save = async () => {
    if (disabled || !saved) return;
    const signal = controller.current?.signal;
    if (!signal) return;
    setSaving(true);
    setError("");
    try {
      if (session.credential().account.subject !== subject)
        throw new Error(intl.formatMessage(messages.accountMismatch));
      if (saved.status !== "Active")
        throw new Error(intl.formatMessage(messages.activeOnly));
      if (saveModel && instructionsChanged)
        await client.configure(
          saved.pubkey,
          {
            instructions,
            modelId,
            reasoningEffort: effort,
          },
          signal,
        );
      else if (saveModel)
        await client.updateModel(saved, modelId, effort, signal);
      else await client.updateInstructions(saved, instructions, signal);
      signal.throwIfAborted();
      if (!saveModel) {
        setSaved({ ...saved, instructions });
        return;
      }
      const remote = (await client.list(signal)).find(
        (row) => row.pubkey === saved.pubkey,
      );
      signal.throwIfAborted();
      if (!remote) throw new Error(intl.formatMessage(messages.notFound));
      // Model readback must not replace the instructions draft with an omitted
      // or stale value. Only model fields need server validity confirmation.
      setSaved({ ...remote, instructions });
      setModelId(remote.modelId ?? "");
      setEffort(remote.reasoningEffort ?? "");
      if (remote.modelSelectionStatus === "valid")
        notify(intl.formatMessage(messages.saved), "success");
    } catch (reason) {
      if (!signal.aborted && session.snapshot().status === "signed-in")
        setError(reason);
    } finally {
      if (!signal.aborted) setSaving(false);
    }
  };
  const pending =
    hasAccess && ("pending" in settings ? settings.pending : loading);
  const [slow, setSlow] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each agent/catalog retry starts a new loading phase, even if pending stays true.
  useEffect(() => {
    setSlow(false);
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, [pending, agent, revision]);
  const placeholder =
    login.status !== "signed-in"
      ? ""
      : pending
        ? slow
          ? intl.formatMessage(messages.stillLoading)
          : "…"
        : "—";
  const failure = hasAccess ? loadError || error || catalogError : "";
  return (
    <LoadingRegion
      pending={pending}
      label={
        agent
          ? intl.formatMessage(messages.loadingModels)
          : intl.formatMessage(messages.loadingSettings)
      }
      statusVisibility="screen-reader"
      feedback={
        hasAccess && !failure && slow && pending ? (
          <div className="grid justify-items-start gap-2">
            <p role="status" className="m-0 text-body-sm text-secondary">
              {agent
                ? intl.formatMessage(messages.slowModels)
                : intl.formatMessage(messages.slowSettings)}
            </p>
            <Button
              onClick={() => {
                if ("retry" in settings) settings.retry();
                else setRevision((value) => value + 1);
              }}
            >
              {agent
                ? intl.formatMessage(messages.retryModels)
                : intl.formatMessage(messages.retry)}
            </Button>
          </div>
        ) : undefined
      }
    >
      <AccountRecoverySheet
        session={session}
        openIdentity={openIdentity}
        active={accountProblem}
        onSwitchAccount={() => setRetrySignIn("switching")}
        email={email}
        mismatch={mismatch}
        detail={accessError ? message(accessError) : undefined}
      />
      <SettingsErrorSheet
        active={!!failure}
        title={
          loadError
            ? intl.formatMessage(messages.loadSettingsFailed)
            : error
              ? intl.formatMessage(messages.saveFailed)
              : intl.formatMessage(messages.loadModelsFailed)
        }
        message={message(failure)}
        action={{
          label: loadError
            ? intl.formatMessage(messages.retry)
            : error
              ? intl.formatMessage(messages.tryAgain)
              : intl.formatMessage(messages.retryModels),
          disabled: loadError ? false : error ? disabled : busy,
          run: () => {
            if (loadError && "retry" in settings) settings.retry();
            else if (error) void save();
            else setRevision((value) => value + 1);
          },
        }}
      />
      <form
        id={form}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {hasAccess && saved && status !== "valid" && (
          <p role="status" className="m-0 text-body-sm text-warning">
            {[
              modelStatus(status),
              saved.modelId &&
                intl.formatMessage(messages.savedModel, {
                  name:
                    models?.find((choice) => choice.id === saved.modelId)
                      ?.displayName ?? saved.modelId,
                }),
              saved.reasoningEffort &&
                intl.formatMessage(messages.savedThinking, {
                  name: effortLabel(saved.reasoningEffort),
                }),
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        )}
        <SettingsGroup>
          <SignInAction
            session={session}
            automatic
            retry={
              retrySignIn
                ? {
                    waiting: waitingToRetry,
                    cancel: () => setRetrySignIn("ready"),
                  }
                : undefined
            }
            render={(action, feedback) => (
              <div>
                {harnessControl?.(action) ?? (
                  <PreferenceRow
                    title={intl.formatMessage(messages.harness)}
                    trailing={
                      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <BuilderlabLogoIcon size={20} aria-hidden="true" />
                          Builderlab
                        </span>
                        {action}
                      </div>
                    }
                  />
                )}
                {/* A sign-in error beside Sign in already says what to do. */}
                {login.status === "signed-out" &&
                  !login.error &&
                  !waitingToRetry && (
                    <p className="m-0 pb-3 text-body-sm text-secondary">
                      {intl.formatMessage(messages.signInHint)}
                    </p>
                  )}
                {feedback && <div className="pb-3">{feedback}</div>}
              </div>
            )}
          />
          <ModelFamilyMenu
            label={intl.formatMessage(messages.model)}
            align="end"
            selected={
              model
                ? modelChoice(model)
                : {
                    id: "",
                    label: models?.length
                      ? intl.formatMessage(messages.chooseModel)
                      : placeholder,
                  }
            }
            models={(models ?? []).map(modelChoice)}
            disabled={busy || !models?.length}
            onChange={(next) => {
              setModelId(next);
              setEffort("");
            }}
          />
          <Select
            label={intl.formatMessage(messages.thinking)}
            variant="preference"
            align="end"
            value={valid ? effort : ""}
            placeholder={
              models?.length
                ? intl.formatMessage(messages.chooseThinking)
                : placeholder
            }
            disabled={busy || !model}
            groups={[
              {
                label: "",
                options: (model?.supportedReasoningEfforts ?? []).map(
                  (value) => ({ value, label: effortLabel(value) }),
                ),
              },
            ]}
            onValueChange={setEffort}
          />
        </SettingsGroup>
        {hasAccess && models?.length === 0 && (
          <p className="m-0 text-body-sm text-secondary">
            {intl.formatMessage(messages.noModels)}
          </p>
        )}
        <AnimatePresence initial={false}>
          {signedIn && (
            <motion.div
              key="instructions"
              initial={{
                opacity: reducedMotion ? 1 : 0,
                y: reducedMotion ? 0 : 8,
              }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reducedMotion ? 0 : 0.22 }}
            >
              <Field
                label={intl.formatMessage(messages.instructions)}
                description={intl.formatMessage(messages.limit, {
                  max: formatNumber(MAX_INSTRUCTIONS_LENGTH),
                })}
                error={
                  hasAccess && !validInstructions(instructions)
                    ? intl.formatMessage(messages.textOrEmpty)
                    : undefined
                }
              >
                <Textarea
                  appearance="outlined"
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                  disabled={!saved || saving || !hasAccess}
                  rows={8}
                  maxLength={MAX_INSTRUCTIONS_LENGTH}
                />
              </Field>
            </motion.div>
          )}
        </AnimatePresence>
        <AgentSaveButton
          form={form}
          saving={saving}
          disabled={disabled}
          dirty={modelChanged || instructionsChanged}
        />
        {hasAccess && !failure && models?.length === 0 && (
          <div>
            <Button
              disabled={busy}
              onClick={() => setRevision((value) => value + 1)}
            >
              {intl.formatMessage(messages.retryModels)}
            </Button>
          </div>
        )}
      </form>
    </LoadingRegion>
  );
}
