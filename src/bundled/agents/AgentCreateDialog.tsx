// Avatar selection above the agent identity and type-owned setup fields.
import {
  type AriaAttributes,
  type ReactElement,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";
import {
  creatableTypes,
  localAgentsEnabled,
} from "../../features/agents/local-agents";
import { sessionScope } from "../../features/agent-harness/session-scope";
import type { AgentCardDraft } from "../../features/agents/agent-card";
import {
  agentAvatars,
  randomAgentAvatar,
} from "../../features/agents/avatar-packs";
import {
  AISettings,
  Checking,
  RouteLine,
  UsesLine,
} from "../../features/agents/AISettings";
import {
  activeRoute,
  routeModel,
  useModelRoutes,
} from "../../features/agents/model-routes";
import {
  bounded,
  CHECK_MS,
  followRecommended,
  onRecommended,
  recommendedCandidates,
  type RecommendedCandidate,
  withRecommended,
} from "../../features/agents/recommended";
import { useRecommendedPick } from "../../features/agents/useRecommendedPick";
import type {
  Agent,
  AgentViewProps,
  Agents,
  RegisteredAgentType,
  NewAgent,
  AgentCreationRequest,
  AgentUpdateRequest,
} from "../../features/agents/service";
import { compactAt } from "../../features/agents/compact-at";
import { AgentSaveFooter } from "../../features/agents/AgentSaveButton";
import {
  applySettingsProposal,
  type AgentSettingsProposal,
} from "../../features/agents/settings-proposal";
import { PlugIcon, RobotIcon } from "../../shared/design-system/icons";
import { Tooltip } from "../../shared/design-system/ui/Tooltip";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Select } from "../../shared/design-system/ui/Select";
import { AgentAvatarPicker, type AvatarSelection } from "./AgentAvatarPicker";
import styles from "./AgentCreate.module.css";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { Field } from "../../shared/design-system/ui/Field";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { Input } from "../../shared/design-system/ui/Input";
import { useNamePrompt, useShake } from "./useNamePrompt";
import { MigrationPreview } from "./AgentSettingsHost";
import { ProviderDialog } from "./ProviderDialog";
import { RemoteAgentIntroduction } from "./RemoteAgentIntroduction";

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const messages = plain(
  defineMessages({
    setUpFirstTip: {
      id: "agentCreation.dialog.setUpFirstTip",
      defaultMessage: "Set up Goose, Codex or Claude first.",
    },
    labelModel: {
      id: "agentCreation.dialog.label.model",
      defaultMessage: "Model",
    },
    labelEffort: {
      id: "agentCreation.dialog.label.effort",
      defaultMessage: "Thinking",
    },
    labelScope: {
      id: "agentCreation.dialog.label.scope",
      defaultMessage: "Session scope",
    },
    labelWorkspace: {
      id: "agentCreation.dialog.label.workspace",
      defaultMessage: "Workspace",
    },
    labelVoice: {
      id: "agentCreation.dialog.label.voice",
      defaultMessage: "Huddle voice",
    },
    labelApps: {
      id: "agentCreation.dialog.label.apps",
      defaultMessage: "Codex apps and plugins",
    },
    labelCompactAt: {
      id: "agentCreation.dialog.label.compactAt",
      defaultMessage: "Auto-compact at",
    },
    scopeValue: {
      id: "agentCreation.dialog.value.scope",
      defaultMessage: "One session per {scope}",
    },
    on: { id: "agentCreation.dialog.value.on", defaultMessage: "On" },
    off: { id: "agentCreation.dialog.value.off", defaultMessage: "Off" },
    tokens: {
      id: "agentCreation.dialog.value.tokens",
      defaultMessage: "{thousands}K tokens",
    },
    harnessDefault: {
      id: "agentCreation.dialog.value.harnessDefault",
      defaultMessage: "Harness default",
    },
    recommended: {
      id: "agentCreation.dialog.value.recommended",
      defaultMessage: "Recommended",
    },
    default: {
      id: "agentCreation.dialog.value.default",
      defaultMessage: "Default",
    },
    proposedSettings: {
      id: "agentCreation.dialog.proposedSettings",
      defaultMessage: "Proposed settings",
    },
    changeTo: { id: "agentCreation.dialog.changeTo", defaultMessage: "to" },
    settingsMatch: {
      id: "agentCreation.dialog.settingsMatch",
      defaultMessage: "The proposed settings match the saved settings.",
    },
    pictureWait: {
      id: "agentCreation.dialog.pictureWait",
      defaultMessage: "Wait for the picture to finish preparing",
    },
    nameTheAgent: {
      id: "agentCreation.dialog.nameTheAgent",
      defaultMessage: "Name the agent",
    },
    addName: {
      id: "agentCreation.dialog.addName",
      defaultMessage: "Add a name to create your agent",
    },
    notReady: {
      id: "agentCreation.dialog.notReady",
      defaultMessage: "{harness} isn’t ready on this computer.",
    },
    cannotCheck: {
      id: "agentCreation.dialog.cannotCheck",
      defaultMessage:
        "Couldn’t check whether {harness} can make this agent. Try again.",
    },
    harness: { id: "agentCreation.dialog.harness", defaultMessage: "Harness" },
    remote: { id: "agentCreation.dialog.remote", defaultMessage: "Remote" },
    local: { id: "agentCreation.dialog.local", defaultMessage: "Local" },
    model: { id: "agentCreation.dialog.model", defaultMessage: "Model" },
    thinking: {
      id: "agentCreation.dialog.thinking",
      defaultMessage: "Thinking",
    },
    meetRemote: {
      id: "agentCreation.dialog.meetRemote",
      defaultMessage: "Meet your remote agent",
    },
    editNamed: {
      id: "agentCreation.dialog.editNamed",
      defaultMessage: "Edit {name}",
    },
    createAgent: {
      id: "agentCreation.dialog.createAgent",
      defaultMessage: "Create agent",
    },
    proposedChanges: {
      id: "agentCreation.dialog.proposedChanges",
      defaultMessage:
        "{name} proposed these changes. Nothing changes until you save.",
    },
    requested: {
      id: "agentCreation.dialog.requested",
      defaultMessage:
        "{name} requested this agent. Review its settings before creating it.",
    },
    fromCard: {
      id: "agentCreation.dialog.fromCard",
      defaultMessage:
        "From an agent card. Review its settings before creating it.",
    },
    backToSettings: {
      id: "agentCreation.dialog.backToSettings",
      defaultMessage: "Back to agent settings",
    },
    close: { id: "agentCreation.dialog.close", defaultMessage: "Close" },
    back: { id: "agentCreation.dialog.back", defaultMessage: "Back" },
    letsGo: { id: "agentCreation.dialog.letsGo", defaultMessage: "Let’s go" },
    saveChanges: {
      id: "agentCreation.dialog.saveChanges",
      defaultMessage: "Save changes",
    },
    newAgent: {
      id: "agentCreation.dialog.newAgent",
      defaultMessage: "New agent",
    },
    identity: {
      id: "agentCreation.dialog.identity",
      defaultMessage: "Identity",
    },
    name: { id: "agentCreation.dialog.name", defaultMessage: "Name" },
    aiConfiguration: {
      id: "agentCreation.dialog.aiConfiguration",
      defaultMessage: "AI configuration",
    },
    setUpFirst: {
      id: "agentCreation.dialog.setUpFirstTitle",
      defaultMessage: "One thing to set up first",
    },
    setUpFirstHint: {
      id: "agentCreation.dialog.setUpFirstHint",
      defaultMessage:
        "Set up a local harness for Automatic, or choose Custom to select another harness.",
    },
    setUp: { id: "agentCreation.dialog.setUp", defaultMessage: "Set up" },
    cannotCheckNow: {
      id: "agentCreation.dialog.cannotCheckNow",
      defaultMessage: "Couldn’t check whether {harness} can make this agent.",
    },
    retry: { id: "agentCreation.dialog.retry", defaultMessage: "Retry" },
    settingsUnavailable: {
      id: "agentCreation.dialog.settingsUnavailable",
      defaultMessage: "Settings are unavailable for this harness.",
    },
    setUpLater: {
      id: "agentCreation.dialog.setUpLater",
      defaultMessage: "Set it up after it is made.",
    },
  }),
);
// Focused controls and save errors must clear the dialog's sticky chrome.
const reveal = (element: HTMLElement | null) => {
  if (!element) return;
  if (typeof element.scrollIntoView === "function") {
    element.scrollIntoView({ block: "nearest" });
  }
  const popup = element.closest<HTMLElement>(".colmenis-dialog");
  const footer = popup?.querySelector<HTMLElement>(".colmenis-dialog-actions");
  if (!popup || !footer) return;
  const covered =
    element.getBoundingClientRect().bottom - footer.getBoundingClientRect().top;
  if (covered > 0) popup.scrollTop += covered;
};

