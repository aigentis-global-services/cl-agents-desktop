import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { ExternalApps } from "./external-connection";
import {
  externalMcpEnabled,
  fullAgentAccess,
  legacyRequest,
} from "./external-connection";
import type { Agents } from "./service";
import type { Communities } from "../communities/service";
import type { RelayData } from "../relay/service";
import type { RelaySession } from "../relay/session";
import { useAgentChoices } from "./use-choices";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Button } from "../../shared/design-system/ui/Button";
import { Select } from "../../shared/design-system/ui/Select";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    selectConnected: {
      id: "agents.externalAuth.selectConnected",
      defaultMessage: "Select a connected community to authorize this app.",
    },
    notEnabledSelect: {
      id: "agents.externalAuth.notEnabledSelect",
      defaultMessage:
        "External apps are not enabled for this community. Select an enabled community.",
    },
    failed: {
      id: "agents.externalAuth.failed",
      defaultMessage: "External app authorization failed",
    },
    deny: { id: "agents.externalAuth.deny", defaultMessage: "Deny" },
    authorizeApp: {
      id: "agents.externalAuth.authorizeApp",
      defaultMessage: "Authorize app",
    },
    requests: {
      id: "agents.externalAuth.requests",
      defaultMessage: "{client} requests access.",
    },
    nameNote: {
      id: "agents.externalAuth.nameNote",
      defaultMessage:
        "The requesting app supplies its name. Authorize it only if you started setup in that app.",
    },
    replaces: {
      id: "agents.externalAuth.replaces",
      defaultMessage:
        "Authorization replaces access for {client}. Switching communities ends that access immediately, even if you then select Deny.",
    },
    community: {
      id: "agents.externalAuth.community",
      defaultMessage: "Community",
    },
    selectCommunity: {
      id: "agents.externalAuth.selectCommunity",
      defaultMessage: "Select a community",
    },
    yourCommunities: {
      id: "agents.externalAuth.yourCommunities",
      defaultMessage: "Your communities",
    },
    notEnabledHere: {
      id: "agents.externalAuth.notEnabledHere",
      defaultMessage: "External apps are not enabled here.",
    },
    fullAccess: {
      id: "agents.externalAuth.fullAccess",
      defaultMessage:
        "Full access as the selected agent: the app can use every Colmenis tool the agent has, including tools plugins add later. It reads, posts and manages channels where the agent can, uses its memory, attention and Git access to its community's repositories, wakes the agent in its conversations, runs worker tasks the agent has access to, and can change Colmenis settings on this device. It can post any file the agent can read on this device, including outside its workspace. It can disable plugins; installing, updating, enabling or removing one needs your confirmation. Keys stay in Colmenis.{renewable, select, true { The app can renew valid approval for another 30 days. Approval expires after 30 days without renewal. The app can restore this access after either app restarts. You can revoke it in External apps.} other {}}",
    },
    enableAgents: {
      id: "agents.externalAuth.enableAgents",
      defaultMessage:
        "Enable Agents in Colmenis desktop to authorize external apps.",
    },
    authorize: {
      id: "agents.externalAuth.authorize",
      defaultMessage: "Authorize",
    },
    agent: { id: "agents.externalAuth.agent", defaultMessage: "Agent" },
    selectAgent: {
      id: "agents.externalAuth.selectAgent",
      defaultMessage: "Select an agent",
    },
    agentsHere: {
      id: "agents.externalAuth.agentsHere",
      defaultMessage: "Agents on this device",
    },
    unavailableCopy: {
      id: "agents.externalAuth.unavailableCopy",
      defaultMessage: "Unavailable in this copy of Colmenis.",
    },
    enableRuntime: {
      id: "agents.externalAuth.enableRuntime",
      defaultMessage:
        "Enable its runtime plugin, or use the Colmenis copy that runs this agent. You can deny this request and start setup there.",
    },
    noEligible: {
      id: "agents.externalAuth.noEligible",
      defaultMessage:
        "No eligible agent runs here. Start an agent in this community. Protected agents cannot use external connections.",
    },
  }),
);

