import { useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { GlobeIcon } from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { CommunitySettingsForm } from "./CommunitySettingsForm";
import { LoadFailure } from "./parts";
import type { CommunitySettings, Connection } from "./schema";
import { useLoad } from "./use-load";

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
}: {
  client: AdminClient;
  orgId: string;
  communities: readonly AdminCommunity[];
  /** The reader administers only these communities: connections are an
   * organization administrator's, so they are not read. */
  restricted?: boolean;
}) {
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
      knowledge: await client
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
        title="Communities"
        subtitle="What the agents of each community may use: harnesses, models, limits and budgets."
      />
      {failure !== undefined && (
        <LoadFailure
          error={failure}
          onRetry={() => setFailure(undefined)}
          what="the community’s settings"
        />
      )}
      {connections.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          Model connections couldn’t be loaded, so settings can’t be edited
          right now.
        </p>
      )}
      {connections.state.kind === "loading" && (
        <LoadingRegion pending label="Loading model connections">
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
                <Button
                  size="sm"
                  aria-label={`Settings of ${community.name}`}
                  loading={opening === community.id}
                  disabled={
                    connections.state.kind !== "ready" ||
                    shared.state.kind !== "ready"
                  }
                  onClick={() => void open(community)}
                >
                  Settings
                </Button>
              }
            />
          </li>
        ))}
      </ul>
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
                notice:
                  "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
              })
            }
          />
        )}
    </div>
  );
}