/** Use each registered provider's icon in creation and library cards. */
type Admission =
  | Readonly<{ state: "checking" | "open" | "unknown" }>
  | Readonly<{ state: "held"; reason: string }>;
type Gate = NonNullable<RegisteredAgentType["admitsCreation"]>;
const OPEN: Admission = { state: "open" };
const CHECKING: Admission = { state: "checking" };

/** `gate`'s answer within `CHECK_MS`; a rejection or a slower answer is
 * unknown, which holds creation as a refusal does. */
const admit = (gate: Gate) =>
  new Promise<Admission>((resolve) => {
    const timer = setTimeout(() => resolve({ state: "unknown" }), CHECK_MS);
    const done = (value: Admission) => {
      clearTimeout(timer);
      resolve(value);
    };
    // A throw before it returns a promise is an unknown answer too.
    Promise.resolve()
      .then(() => gate.check())
      .then(
        (reason) =>
          done(reason === undefined ? OPEN : { state: "held", reason }),
        () => done({ state: "unknown" }),
      );
  });

/** Whether `gate` lets a new agent be made now, asked again when it says
 * so or on `retry`. No gate always lets it. */
function useAdmission(gate: Gate | undefined) {
  const [answer, setAnswer] = useState<{ gate: Gate; value: Admission }>();
  const asking = useRef<() => void>(undefined);
  useEffect(() => {
    if (!gate) return;
    let latest = 0;
    let current = true;
    const ask = () => {
      const mine = ++latest;
      setAnswer({ gate, value: CHECKING });
      void admit(gate).then(
        (value) => current && mine === latest && setAnswer({ gate, value }),
      );
    };
    asking.current = ask;
    ask();
    const unsubscribe = gate.subscribe(ask);
    return () => {
      current = false;
      unsubscribe();
    };
  }, [gate]);
  const admission = !gate
    ? OPEN
    : answer?.gate === gate
      ? answer.value
      : CHECKING;
  return { admission, retry: () => asking.current?.() };
}

