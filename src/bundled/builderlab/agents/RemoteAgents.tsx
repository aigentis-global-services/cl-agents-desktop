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
import { activeIntl } from "../../../i18n/intl";
import { DotsThreeIcon, RobotIcon } from "../../../shared/design-system/icons";
import { Avatar } from "../../../shared/design-system/ui/Avatar";
import type { Agent } from "../../../features/agents/service";
import { Button } from "../../../shared/design-system/ui/Button";
import { IconButton } from "../../../shared/design-system/ui/IconButton";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
} from "../../../shared/design-system/ui/Menu";
import { useToastNotification } from "../../../shared/design-system/ui/Toast";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { writeClipboardText } from "../../../shared/clipboard";
import { ManagementRow } from "../ManagementRow";
import { ManagementSection } from "../ManagementSection";
import agentsHero from "../assets/agents-hero.png";
import type { OverviewObserver } from "../overview";
import { sessionTarget, type BuilderlabSession } from "../session";
import type { AgentClient, RemoteAgent } from "./client";

const messages = plain(
  defineMessages({
    remoteAgents: {
      id: "builderlabAgents.list.title",
      defaultMessage: "Remote agents",
    },
    unavailable: {
      id: "builderlabAgents.list.unavailable",
      defaultMessage: "Unavailable for this account",
    },
    signInTo: {
      id: "builderlabAgents.list.signInTo",
      defaultMessage: "Sign in to {provider} to view your remote agents.",
    },
    signIn: {
      id: "builderlabAgents.list.signIn",
      defaultMessage: "Sign in to view your remote agents.",
    },
    needsSetup: {
      id: "builderlabAgents.list.state.needsSetup",
      defaultMessage: "Needs setup",
    },
    revoked: {
      id: "builderlabAgents.list.state.revoked",
      defaultMessage: "Revoked",
    },
    unknown: {
      id: "builderlabAgents.list.state.unknown",
      defaultMessage: "Unknown",
    },
    active: {
      id: "builderlabAgents.list.state.active",
      defaultMessage: "Active",
    },
    configured: {
      id: "builderlabAgents.list.state.configured",
      defaultMessage: "Configured",
    },
    loadFailed: {
      id: "builderlabAgents.list.loadFailed",
      defaultMessage: "Could not load agents.",
    },
    loading: {
      id: "builderlabAgents.list.loading",
      defaultMessage: "Loading agents…",
    },
    couldNotLoad: {
      id: "builderlabAgents.list.couldNotLoad",
      defaultMessage: "Couldn’t load agents",
    },
    retry: { id: "builderlabAgents.list.retry", defaultMessage: "Try again" },
    empty: {
      id: "builderlabAgents.list.empty",
      defaultMessage: "No agents yet",
    },
    emptyHint: {
      id: "builderlabAgents.list.emptyHint",
      defaultMessage: "Create agents in the Agents tab. They’ll show up here.",
    },
    openAgents: {
      id: "builderlabAgents.list.openAgents",
      defaultMessage: "Open Agents",
    },
    yourAgents: {
      id: "builderlabAgents.list.yourAgents",
      defaultMessage: "Your remote agents",
    },
    keyCopied: {
      id: "builderlabAgents.list.keyCopied",
      defaultMessage: "Key copied",
    },
    copyFailed: {
      id: "builderlabAgents.list.copyFailed",
      defaultMessage: "Couldn’t copy the key",
    },
    noModel: {
      id: "builderlabAgents.list.noModel",
      defaultMessage: "No model selected",
    },
    detail: {
      id: "builderlabAgents.list.detail",
      defaultMessage: "{model} · {state}",
    },
    inAgents: {
      id: "builderlabAgents.list.inAgents",
      defaultMessage: "In Agents",
    },
    moreActions: {
      id: "builderlabAgents.list.moreActions",
      defaultMessage: "More actions for {name}",
    },
    viewAgent: {
      id: "builderlabAgents.list.viewAgent",
      defaultMessage: "View Agent",
    },
    copyKey: {
      id: "builderlabAgents.list.copyKey",
      defaultMessage: "Copy key",
    },
  }),
);

