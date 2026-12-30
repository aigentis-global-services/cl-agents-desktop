import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl, activeRichIntl } from "../../../i18n/intl";
import type { AgentViewProps } from "../../../features/agents/service";
import { AgentExecutionNote } from "../../../features/agents/AgentExecutionNote";
import { executionCopy } from "../../../features/agents/execution-location";
import { PreferenceRow } from "../../../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../../../shared/design-system/ui/SettingsGroup";
import inlineStyles from "../../../shared/InlineReference.module.css";
import type { AgentClient, RemoteAgent } from "../agents/client";
import { sessionSite, type BuilderlabSession } from "../session";
import { ModelSettings } from "./ModelSettings";

const messages = plain(
  defineMessages({
    notFound: {
      id: "builderlabAgents.access.notFound",
      defaultMessage: "Agent not found in this Builderlab account.",
    },
    activeOnly: {
      id: "builderlabAgents.settings.activeOnly",
      defaultMessage: "Only Active agents can have their settings edited.",
    },
    runsOn: {
      id: "builderlabAgents.settings.runsOn",
      defaultMessage:
        "Runs on a Builderlab machine. <link>See usage and billing</link>.",
    },
    runtime: {
      id: "builderlabAgents.settings.runtime",
      defaultMessage: "Runtime",
    },
    hosted: {
      id: "builderlabAgents.settings.hosted",
      defaultMessage: "Hosted and managed by <link>Builderlab</link>.",
    },
    workspace: {
      id: "builderlabAgents.settings.workspace",
      defaultMessage: "Workspace",
    },
    workspaceHint: {
      id: "builderlabAgents.settings.workspaceHint",
      defaultMessage:
        "Remote runtime shared with your other agents in this workspace by default. {description}",
    },
    scope: {
      id: "builderlabAgents.settings.scope",
      defaultMessage: "Session scope",
    },
    scopeValue: {
      id: "builderlabAgents.settings.scopeValue",
      defaultMessage: "One session per thread",
    },
  }),
);

/** Hosted settings belong to Builderlab, rather than Agents' local config. */
export function createSettingsTab(
  client: AgentClient,
  session: BuilderlabSession,
  openIdentity?: () => void,
) {
  function Editor({
    pubkey,
    retry,
    harnessControl,
  }: {
    pubkey: string;
    retry(): void;
    harnessControl: (action: ReactNode) => ReactNode;
  }) {
    const login = useSyncExternalStore(session.subscribe, session.snapshot);
    const [loaded, setLoaded] = useState<{
      agent: RemoteAgent;
      subject: string;
      email: string;
    }>();
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState<unknown>("");
    useEffect(() => {
      if (loaded || login.status !== "signed-in") return;
      setBusy(true);
      setError("");
      const current = new AbortController();
      const load = async () => {
        // Retire a discarded mount before starting host I/O.
        await Promise.resolve();
        current.signal.throwIfAborted();
        const credential = session.credential();
        const remote = (await client.list(current.signal)).find(
          (row) => row.pubkey === pubkey,
        );
        current.signal.throwIfAborted();
        if (session.credential() !== credential)
          throw new DOMException("Builderlab session changed.", "AbortError");
        if (!remote)
          throw new Error(activeIntl().formatMessage(messages.notFound));
        if (remote.status !== "Active")
          throw new Error(activeIntl().formatMessage(messages.activeOnly));
        setLoaded({
          agent: remote,
          subject: credential.account.subject,
          email: credential.account.email,
        });
      };
      void load()
        .catch((reason: unknown) => {
          if (!current.signal.aborted) setError(reason);
        })
        .finally(() => {
          if (!current.signal.aborted) setBusy(false);
        });
      return () => current.abort();
    }, [pubkey, login, loaded]);
    return (
      <ModelSettings
        client={client}
        session={session}
        openIdentity={openIdentity}
        settings={
          loaded ?? {
            pending: busy && login.status === "signed-in",
            error,
            retry,
          }
        }
        harnessControl={harnessControl}
      />
    );
  }
  return function Settings({
    agent,
    settingsSection,
    settingsContent,
    settingsHost,
  }: AgentViewProps) {
    const intl = activeIntl();
    const [revision, setRevision] = useState(0);
    const login = useSyncExternalStore(session.subscribe, session.snapshot);
    const signedIn = login.status === "signed-in";
    return (
      <div className="grid gap-4">
        {settingsSection !== "runtime" && signedIn && (
          <AgentExecutionNote
            runtime={agent.type}
            description={activeRichIntl().formatMessage(messages.runsOn, {
              link: (label: ReactNode[]) => (
                <a
                  key="usage"
                  className={inlineStyles.link}
                  href={sessionSite(session)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {label}
                </a>
              ),
            })}
          />
        )}
        {settingsSection !== "runtime" && (
          <Editor
            key={`${agent.pubkey}/${revision}`}
            pubkey={agent.pubkey}
            retry={() => setRevision((value) => value + 1)}
            harnessControl={(action) =>
              settingsHost?.typeControl?.(false, action)
            }
          />
        )}
        {settingsSection !== "identity" && (
          <>
            <SettingsGroup>
              <PreferenceRow
                title={intl.formatMessage(messages.runtime)}
                subtitle={activeRichIntl().formatMessage(messages.hosted, {
                  link: (label: ReactNode[]) => (
                    <a
                      key="builderlab"
                      className={inlineStyles.link}
                      href={sessionSite(session)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {label}
                    </a>
                  ),
                })}
              />
              {signedIn && (
                <PreferenceRow
                  title={intl.formatMessage(messages.workspace)}
                  subtitle={intl.formatMessage(messages.workspaceHint, {
                    description: executionCopy.remote.description,
                  })}
                />
              )}
              <PreferenceRow
                title={intl.formatMessage(messages.scope)}
                subtitle={intl.formatMessage(messages.scopeValue)}
              />
            </SettingsGroup>
            {settingsContent}
          </>
        )}
      </div>
    );
  };
}