export function TypeIcon({
  type,
  size = 16,
}: {
  type: RegisteredAgentType | undefined;
  size?: number;
}) {
  const Icon = type?.icon ?? RobotIcon;
  return <Icon size={size} aria-hidden="true" />;
}

/** Create agent's reason, while nothing is set up to run an agent. */
const SetUpFirst = ({
  when,
  children,
}: Readonly<{
  when: boolean;
  children: ReactElement<Pick<AriaAttributes, "aria-describedby">>;
}>) =>
  when ? (
    <Tooltip content={activeIntl().formatMessage(messages.setUpFirstTip)}>
      {children}
    </Tooltip>
  ) : (
    children
  );

const startingConfig = (type: RegisteredAgentType | undefined) => {
  try {
    return type?.defaults().config;
  } catch {
    return undefined;
  }
};

function ProposedSettings({
  headingRef,
  saved,
  proposed,
  draft,
}: {
  headingRef: Ref<HTMLHeadingElement>;
  saved: unknown;
  proposed: AgentSettingsProposal;
  draft: unknown;
}) {
  const intl = activeIntl();
  const headingId = useId();
  const current = (saved ?? {}) as AgentSettingsProposal;
  const next = (draft ?? {}) as AgentSettingsProposal;
  const leavingRecommended = onRecommended(current) && !onRecommended(next);
  const labels = {
    model: intl.formatMessage(messages.labelModel),
    effort: intl.formatMessage(messages.labelEffort),
    scope: intl.formatMessage(messages.labelScope),
    workspace: intl.formatMessage(messages.labelWorkspace),
    voice: intl.formatMessage(messages.labelVoice),
    apps: intl.formatMessage(messages.labelApps),
    compactAt: intl.formatMessage(messages.labelCompactAt),
  } as const;
  const value = (settings: AgentSettingsProposal, key: keyof typeof labels) => {
    if (key === "scope")
      return intl.formatMessage(messages.scopeValue, {
        scope: sessionScope(settings.scope),
      });
    if (key === "apps")
      return intl.formatMessage(
        settings.apps === true ? messages.on : messages.off,
      );
    if (key === "compactAt") {
      const tokens = compactAt(settings.compactAt);
      return tokens
        ? intl.formatMessage(messages.tokens, {
            thousands: String(tokens / 1000),
          })
        : intl.formatMessage(messages.harnessDefault);
    }
    if (key === "workspace")
      return typeof settings.workspace === "string" && settings.workspace.trim()
        ? settings.workspace.trim()
        : "~/.colmenis";
    if ((key === "model" || key === "effort") && onRecommended(settings))
      return intl.formatMessage(messages.recommended);
    const text = settings[key];
    return typeof text === "string" && text
      ? text
      : intl.formatMessage(messages.default);
  };
  const rows = (Object.keys(labels) as (keyof typeof labels)[]).flatMap(
    (key) => {
      if (
        proposed[key] === undefined &&
        !(leavingRecommended && key === "model")
      )
        return [];
      const before = value(current, key);
      const after = value(next, key);
      return before === after ? [] : [{ label: labels[key], before, after }];
    },
  );
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <InlineHeader
        ref={headingRef}
        id={headingId}
        level={2}
        title={intl.formatMessage(messages.proposedSettings)}
        tabIndex={-1}
      />
      {rows.length ? (
        <SettingsGroup>
          {rows.map(({ label, before, after }) => (
            <PreferenceRow
              key={label}
              title={label}
              subtitle={
                <>
                  {before}
                  <span aria-hidden="true"> → </span>
                  <span className="sr-only">
                    {" "}
                    {intl.formatMessage(messages.changeTo)}{" "}
                  </span>
                  {after}
                </>
              }
            />
          ))}
        </SettingsGroup>
      ) : (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(messages.settingsMatch)}
        </p>
      )}
    </section>
  );
}