type ConsentProps = { connection: ExternalApps; communities: Communities };
export function ExternalAuthorizationDialog({
  connection,
  agents,
  communities,
  relay,
}: ConsentProps & { agents: Agents; relay: RelayData }) {
  const state = useSyncExternalStore(connection.subscribe, connection.snapshot);
  const client = useSyncExternalStore(
    communities.subscribe,
    communities.snapshot,
  );
  const transport = useSyncExternalStore(relay.subscribe, relay.snapshot);
  const pending = state.pending;
  useEffect(() => {
    if (pending && client.viewer !== pending.viewer)
      void connection.deny().catch(() => {});
  }, [pending, client.viewer, connection]);
  return (
    <>
      {pending &&
        (!fullAgentAccess(pending.request.scope) ? (
          <ConsentDialog connection={connection} communities={communities}>
            <p role="status" className="m-0 text-body-sm text-secondary">
              {legacyRequest()}
            </p>
          </ConsentDialog>
        ) : transport.status === "ready" &&
          client.viewer === pending.viewer &&
          externalMcpEnabled(client.selected) ? (
          <ReadyConsent
            key={transport.scope}
            session={transport.session}
            agents={agents}
            connection={connection}
            communities={communities}
          />
        ) : (
          <ConsentDialog connection={connection} communities={communities}>
            <p role="status" className="m-0 text-body-sm text-secondary">
              {externalMcpEnabled(client.selected)
                ? t(txt.selectConnected)
                : t(txt.notEnabledSelect)}
            </p>
          </ConsentDialog>
        ))}
      {state.error && (
        <ToastNotice
          title={t(txt.failed)}
          description={state.error}
          onDismiss={connection.clearError}
        />
      )}
    </>
  );
}
function ConsentDialog({
  connection,
  communities,
  actions,
  children,
}: ConsentProps & { actions?: ReactNode; children: ReactNode }) {
  const state = useSyncExternalStore(connection.subscribe, connection.snapshot);
  const client = useSyncExternalStore(
    communities.subscribe,
    communities.snapshot,
  );
  const request = state.pending?.request;
  const deny = (
    <Button
      variant="outline"
      onClick={() => void connection.deny().catch(() => {})}
    >
      {t(txt.deny)}
    </Button>
  );
  return (
    <Dialog
      open={!!request}
      title={t(txt.authorizeApp)}
      description={
        request ? t(txt.requests, { client: request.client }) : undefined
      }
      size="compact"
      actions={actions ?? deny}
      onOpenChange={(open) => {
        if (!open) void connection.deny().catch(() => {});
      }}
    >
      {request && (
        <div className="grid gap-4">
          <p className="m-0 text-body-sm text-secondary">{t(txt.nameNote)}</p>
          {state.grant && state.grant.phase !== "ended" && (
            <p className="m-0 text-body-sm text-secondary">
              {t(txt.replaces, { client: state.grant.client })}
            </p>
          )}
          <Select
            label={t(txt.community)}
            variant="field"
            value={client.selected ?? ""}
            placeholder={t(txt.selectCommunity)}
            groups={[
              {
                label: t(txt.yourCommunities),
                options: client.memberships.map((membership) => ({
                  value: membership.id,
                  label: membership.name,
                  disabled: !externalMcpEnabled(membership.id),
                  description: externalMcpEnabled(membership.id)
                    ? undefined
                    : t(txt.notEnabledHere),
                })),
              },
            ]}
            onValueChange={(id) => communities.select(id)}
          />
          {fullAgentAccess(request.scope) && (
            <p className="m-0 text-body-sm text-secondary">
              {t(txt.fullAccess, { renewable: String(request.version === 2) })}
            </p>
          )}
          {children}
          {!state.available && (
            <p role="alert" className="m-0 text-body-sm text-danger">
              {t(txt.enableAgents)}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
function ReadyConsent({
  session,
  agents,
  connection,
  communities,
}: ConsentProps & { session: RelaySession; agents: Agents }) {
  const choices = useAgentChoices(session, false, true);
  const inventory = useSyncExternalStore(agents.subscribe, agents.snapshot);
  const availability = useSyncExternalStore(agents.subscribe, () =>
    JSON.stringify(
      agents
        .snapshot()
        .agents.filter((agent) => agents.canConnectExternal(agent.key))
        .map((agent) => agent.key),
    ),
  );
  const available = new Set<string>(JSON.parse(availability));
  const state = useSyncExternalStore(connection.subscribe, connection.snapshot);
  const [selected, setSelected] = useState("");
  const eligible = inventory.agents.filter(
    (agent) =>
      agent.place === "here" &&
      !agent.deleting &&
      !agent.protection &&
      choices.selectable.some((choice) => choice.pubkey === agent.pubkey),
  );
  const usable = eligible.filter((agent) => available.has(agent.key));
  const chosen = selected
    ? usable.find((agent) => agent.key === selected)
    : usable.length === 1
      ? usable[0]
      : undefined;
  return (
    <ConsentDialog
      connection={connection}
      communities={communities}
      actions={
        <>
          <Button
            variant="outline"
            onClick={() => void connection.deny().catch(() => {})}
          >
            {t(txt.deny)}
          </Button>
          <Button
            disabled={!chosen || !state.available}
            onClick={() => {
              if (chosen && agents.canConnectExternal(chosen.key))
                void connection.approve(chosen.key);
            }}
          >
            {t(txt.authorize)}
          </Button>
        </>
      }
    >
      <Select
        label={t(txt.agent)}
        variant="field"
        placeholder={t(txt.selectAgent)}
        value={chosen?.key ?? ""}
        groups={[
          {
            label: t(txt.agentsHere),
            options: eligible.map((agent) => ({
              value: agent.key,
              label: agent.name,
              disabled: !available.has(agent.key),
              description: available.has(agent.key)
                ? undefined
                : t(txt.unavailableCopy),
            })),
          },
        ]}
        onValueChange={setSelected}
      />
      {usable.length < eligible.length && (
        <p className="m-0 text-body-sm text-secondary">
          {t(txt.enableRuntime)}
        </p>
      )}
      {!eligible.length && (
        <p className="m-0 text-body-sm text-secondary">{t(txt.noEligible)}</p>
      )}
    </ConsentDialog>
  );
}