export function RemoteAgents({
  client,
  session,
  active,
  onOverview,
  showHeading = true,
  openAgents,
  savedAgents = [],
  openAgent,
  signIn,
}: {
  client: AgentClient;
  session: BuilderlabSession;
  /** Sign-in for `session` when the account controls beside this section are
   * another server's. */
  signIn?: ReactNode;
  active(): boolean;
  onOverview?: OverviewObserver | undefined;
  showHeading?: boolean;
  openAgents?: (() => void) | undefined;
  savedAgents?: readonly Pick<Agent, "pubkey" | "picture">[];
  openAgent?: ((pubkey: string) => void) | undefined;
}) {
  const intl = activeIntl();
  const login = useSyncExternalStore(session.subscribe, session.snapshot);
  useLayoutEffect(() => {
    if (
      active() &&
      (login.status !== "signed-in" || !login.account?.canUseRemoteAgents)
    )
      onOverview?.({
        kind: login.status === "signed-in" ? "unavailable" : "empty",
      });
  }, [active, onOverview, login.status, login.account?.canUseRemoteAgents]);
  if (login.status === "signed-in" && !login.account?.canUseRemoteAgents)
    return (
      <AgentSection>
        {showHeading ? (
          <InlineHeader
            title={intl.formatMessage(messages.remoteAgents)}
            subtitle={intl.formatMessage(messages.unavailable)}
          />
        ) : (
          <p className="text-body-sm text-secondary">
            {intl.formatMessage(messages.unavailable)}
          </p>
        )}
      </AgentSection>
    );
  // A sign-in in progress or being checked shows its state in the account
  // notice beside this section, so this section says nothing yet; a sign-in
  // of its own stays mounted here with its status and Cancel.
  if (login.status === "pending" && !signIn) return null;
  return login.status === "signed-in" ? (
    <AgentList
      // Another server's list may belong to the same subject.
      key={`${sessionTarget(session)}:${login.account?.subject}`}
      client={client}
      active={active}
      onOverview={onOverview}
      showHeading={showHeading}
      openAgents={openAgents}
      savedAgents={savedAgents}
      openAgent={openAgent}
    />
  ) : (
    <AgentSection>
      {login.status !== "pending" && (
        <p className="text-body-sm text-secondary">
          {session.providerName
            ? intl.formatMessage(messages.signInTo, {
                provider: session.providerName,
              })
            : intl.formatMessage(messages.signIn)}
        </p>
      )}
      {signIn}
    </AgentSection>
  );
}

function AgentList({
  client,
  active,
  onOverview,
  showHeading,
  openAgents,
  savedAgents,
  openAgent,
}: {
  client: AgentClient;
  active(): boolean;
  onOverview?: OverviewObserver | undefined;
  showHeading: boolean;
  openAgents?: (() => void) | undefined;
  savedAgents: readonly Pick<Agent, "pubkey" | "picture">[];
  openAgent?: ((pubkey: string) => void) | undefined;
}) {
  const intl = activeIntl();
  const [agents, setAgents] = useState<readonly RemoteAgent[]>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const activeRef = useRef(active);
  activeRef.current = active;
  const refresh = useRef(() => {});
  useLayoutEffect(() => {
    if (!active() || !onOverview) return;
    onOverview(
      loading
        ? { kind: "pending" }
        : agents
          ? agents.length
            ? {
                kind: "filled",
                items: agents.map((agent) => ({
                  key: agent.id,
                  label: agent.name,
                  ...(agentState(agent) === "needs-setup"
                    ? { note: stateLabel("needs-setup") }
                    : {}),
                })),
              }
            : { kind: "empty" }
          : { kind: "failed" },
    );
  }, [active, onOverview, agents, loading]);
  useEffect(() => {
    let request: AbortController | undefined;
    let loaded = false;
    setLoading(true);
    setAgents(undefined);
    setError(undefined);
    const load = (quiet: boolean) => {
      if (!activeRef.current()) return;
      if (request) {
        if (quiet) return;
        request.abort();
      }
      const controller = new AbortController();
      request = controller;
      const current = () => !controller.signal.aborted && activeRef.current();
      // A retry keeps its failure visible; only the initial read uses loading.
      if (!quiet) setRetrying(true);
      void client
        .list(controller.signal)
        .then(
          (rows) => {
            if (current()) {
              loaded = true;
              setAgents(rows);
              setError(undefined);
              setLoading(false);
              setRetrying(false);
            }
          },
          (reason) => {
            if (current()) {
              if (!quiet || !loaded)
                setError(
                  reason instanceof Error
                    ? reason.message
                    : activeIntl().formatMessage(messages.loadFailed),
                );
              setLoading(false);
              setRetrying(false);
            }
          },
        )
        .finally(() => {
          if (request === controller) request = undefined;
        });
    };
    refresh.current = () => load(false);
    const focus = () => load(true);
    load(false);
    window.addEventListener("focus", focus);
    return () => {
      request?.abort();
      refresh.current = () => {};
      window.removeEventListener("focus", focus);
    };
  }, [client]);
  return (
    <section
      data-colmenis-ui=""
      className="flex flex-col gap-3"
      aria-label={intl.formatMessage(messages.remoteAgents)}
    >
      {showHeading && (
        <InlineHeader title={intl.formatMessage(messages.remoteAgents)} />
      )}
      <AgentSection>
        {loading && (
          <p role="status" className="text-body-sm text-secondary">
            {intl.formatMessage(messages.loading)}
          </p>
        )}
        {error && (
          <div role="alert">
            <EmptyState
              icon={<RobotIcon />}
              title={intl.formatMessage(messages.couldNotLoad)}
              description={error}
              action={
                <Button
                  variant="subtle"
                  loading={retrying}
                  onClick={() => refresh.current()}
                >
                  {intl.formatMessage(messages.retry)}
                </Button>
              }
            />
          </div>
        )}
        {agents?.length === 0 && (
          <EmptyState
            icon={<RobotIcon />}
            title={intl.formatMessage(messages.empty)}
            description={intl.formatMessage(messages.emptyHint)}
            action={
              openAgents && (
                <Button
                  variant="prominent"
                  onClick={() => {
                    if (active()) openAgents();
                  }}
                >
                  {intl.formatMessage(messages.openAgents)}
                </Button>
              )
            }
            level={4}
          />
        )}
        {agents && agents.length > 0 && (
          <ul
            className="m-0 list-none p-0"
            aria-label={intl.formatMessage(messages.yourAgents)}
          >
            {agents.map((agent) => (
              <AgentRow
                key={agent.id}
                agent={agent}
                active={active}
                saved={savedAgents.find(
                  ({ pubkey }) => pubkey === agent.pubkey,
                )}
                openAgent={openAgent}
              />
            ))}
          </ul>
        )}
      </AgentSection>
    </section>
  );
}