export function AgentCreateDialog({
  agents,
  types: registered,
  community,
  onClose,
  onCreated,
  request,
  draft,
  onCreate,
  update,
  openSettings,
}: {
  agents: Agents;
  types: readonly RegisteredAgentType[];
  community?: string | undefined;
  onClose(): void;
  onCreated(agent: Agent): void;
  request?: AgentCreationRequest;
  /** Starts from an agent card's name, picture and instructions. */
  draft?: AgentCardDraft;
  onCreate?(input: NewAgent): Promise<Agent>;
  /** Opens a Settings section, such as Agent setup. */
  openSettings?: ((section: string) => void) | undefined;
  /** Edits `agent` instead, starting from its settings with the request's
   * changes. */
  update?: Readonly<{
    agent: Agent;
    request: AgentUpdateRequest;
    onSave(input: NewAgent): Promise<void>;
  }>;
}) {
  const intl = activeIntl();
  // A new agent may take only the types this build allows; editing keeps an
  // existing agent's own, local or not.
  const types = update ? registered : creatableTypes(registered);
  const edited = update?.agent;
  const reviewingSettings = !!update?.request.settings;
  const [open, setOpen] = useState(true);
  const [settingsActions, setSettingsActions] = useState<HTMLDivElement | null>(
    null,
  );
  const [name, setName] = useState(
    update
      ? (update.request.name ?? update.agent.name)
      : (request?.name ?? draft?.name ?? ""),
  );
  const [avatar, setAvatar] = useState<AvatarSelection>(() => {
    const picture = update
      ? (update.request.picture ?? update.agent.picture ?? "")
      : (request?.picture ?? draft?.picture);
    if (picture === undefined)
      return { kind: "gloopie", picture: randomAgentAvatar().url };
    // A card or request can name a pack avatar, which then animates.
    return agentAvatars.some((avatar) => avatar.url === picture)
      ? { kind: "gloopie", picture }
      : { kind: "image", picture };
  });
  // A new agent starts on Recommended when this build has candidates and
  // this computer can run one; until that is known, the choice waits.
  const recommendable =
    !update &&
    !request &&
    localAgentsEnabled() &&
    recommendedCandidates().length > 0;
  const [typeKey, setTypeKey] = useState(
    (update ? (update.request.type ?? update.agent.type) : request?.type) ??
      // Automatic is for local harnesses; it starts on one.
      (recommendable ? types.find((item) => !item.remote) : types[0])?.key ??
      types[0]?.key ??
      "",
  );
  const choices = reviewingSettings
    ? types.filter((item) => item.settingsProposal)
    : types;
  const type =
    choices.find((item) => item.key === typeKey) ??
    (reviewingSettings ? undefined : types[0]);
  const migration = (item: RegisteredAgentType | undefined) => {
    if (!edited || !item || item.key === edited.type) return undefined;
    try {
      return agents.previewRetype(edited.key, item.key);
    } catch {
      return undefined;
    }
  };
  /** The agent's settings in `item`, or a new agent's defaults, with the
   * requested instructions. */
  const seed = (item: RegisteredAgentType | undefined, initial = true) => {
    if (!update) {
      const config = startingConfig(item);
      const instructions =
        (initial ? request?.instructions : undefined) ?? draft?.instructions;
      return instructions && item?.adopt
        ? item.adopt({ instructions }, config)
        : config;
    }
    const { agent, request: proposed } = update;
    const config =
      item?.key === agent.type
        ? agent.config
        : (migration(item)?.config ?? startingConfig(item));
    return proposed.instructions !== undefined && item?.adopt
      ? item.adopt({ instructions: proposed.instructions }, config)
      : config;
  };
  const [config, setConfig] = useState(() => seed(type));
  const proposedSettings =
    update && type?.key === (update.request.type ?? update.request.agentType)
      ? update.request.settings
      : undefined;
  const modelProposal =
    proposedSettings?.model !== undefined ||
    proposedSettings?.effort !== undefined;
  const recommendedType = types.find((item) => item.key === update?.agent.type);
  const resolveRecommended =
    update &&
    !update.agent.executionBinding &&
    onRecommended(update.agent.config) &&
    (update.request.settings?.model !== undefined ||
      update.request.settings?.effort !== undefined)
      ? recommendedType?.settingsProposal?.resolveRecommended
      : undefined;
  const [candidate, setCandidate] = useState<RecommendedCandidate | null>();
  useEffect(() => {
    if (!resolveRecommended) return;
    let current = true;
    void resolveRecommended().then(
      (value) => current && setCandidate(value),
      () => current && setCandidate(null),
    );
    return () => {
      current = false;
    };
  }, [resolveRecommended]);
  const checkingProposal =
    modelProposal && Boolean(resolveRecommended) && candidate === undefined;
  const proposedConfig = useMemo(() => {
    if (!proposedSettings) return config;
    const manual =
      candidate && modelProposal
        ? followRecommended(
            config,
            config as { model: string; effort: string },
            candidate,
          )
        : config;
    return applySettingsProposal(manual, proposedSettings);
  }, [candidate, config, modelProposal, proposedSettings]);
  const Settings = reviewingSettings
    ? type?.tabs?.find((tab) => tab.role === "settings")?.component
    : undefined;
  const settingsAgent = useMemo(
    () =>
      edited && type
        ? { ...edited, type: type.key, config: proposedConfig }
        : undefined,
    [edited, type, proposedConfig],
  );
  const Form = reviewingSettings ? "div" : "form";
  const [automatic, setAutomatic] = useState(recommendable);
  // Asked again when Automatic is chosen again, or its pick stopped being
  // ready: a harness may have been signed in or out since the dialog opened.
  const [asked, setAsked] = useState(0);
  const recommendation = useRecommendedPick(types, recommendable, asked);
  const { pick } = recommendation.status === "found" ? recommendation : {};
  // A plugin's route that Automatic runs on for the pick's harness.
  useModelRoutes(pick?.type.id ?? "");
  const automaticRoute = pick && activeRoute(pick.type.id, "", true);
  // No local harness can run an Automatic agent here: one thing to set up.
  const nothingSetUp =
    automatic && recommendable && recommendation.status === "none";
  const preview = migration(type);
  const [dirty, setDirty] = useState(Boolean(update));
  const [pending, setPending] = useState(false);
  const [showRemoteIntro, setShowRemoteIntro] = useState(false);
  const [error, setError] = useState("");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [configurationReady, setConfigurationReady] = useState(false);
  const avatarRef = useRef<{ prepare(): Promise<string> }>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const proposalHeading = useRef<HTMLHeadingElement>(null);
  const createButton = useRef<HTMLButtonElement>(null);
  const settingsSaveButton = useRef<HTMLButtonElement>(null);
  const introContinue = useRef<HTMLButtonElement>(null);
  const previousIntro = useRef(false);
  useLayoutEffect(() => {
    if (previousIntro.current === showRemoteIntro) return;
    previousIntro.current = showRemoteIntro;
    const target = showRemoteIntro
      ? introContinue.current
      : pending
        ? nameField.current?.closest<HTMLElement>('[role="dialog"]')
        : createButton.current;
    target?.focus({ preventScroll: true });
  }, [showRemoteIntro, pending]);
  const namePrompt = useNamePrompt(nameField);
  const nameControl = useRef<HTMLDivElement>(null);
  useShake(nameControl, namePrompt.attempts);
  const form = useId();
  const harnessId = useId();
  const restoreHarnessFocus = useRef<string | null>(null);
  const Create = type?.Create;
  const Model = type?.CreateModel;
  const Configuration = type?.CreateConfiguration;
  const Thinking = type?.CreateThinking;
  useEffect(() => {
    if (restoreHarnessFocus.current !== type?.key) return;
    restoreHarnessFocus.current = null;
    document
      .getElementById(harnessId)
      ?.querySelector<HTMLElement>('[role="combobox"]')
      ?.focus();
  }, [harnessId, type?.key]);
  const CreateAction = type?.CreateAction;
  // The harness's own setup rows say when it is ready. Automatic shows none:
  // its pick already found the harness ready, and `waiting` covers no pick.
  const picked = automatic && !!pick && pick.type.key === type?.key;
  // Asked of every new local agent, Automatic's included: `picked` never
  // passes a type's own refusal.
  const gate = !update && !type?.remote ? type?.admitsCreation : undefined;
  const { admission, retry } = useAdmission(gate);
  // The type's own setup, where its credentials are set.
  const [settingUp, setSettingUp] = useState(false);
  const setUpButton = useRef<HTMLButtonElement>(null);
  const canCreate =
    admission.state === "open" &&
    (!Configuration || configurationReady || picked);
  const close = () => setOpen(false);
  const chooseModel = (
    item: RegisteredAgentType,
    next: unknown,
    options?: { suggested?: boolean },
  ) => {
    setTypeKey(item.key);
    setConfig(next);
    if (options?.suggested) return;
    setDirty(true);
    setError("");
  };
  /** `item`'s config for the agent, carrying the owner's edits, including an
   * explicit clear, across harnesses. */
  const carried = (item: RegisteredAgentType) => {
    // A creation request seeds only the first harness, not later choices.
    const next = seed(item, false);
    const kept =
      update || !type?.carry ? undefined : type.carry(config).instructions;
    const instructions =
      kept || ((draft || request) && type?.carry ? "" : undefined);
    return instructions !== undefined && item.adopt
      ? item.adopt({ instructions }, next)
      : next;
  };
  // Once known, Automatic on this computer takes its harness.
  // biome-ignore lint/correctness/useExhaustiveDependencies: Follows only the pick.
  useEffect(() => {
    if (!pick || !automatic) return;
    if (pick.type.key !== type?.key) {
      setTypeKey(pick.type.key);
      setConfig(carried(pick.type));
    }
  }, [pick]);
  const choose = (key: string) => {
    const item = types.find((candidate) => candidate.key === key);
    if (!item || key === type?.key) return;
    restoreHarnessFocus.current = item.key;
    setConfigurationReady(false);
    chooseModel(item, carried(item));
  };
  /** Automatic, or the harness and model chosen manually. */
  const chooseAutomatic = (on: boolean) => {
    if (on === automatic) return;
    setAutomatic(on);
    if (on) setAsked((count) => count + 1);
    setDirty(true);
    setError("");
    // While the pick runs, its effect takes the harness once known.
    if (on && pick && pick.type.key !== type?.key)
      chooseModel(pick.type, carried(pick.type));
    // Manual starts from what Automatic picked: its route, when a plugin
    // offers one, on the candidate's provider.
    if (!on && pick && pick.type.key === type?.key) {
      const picked = followRecommended(
        withRecommended(config as object),
        config as { model: string; effort: string },
        pick.candidate,
      );
      setConfig(
        automaticRoute
          ? { ...picked, model: routeModel(automaticRoute.id), effort: "" }
          : picked,
      );
    }
  };
  // Automatic has nothing to create with until, and unless, a pick is found.
  const waiting = automatic && !type?.remote && !pick;
  const create = async (introduced = false, settings?: { config: unknown }) => {
    if (!type || pending || waiting || (!settings && !canCreate)) return;
    if (avatarBusy) {
      if (settings) throw new Error(intl.formatMessage(messages.pictureWait));
      return;
    }
    if (!name.trim()) {
      namePrompt.prompt();
      if (settings) throw new Error(intl.formatMessage(messages.nameTheAgent));
      return;
    }
    if (!update && type.remote && !introduced) {
      setShowRemoteIntro(true);
      return;
    }
    setPending(true);
    setError("");
    try {
      // The pick was ready when found; it may have been signed out since.
      // A check that fails or takes too long counts as not ready.
      if (picked && !(await bounded(pick.type.recommends?.(pick.candidate)))) {
        setAsked((count) => count + 1);
        setError(
          intl.formatMessage(messages.notReady, { harness: pick.type.title }),
        );
        setPending(false);
        return;
      }
      // Asked again: it may have changed since it was shown.
      const admitted = gate ? await admit(gate) : OPEN;
      if (admitted.state !== "open") {
        retry();
        setError(
          admitted.state === "held"
            ? admitted.reason
            : intl.formatMessage(messages.cannotCheck, { harness: type.title }),
        );
        setPending(false);
        return;
      }
      const picture =
        (await avatarRef.current?.prepare()) ??
        (avatar.kind === "emoji" ? "" : avatar.picture);
      const input = {
        type: type.key,
        name: name.trim(),
        ...(picture ? { picture } : {}),
        ...(settings
          ? { config: settings.config }
          : config !== undefined
            ? {
                config:
                  automatic && pick?.type.key === type.key
                    ? withRecommended(config as object)
                    : config,
              }
            : {}),
      };
      if (update) await update.onSave(input);
      else onCreated(await (onCreate ? onCreate(input) : agents.create(input)));
    } catch (reason) {
      setPending(false);
      if (settings) throw reason;
      setError(message(reason));
    }
  };
  const saveSettings: AgentViewProps["save"] = (config) =>
    create(false, { config });
  const harnessControl = (
    <PreferenceRow
      id={harnessId}
      title={intl.formatMessage(messages.harness)}
      trailing={
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <Select
            label={intl.formatMessage(messages.harness)}
            variant="compact"
            align="end"
            value={type?.key ?? ""}
            leading={<TypeIcon type={type} size={20} />}
            disabled={pending || choices.length < 2}
            groups={[true, false]
              .map((remote) => ({
                label: intl.formatMessage(
                  remote ? messages.remote : messages.local,
                ),
                options: choices
                  .filter((item) => Boolean(item.remote) === remote)
                  .map((item) => ({
                    value: item.key,
                    leading: <TypeIcon type={item} size={20} />,
                    label: item.title,
                  })),
              }))
              .filter((group) => group.options.length > 0)}
            onValueChange={choose}
          />
          {CreateAction && !reviewingSettings && (
            <CreateAction
              key={type.key}
              {...(edited ? { agent: edited } : {})}
              disabled={pending || avatarBusy}
            />
          )}
        </div>
      }
    />
  );
  const errorMessage = error && (
    <p
      key={error}
      ref={reveal}
      role="alert"
      className="m-0 text-body-sm text-danger"
    >
      {error}
    </p>
  );
  // Harness, Model and Thinking: main's rows, and Manual's under AI settings.
  const localRows = (
    <>
      {harnessControl}
      {Model && (
        <PreferenceRow
          title={intl.formatMessage(messages.model)}
          trailing={
            <Model
              key={type.key}
              config={config}
              // Thinking has its own row beside it.
              {...(Thinking && { showEffort: false })}
              disabled={pending}
              onChange={(next) => chooseModel(type, next)}
            />
          }
        />
      )}
      {Thinking && (
        <PreferenceRow
          title={intl.formatMessage(messages.thinking)}
          trailing={
            <Thinking
              key={type.key}
              {...(edited ? { agent: edited } : {})}
              config={config}
              disabled={pending}
              onChange={(next) => chooseModel(type, next)}
            />
          }
        />
      )}
    </>
  );
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) showRemoteIntro ? setShowRemoteIntro(false) : close();
      }}
      onOpenChangeComplete={(next) => {
        if (!next) onClose();
      }}
      title={
        showRemoteIntro
          ? intl.formatMessage(messages.meetRemote)
          : edited
            ? intl.formatMessage(messages.editNamed, { name: edited.name })
            : intl.formatMessage(messages.createAgent)
      }
      description={
        showRemoteIntro
          ? undefined
          : update
            ? intl.formatMessage(messages.proposedChanges, {
                name: update.request.requesterName,
              })
            : request
              ? intl.formatMessage(messages.requested, {
                  name: request.requesterName,
                })
              : draft
                ? intl.formatMessage(messages.fromCard)
                : undefined
      }
      size={showRemoteIntro ? "compact" : "default"}
      closeLabel={
        showRemoteIntro
          ? intl.formatMessage(messages.backToSettings)
          : intl.formatMessage(messages.close)
      }
      height="content"
      chromeSpacing="padded"
      initialFocus={reviewingSettings ? proposalHeading : nameField}
      // A started draft only closes from the close button.
      dismissOnOutsideClick={!dirty}
      onEscape={() => {
        if (showRemoteIntro) return false;
        if (pending || avatarBusy) return true;
        return dirty || pending;
      }}
      preventClose={pending || avatarBusy}
      actions={
        showRemoteIntro ? (
          <>
            <Button
              disabled={pending}
              onClick={() => setShowRemoteIntro(false)}
            >
              {intl.formatMessage(messages.back)}
            </Button>
            <Button
              ref={introContinue}
              variant="primary"
              loading={pending}
              disabled={!canCreate || avatarBusy}
              onClick={() => void create(true)}
            >
              {intl.formatMessage(messages.letsGo)}
            </Button>
          </>
        ) : reviewingSettings ? (
          <div ref={setSettingsActions} />
        ) : (
          <SetUpFirst when={nothingSetUp}>
            <Button
              ref={createButton}
              variant="primary"
              type="submit"
              form={form}
              loading={pending}
              // Still focusable, so its reason can be read.
              focusableWhenDisabled={nothingSetUp}
              disabled={
                avatarBusy ||
                pending ||
                !type ||
                !canCreate ||
                waiting ||
                !name.trim()
              }
            >
              {update
                ? intl.formatMessage(messages.saveChanges)
                : intl.formatMessage(messages.createAgent)}
            </Button>
          </SetUpFirst>
        )
      }
    >
      {/* Preserve the draft and avatar preparation while showing the introduction. */}
      <Form
        hidden={showRemoteIntro}
        id={reviewingSettings ? undefined : form}
        className={styles.form}
        data-error={error ? "" : undefined}
        aria-label={
          reviewingSettings
            ? undefined
            : edited
              ? intl.formatMessage(messages.editNamed, { name: edited.name })
              : intl.formatMessage(messages.newAgent)
        }
        onFocusCapture={
          reviewingSettings
            ? (event) =>
                reveal(
                  event.target instanceof HTMLElement ? event.target : null,
                )
            : undefined
        }
        onSubmit={
          reviewingSettings
            ? undefined
            : (event) => {
                event.preventDefault();
                void create();
              }
        }
      >
        <div className={styles.createStack}>
          {update && proposedSettings && !checkingProposal && (
            <ProposedSettings
              headingRef={proposalHeading}
              saved={update.agent.config}
              proposed={proposedSettings}
              draft={proposedConfig}
            />
          )}
          <section
            aria-label={intl.formatMessage(messages.identity)}
            className={styles.profileIdentity}
          >
            <div>
              <AgentAvatarPicker
                name={name}
                selection={avatar}
                disabled={pending}
                community={community}
                onBusyChange={setAvatarBusy}
                onChange={(selection) => {
                  setAvatar(selection);
                  setDirty(true);
                  setError("");
                }}
                avatarRef={avatarRef}
              />
            </div>
          </section>
          <div>
            <Field
              label={intl.formatMessage(messages.name)}
              error={
                namePrompt.attempts
                  ? update
                    ? intl.formatMessage(messages.nameTheAgent)
                    : intl.formatMessage(messages.addName)
                  : undefined
              }
            >
              <div ref={nameControl}>
                <Input
                  ref={nameField}
                  placeholder={intl.formatMessage(messages.name)}
                  value={name}
                  disabled={pending}
                  onKeyDown={
                    reviewingSettings
                      ? (event) => {
                          if (
                            event.key !== "Enter" ||
                            event.nativeEvent.isComposing
                          )
                            return;
                          event.preventDefault();
                          settingsSaveButton.current?.click();
                        }
                      : undefined
                  }
                  onChange={(event) => {
                    setName(event.target.value);
                    namePrompt.named(event.target.value);
                    setDirty(true);
                    setError("");
                  }}
                />
              </div>
            </Field>
          </div>
          <section
            aria-label={intl.formatMessage(messages.aiConfiguration)}
            className={styles.configuration}
            onFocusCapture={(event) =>
              reveal(event.target instanceof HTMLElement ? event.target : null)
            }
          >
            {reviewingSettings ? (
              <SettingsGroup>{harnessControl}</SettingsGroup>
            ) : recommendable && !type?.remote ? (
              // Local harnesses only. A hosted type, chosen under Manual's
              // Harness, keeps its own group below, as on main.
              <SettingsGroup>
                <AISettings
                  automatic={automatic}
                  harnessIcon={automatic ? pick?.type.icon : type?.icon}
                  modelName={automaticRoute?.label ?? pick?.candidate.label}
                  disabled={pending}
                  onChange={chooseAutomatic}
                  summary={
                    recommendation.status === "checking" ||
                    admission.state === "checking" ? (
                      <Checking />
                    ) : undefined
                  }
                  model={
                    automaticRoute ? (
                      <RouteLine
                        icon={pick.type.icon}
                        title={pick.type.title}
                        route={automaticRoute}
                      />
                    ) : (
                      pick && (
                        <UsesLine
                          icon={pick.type.icon}
                          title={pick.type.title}
                          candidate={pick.candidate}
                          skipped={pick.skipped[0]?.title}
                        />
                      )
                    )
                  }
                >
                  {Configuration ? (
                    // Its own Model and Thinking rows, which wait on its
                    // setup, such as a sign-in, and report when it is ready.
                    <Configuration
                      key={type.key}
                      rowsOnly
                      config={config}
                      disabled={pending}
                      harnessControl={harnessControl}
                      onReadyChange={setConfigurationReady}
                      onChange={(next, options) =>
                        chooseModel(type, next, options)
                      }
                    />
                  ) : (
                    localRows
                  )}
                </AISettings>
                {nothingSetUp && (
                  <PreferenceRow
                    icon={<PlugIcon size={20} aria-hidden="true" />}
                    title={intl.formatMessage(messages.setUpFirst)}
                    subtitle={intl.formatMessage(messages.setUpFirstHint)}
                    trailing={
                      openSettings && (
                        <Button
                          variant="prominent"
                          size="sm"
                          onClick={() => openSettings("agents")}
                        >
                          {intl.formatMessage(messages.setUp)}
                        </Button>
                      )
                    }
                  />
                )}
              </SettingsGroup>
            ) : Configuration ? (
              <Configuration
                key={type.key}
                {...(edited ? { agent: edited } : {})}
                config={config}
                disabled={pending}
                harnessControl={harnessControl}
                onReadyChange={setConfigurationReady}
                onChange={(next, options) => chooseModel(type, next, options)}
              />
            ) : (
              <SettingsGroup>{localRows}</SettingsGroup>
            )}
            {admission.state === "held" && (
              <p className="m-0 flex items-center gap-2 text-body-sm">
                <span role="status">{admission.reason}</span>
                {type?.provider && (
                  <Button
                    ref={setUpButton}
                    size="sm"
                    onClick={() => setSettingUp(true)}
                  >
                    {intl.formatMessage(messages.setUp)}
                  </Button>
                )}
              </p>
            )}
            {admission.state === "unknown" && type && (
              <p
                role="status"
                className="m-0 flex items-center gap-2 text-body-sm"
              >
                {intl.formatMessage(messages.cannotCheckNow, {
                  harness: type.title,
                })}
                <Button size="sm" onClick={retry}>
                  {intl.formatMessage(messages.retry)}
                </Button>
              </p>
            )}
          </section>
          {reviewingSettings ? (
            checkingProposal ? (
              <Checking />
            ) : Settings && settingsAgent && !edited?.configProblem ? (
              <AgentSaveFooter.Provider
                value={{
                  target: settingsActions,
                  dialog: true,
                  submitButton: settingsSaveButton,
                }}
              >
                <Settings
                  key={settingsAgent.type}
                  agent={settingsAgent}
                  save={saveSettings}
                  settingsHost={{
                    pendingSave: saveSettings,
                    proposedModelOrEffort: modelProposal,
                    proposedVoice: proposedSettings?.voice !== undefined,
                  }}
                />
              </AgentSaveFooter.Provider>
            ) : (
              <p role="alert" className="m-0 text-body-sm text-danger">
                {edited?.configProblem ??
                  intl.formatMessage(messages.settingsUnavailable)}
              </p>
            )
          ) : Create ? (
            <Create
              key={type.key}
              config={config}
              disabled={pending}
              onChange={(next) => {
                setConfig(next);
                setDirty(true);
              }}
            />
          ) : (
            <p className="m-0 text-body-sm text-secondary">
              {intl.formatMessage(messages.setUpLater)}
            </p>
          )}
          {preview && type && (
            <MigrationPreview
              source={types.find((item) => item.key === edited?.type)}
              target={type}
              preview={preview}
              discardDraft={false}
            />
          )}
        </div>
        {!showRemoteIntro && errorMessage}
      </Form>
      {showRemoteIntro && (
        <div className="grid gap-3">
          <RemoteAgentIntroduction
            name={name.trim()}
            avatar={avatar}
            community={community}
            builderlab={type?.key === "block.builderlab/builderlab"}
          />
          {errorMessage}
        </div>
      )}
      {settingUp && (
        <ProviderDialog
          type={type}
          finalFocus={setUpButton}
          onClose={() => {
            setSettingUp(false);
            retry();
          }}
        />
      )}
    </Dialog>
  );
}
