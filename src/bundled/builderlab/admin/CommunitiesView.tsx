import { useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { GlobeIcon } from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import { AgentCreationForm } from "./AgentCreationForm";
import type { AdminCommunity, AgentCreationPort } from "./communities";
import { CommunitySettingsForm } from "./CommunitySettingsForm";
import { commonText } from "./common-text";
import { LoadFailure } from "./parts";
import type { CommunitySettings, Connection } from "./schema";
import { useLoad } from "./use-load";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const communitiesText = plain(
  defineMessages({
    subtitle: {
      id: "admin.communities.subtitle",
      defaultMessage:
        "What the agents of each community may use: harnesses, models, limits and budgets.",
    },
    loadWhat: {
      id: "admin.communities.loadWhat",
      defaultMessage: "the community’s settings",
    },
    connectionsFailed: {
      id: "admin.communities.connectionsFailed",
      defaultMessage:
        "Model connections couldn’t be loaded, so settings can’t be edited right now.",
    },
    loadingConnections: {
      id: "admin.communities.loadingConnections",
      defaultMessage: "Loading model connections",
    },
    agentCreationAria: {
      id: "admin.communities.agentCreationAria",
      defaultMessage: "Agent creation in {name}",
    },
    agentCreation: {
      id: "admin.communities.agentCreation",
      defaultMessage: "Agent creation",
    },
    settingsAria: {
      id: "admin.communities.settingsAria",
      defaultMessage: "Settings of {name}",
    },
    settings: { id: "admin.communities.settings", defaultMessage: "Settings" },
  }),
);

type Dialog = {
  community: AdminCommunity;
  settings: CommunitySettings;
  notice?: string;
};

/** The organization's communities and what each lets its agents use. The
 * runtime keeps these settings per community, so this takes the place of the
 * workspaces list once Builderlab tells which organization a community has. */
export function CommunitiesView({
  client,
  orgId,
  communities,
  restricted = false,
  agentCreation,
}: {
  client: AdminClient;
  orgId: string;
  communities: readonly AdminCommunity[];
  /** Who may create agents, from Builderlab; without it the action is not offered. */
  agentCreation?: AgentCreationPort | undefined;
  /** The reader administers only these communities: connections are an
   * organization administrator's, so they are not read. */
  restricted?: boolean;
}) {
  const intl = activeIntl();
  // The form offers these connections, so it waits for them.
  const connections = useLoad<Connection[]>(async (signal) => {
    const all: Connection[] = [];
    if (restricted) return all;
    let cursor: string | undefined;
    do {
      const page = await client.listConnections(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  }, orgId);
  // What a community may share; where they are not served the form omits them.
  const shared = useLoad(
    async (signal) => ({
      // A community administrator may only list the bases of one community.
      knowledge: restricted
        ? (
            await Promise.all(
              communities.map((community) =>
                client
                  .listKnowledge(orgId, signal, { communityId: community.id })
                  .then((list) => list.knowledge)
                  .catch(() => []),
              ),
            )
          ).flat()
        : await client
            .listKnowledge(orgId, signal)
            .then((list) => list.knowledge)
            .catch(() => []),
      integrations: await client
        .listIntegrations(orgId, signal)
        .then((list) => list.integrations)
        .catch(() => []),
    }),
    orgId,
  );
  // The organization's per-person agent limit, shown read-only; a community
  // administrator is told none, and a server without it says nothing.
  const personLimit = useLoad<number | undefined>(
    async (signal) =>
      agentCreation
        ? await client
            .quotas(orgId, signal)
            .then((report) => report.org?.quota.maxAgentsPerMember)
            .catch(() => undefined)
        : undefined,
    orgId,
  );
  const [creating, setCreating] = useState<AdminCommunity>();
  const [dialog, setDialog] = useState<Dialog>();
  const [opening, setOpening] = useState<string>();
  const [failure, setFailure] = useState<unknown>();

  const open = async (community: AdminCommunity) => {
    setOpening(community.id);
    setFailure(undefined);
    try {
      const settings = await client.getCommunitySettings(
        orgId,
        community.id,
        new AbortController().signal,
      );
      setDialog({ community, settings });
    } catch (error) {
      setFailure(error);
    } finally {
      setOpening(undefined);
    }
  };

  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(commonText.communities)}
        subtitle={intl.formatMessage(communitiesText.subtitle)}
      />
      {failure !== undefined && (
        <LoadFailure
          error={failure}
          onRetry={() => setFailure(undefined)}
          what={intl.formatMessage(communitiesText.loadWhat)}
        />
      )}
      {connections.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(communitiesText.connectionsFailed)}
        </p>
      )}
      {connections.state.kind === "loading" && (
        <LoadingRegion
          pending
          label={intl.formatMessage(communitiesText.loadingConnections)}
        >
          <div className="min-h-8" />
        </LoadingRegion>
      )}
      <ul className="m-0 grid list-none gap-2 p-0">
        {communities.map((community) => (
          <li key={community.id}>
            <ManagementRow
              icon={<GlobeIcon size={20} />}
              title={community.name}
              detail={community.host}
              actions={
                <>
                  {agentCreation && (
                    <Button
                      size="sm"
                      aria-label={intl.formatMessage(
                        communitiesText.agentCreationAria,
                        { name: community.name },
                      )}
                      onClick={() => setCreating(community)}
                    >
                      {intl.formatMessage(communitiesText.agentCreation)}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    aria-label={intl.formatMessage(
                      communitiesText.settingsAria,
                      {
                        name: community.name,
                      },
                    )}
                    loading={opening === community.id}
                    disabled={
                      connections.state.kind !== "ready" ||
                      shared.state.kind !== "ready"
                    }
                    onClick={() => void open(community)}
                  >
                    {intl.formatMessage(communitiesText.settings)}
                  </Button>
                </>
              }
            />
          </li>
        ))}
      </ul>
      {creating && agentCreation && (
        <AgentCreationForm
          key={creating.id}
          source={agentCreation}
          communityId={creating.id}
          name={creating.name}
          limit={
            personLimit.state.kind === "ready"
              ? personLimit.state.value
              : undefined
          }
          onClose={() => setCreating(undefined)}
          onSaved={() => setCreating(undefined)}
        />
      )}
      {dialog &&
        connections.state.kind === "ready" &&
        shared.state.kind === "ready" && (
          <CommunitySettingsForm
            key={`${dialog.settings.communityId}:${dialog.settings.revision}`}
            client={client}
            orgId={orgId}
            name={dialog.community.name}
            settings={dialog.settings}
            restricted={restricted}
            notice={dialog.notice}
            connections={connections.state.value}
            knowledge={shared.state.value.knowledge}
            integrations={shared.state.value.integrations}
            onClose={() => setDialog(undefined)}
            onSaved={() => setDialog(undefined)}
            onLatest={(latest) =>
              setDialog({
                community: dialog.community,
                settings: latest,
                notice: intl.formatMessage(commonText.latestNotice),
              })
            }
          />
        )}
    </div>
  );
}
