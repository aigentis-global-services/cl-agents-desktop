// Who besides its owner, and which channels' members, may instruct a remote
// agent, kept by Builderlab.
import {
  type ComponentType,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { HostedAgentAccess } from "../../../features/agents/AgentAccess";
import type { Agent, AgentViewProps } from "../../../features/agents/service";
import { useRelayConnection } from "../../../features/relay/react";
import type { RelayData } from "../../../features/relay/service";
import { Button } from "../../../shared/design-system/ui/Button";
import type { AgentClient, RemoteAgent } from "../agents/client";
import type { BuilderlabSession } from "../session";
import { SignInAction } from "./SignInAction";

const messages = defineMessages({
  notFound: {
    id: "builderlabAgents.access.notFound",
    defaultMessage: "Agent not found in this Builderlab account.",
  },
  retry: { id: "builderlabAgents.access.retry", defaultMessage: "Retry" },
  loading: {
    id: "builderlabAgents.access.loading",
    defaultMessage: "Loading…",
  },
  signIn: {
    id: "builderlabAgents.access.signIn",
    defaultMessage:
      "Sign in to see and choose who can send this agent instructions.",
  },
});

export function createAccessTab(
  relay: RelayData,
  client: AgentClient,
  session: BuilderlabSession,
): ComponentType<AgentViewProps> {
  /** One account's view of one agent; mounted afresh for another. */
  function Access({ agent, retry }: { agent: Agent; retry(): void }) {
    const connection = useRelayConnection(relay);
    const [remote, setRemote] = useState<RemoteAgent>();
    const [error, setError] = useState("");
    useEffect(() => {
      const abort = new AbortController();
      void client
        .list(abort.signal)
        .then((agents) => {
          const row = agents.find(({ pubkey }) => pubkey === agent.pubkey);
          if (!row)
            throw new Error(activeIntl().formatMessage(messages.notFound));
          if (!abort.signal.aborted) setRemote(row);
        })
        .catch((reason: unknown) => {
          if (!abort.signal.aborted)
            setError(reason instanceof Error ? reason.message : String(reason));
        });
      return () => abort.abort();
    }, [agent.pubkey]);
    if (error)
      return (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className="colmenis-field-error">
            {error}
          </p>
          <Button onClick={retry}>
            {activeIntl().formatMessage(messages.retry)}
          </Button>
        </div>
      );
    if (!remote)
      return (
        <p role="status" className="text-body-sm text-subtle">
          {activeIntl().formatMessage(messages.loading)}
        </p>
      );
    return (
      <HostedAgentAccess
        agent={agent}
        allowed={remote.allowedPubkeys}
        channels={remote.allowedChannels}
        // Leaving the tab must not cut off a save the owner asked for. What
        // was saved becomes the base the next save is compared with.
        save={async (change) => {
          await client.updateAccess(
            remote,
            change,
            new AbortController().signal,
          );
          setRemote(
            (row) =>
              row && {
                ...row,
                ...(change.allowed && { allowedPubkeys: change.allowed }),
                ...(change.channels && { allowedChannels: change.channels }),
              },
          );
        }}
        session={connection.status === "ready" ? connection.session : undefined}
      />
    );
  }
  return function AccessTab({ agent }) {
    const login = useSyncExternalStore(session.subscribe, session.snapshot);
    const [attempt, setAttempt] = useState(0);
    if (login.status !== "signed-in")
      return (
        <div className="grid justify-items-start gap-2">
          <p className="text-body-sm text-subtle">
            {activeIntl().formatMessage(messages.signIn)}
          </p>
          <SignInAction session={session} />
        </div>
      );
    return (
      <Access
        key={`${agent.pubkey}/${login.account?.subject ?? ""}/${attempt}`}
        agent={agent}
        retry={() => setAttempt((value) => value + 1)}
      />
    );
  };
}