function AgentSection({ children }: { children: ReactNode }) {
  return (
    <ManagementSection hero={agentsHero} facts={[]}>
      {children}
    </ManagementSection>
  );
}

function AgentRow({
  agent,
  active,
  saved,
  openAgent,
}: {
  agent: RemoteAgent;
  active(): boolean;
  saved?: Pick<Agent, "pubkey" | "picture"> | undefined;
  openAgent?: ((pubkey: string) => void) | undefined;
}) {
  const intl = activeIntl();
  const notify = useToastNotification();
  const state = agentState(agent);
  const copy = async () => {
    if (!active()) return;
    try {
      await writeClipboardText(agent.pubkey);
      if (active()) notify(intl.formatMessage(messages.keyCopied), "success");
    } catch {
      if (active()) notify(intl.formatMessage(messages.copyFailed), "error");
    }
  };
  return (
    <li>
      <ManagementRow
        icon={
          <Avatar
            src={saved?.picture}
            alt=""
            fallback={agent.name}
            fallbackContent={<RobotIcon size={20} />}
            size="fill"
            shape="squircle"
          />
        }
        title={agent.name}
        onOpen={
          saved && openAgent
            ? () => {
                if (active()) openAgent(agent.pubkey);
              }
            : undefined
        }
        detail={intl.formatMessage(messages.detail, {
          model: agent.modelId ?? intl.formatMessage(messages.noModel),
          state: stateLabel(state),
        })}
        status={saved ? intl.formatMessage(messages.inAgents) : undefined}
        actions={
          <MenuRoot>
            <MenuTrigger
              render={
                <IconButton
                  variant="bare"
                  size="sm"
                  shape="row-end"
                  aria-label={intl.formatMessage(messages.moreActions, {
                    name: agent.name,
                  })}
                  icon={<DotsThreeIcon size={18} />}
                />
              }
            />
            <MenuPopup
              align="end"
              aria-label={intl.formatMessage(messages.moreActions, {
                name: agent.name,
              })}
            >
              {saved && openAgent && (
                <MenuItem
                  onClick={() => {
                    if (active()) openAgent(agent.pubkey);
                  }}
                >
                  {intl.formatMessage(messages.viewAgent)}
                </MenuItem>
              )}
              <MenuItem onClick={() => void copy()}>
                {intl.formatMessage(messages.copyKey)}
              </MenuItem>
            </MenuPopup>
          </MenuRoot>
        }
      />
    </li>
  );
}

type AgentState =
  | "revoked"
  | "unknown"
  | "configured"
  | "active"
  | "needs-setup";

// The server leaves the model status out when it couldn't check it.
function agentState(agent: RemoteAgent): AgentState {
  return agent.status === "Revoked"
    ? "revoked"
    : agent.status === "Unknown"
      ? "unknown"
      : agent.status === "Active" && agent.modelSelectionStatus === "valid"
        ? "configured"
        : agent.status === "Active" && agent.modelSelectionStatus === undefined
          ? "active"
          : "needs-setup";
}

function stateLabel(state: AgentState) {
  const intl = activeIntl();
  switch (state) {
    case "revoked":
      return intl.formatMessage(messages.revoked);
    case "unknown":
      return intl.formatMessage(messages.unknown);
    case "configured":
      return intl.formatMessage(messages.configured);
    case "active":
      return intl.formatMessage(messages.active);
    case "needs-setup":
      return intl.formatMessage(messages.needsSetup);
  }
}
