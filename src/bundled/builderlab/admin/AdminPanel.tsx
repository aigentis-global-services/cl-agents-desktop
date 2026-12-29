import { useState, type ReactNode } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Select } from "../../../shared/design-system/ui/Select";
import { Tabs, type TabItem } from "../../../shared/design-system/ui/Tabs";
import {
  BookIcon,
  BuildingIcon,
  ChartBarIcon,
  FolderSimpleIcon,
  GlobeIcon,
  LinkIcon,
  PlugIcon,
  RobotIcon,
  ShieldIcon,
  UsersIcon,
} from "../../../shared/design-system/icons";
import { ManagementHeader } from "../BuilderlabSettings";
import { AgentRequestsView } from "./AgentRequestsView";
import { AgentsView } from "./AgentsView";
import type { AdminClient } from "./client";
import type { AdminCommunity, CommunitiesSource } from "./communities";
import type { OrganizationSummary } from "./schema";
import { CommunitiesView } from "./CommunitiesView";
import { ConnectionsView } from "./ConnectionsView";
import { OrganizationView } from "./OrganizationView";
import { IntegrationsView } from "./IntegrationsView";
import { KnowledgeView } from "./KnowledgeView";
import type { ObjectUploader } from "./upload";
import { LoadFailure } from "./parts";
import { useLoad } from "./use-load";
import { UsageView } from "./UsageView";
import { UsersView } from "./UsersView";
import { WorkspacesView } from "./WorkspacesView";

type Tab =
  | "organization"
  | "workspaces"
  | "users"
  | "agents"
  | "requests"
  | "usage"
  | "connections"
  | "knowledge"
  | "integrations";

/**
 * The organization admin panel. Offered only to an account whose capability
 * says so, which is a courtesy: the server decides on every request. What it
 * shows comes from the server only; where that is not available yet, it says so.
 */
export function AdminPanel({
  client,
  communities,
  preferredOrgId,
  navigation,
  uploader,
}: {
  client: AdminClient;
  /** Sends a knowledge file's bytes to its presigned URL; the page's own
   * `fetch` when absent. */
  uploader?: ObjectUploader | undefined;
  /** Where the organization's communities come from; without it the panel
   * manages workspaces. */
  communities?: CommunitiesSource | undefined;
  /** The organization the person works in; shown first. */
  preferredOrgId?: string | undefined;
  navigation?: ReactNode;
}) {
  const organizations = useLoad(
    (signal) => client.organizations(signal),
    "orgs",
  );
  // A choice made here holds only until the active organization changes
  // elsewhere, which moves the panel with it.
  const [choice, setChoice] = useState<{
    id: string;
    preferred: string | undefined;
  }>();
  const chosen =
    choice && choice.preferred === preferredOrgId ? choice.id : undefined;
  const [tab, setTab] = useState<Tab>("organization");
  // Reading an organization nobody has set up yet sets it up, with its
  // aiGentis-billed model connection: ask before the first read.
  const [setUp, setSetUp] = useState<ReadonlySet<string>>(new Set());
  const heading = (
    <ManagementHeader navigation={navigation} title="Organization" />
  );
  if (organizations.state.kind === "loading")
    return (
      <>
        {heading}
        <LoadingRegion pending label="Loading your organizations">
          <div className="min-h-24" />
        </LoadingRegion>
      </>
    );
  if (organizations.state.kind === "failed")
    return (
      <>
        {heading}
        <LoadFailure
          error={organizations.state.error}
          onRetry={organizations.reload}
          what="your organizations"
        />
      </>
    );
  const list = organizations.state.value;
  if (list.length === 0)
    return (
      <>
        {heading}
        <EmptyState
          icon={<BuildingIcon size={24} aria-hidden="true" />}
          title="No organization to manage"
          description="Your account isn’t an administrator of an organization on this server."
        />
      </>
    );
  const org =
    list.find((o) => o.orgId === chosen) ??
    list.find((o) => o.orgId === preferredOrgId) ??
    list[0];
  if (!org) return heading;
  if (org.status === "not_provisioned" && !setUp.has(org.orgId))
    return (
      <div className="grid gap-4">
        {heading}
        <EmptyState
          icon={<BuildingIcon size={24} aria-hidden="true" />}
          title={`Set up ${org.alias}`}
          description="Colmenis hasn’t set up this organization yet. Setting it up creates its default limits and an aiGentis Bedrock model connection, which aiGentis bills."
          action={
            <Button
              variant="prominent"
              onClick={() => setSetUp(new Set([...setUp, org.orgId]))}
            >
              Set up {org.alias}
            </Button>
          }
        />
      </div>
    );
  return (
    <div className="grid gap-4">
      {heading}
      {list.length > 1 ? (
        <Select
          variant="field"
          label="Organization"
          value={org.orgId}
          onValueChange={(id) => setChoice({ id, preferred: preferredOrgId })}
          groups={[
            {
              label: "",
              options: list.map((o) => ({ value: o.orgId, label: o.alias })),
            },
          ]}
        />
      ) : (
        <InlineHeader level={3} title={org.alias} />
      )}
      <OrganizationTabs
        client={client}
        org={org}
        communities={communities}
        tab={tab}
        onTab={setTab}
        uploader={uploader}
      />
    </div>
  );
}

const ALL_COMMUNITIES = "all";
/** The sections that apply to the whole organization, never to one community. */
const ORGANIZATION_WIDE: readonly Tab[] = [
  "organization",
  "users",
  "connections",
];
/** What a community administrator may open: the communities' own sections. */
const COMMUNITY_SECTIONS: readonly Tab[] = [
  "workspaces",
  "agents",
  "requests",
  "usage",
  "knowledge",
  "integrations",
];

/** The organization's sections. Where Builderlab says which organization each
 * community belongs to, the runtime's settings are per community: a selector
 * picks the community that Community settings, Agents, Usage, Knowledge and
 * Integrations show, and the Workspaces section is replaced by Communities;
 * otherwise workspaces stay. An organization administrator may also pick every
 * community. A community administrator (`admin_scope` "communities" in
 * `orgs/list`) picks only among the communities the admin API names for them
 * and sees none of the organization-wide sections. */
function OrganizationTabs({
  client,
  org,
  communities,
  tab,
  onTab,
  uploader,
}: {
  client: AdminClient;
  org: OrganizationSummary;
  communities: CommunitiesSource | undefined;
  tab: Tab;
  onTab(tab: Tab): void;
  uploader: ObjectUploader | undefined;
}) {
  const { orgId } = org;
  const restricted = org.adminScope === "communities";
  const found = useLoad<readonly AdminCommunity[]>(
    async (signal) => (communities ? communities.list(orgId, signal) : []),
    orgId,
  );
  const listed = found.state.kind === "ready" ? found.state.value : [];
  const mine = new Set(org.communityIds ?? []);
  const byCommunity: readonly AdminCommunity[] | undefined = restricted
    ? listed.filter((c) => mine.has(c.id))
    : listed.length > 0
      ? listed
      : undefined;
  // The choice holds for one organization; an id that is gone reads as none.
  const [picked, setPicked] = useState<{ orgId: string; id: string }>();
  const pickedId = picked?.orgId === orgId ? picked.id : undefined;
  const selected =
    byCommunity?.find((c) => c.id === pickedId) ??
    (restricted ? byCommunity?.[0] : undefined);
  // Agent requests waiting for an answer (D97), counted on their tab; a
  // runtime without them counts none.
  const waiting = useLoad<number>(
    async (signal) =>
      (await client.listAgentDrafts(orgId, {}, signal).catch(() => [])).length,
    orgId,
  );
  const requests = waiting.state.kind === "ready" ? waiting.state.value : 0;
  const visible = (value: string) =>
    !restricted || (COMMUNITY_SECTIONS as readonly string[]).includes(value);
  const shown: Tab = visible(tab) ? tab : "workspaces";
  // What the person may manage decides which sections exist: wait for it.
  if (communities && found.state.kind === "loading")
    return (
      <LoadingRegion pending label="Loading communities">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (restricted && !byCommunity?.length)
    return (
      <EmptyState
        icon={<GlobeIcon size={24} aria-hidden="true" />}
        title="No community to manage"
        description="Your account doesn’t administer a community of this organization."
      />
    );
  const items: TabItem<Tab>[] = [
    {
      value: "organization",
      label: "Organization",
      icon: <ShieldIcon size={16} />,
    },
    {
      value: "workspaces",
      label: byCommunity ? "Community settings" : "Communities",
      icon: byCommunity ? (
        <GlobeIcon size={16} />
      ) : (
        <FolderSimpleIcon size={16} />
      ),
    },
    {
      value: "users",
      label: "Users",
      icon: <UsersIcon size={16} />,
    },
    {
      value: "agents",
      label: "Agents",
      icon: <RobotIcon size={16} />,
    },
    {
      value: "requests",
      label: requests > 0 ? `Agent requests (${requests})` : "Agent requests",
      icon: <RobotIcon size={16} />,
    },
    {
      value: "usage",
      label: "Usage",
      icon: <ChartBarIcon size={16} />,
    },
    {
      value: "connections",
      label: "Connections",
      icon: <PlugIcon size={16} />,
    },
    {
      value: "knowledge",
      label: "Knowledge",
      icon: <BookIcon size={16} />,
    },
    {
      value: "integrations",
      label: "Integrations",
      icon: <LinkIcon size={16} />,
    },
  ];
  return (
    // Seven sections outgrow a narrow settings column: let the strip wrap.
    <div className="grid gap-4 [&_.colmenis-tabs-list]:max-w-full [&_.colmenis-tabs-list]:flex-wrap">
      {byCommunity &&
        (byCommunity.length > 1 || !restricted ? (
          <Select
            variant="field"
            label="Community"
            value={selected?.id ?? ALL_COMMUNITIES}
            onValueChange={(id) => setPicked({ orgId, id })}
            groups={[
              {
                label: "",
                options: [
                  ...(!restricted
                    ? [
                        {
                          value: ALL_COMMUNITIES,
                          label: "All communities",
                        },
                      ]
                    : []),
                  ...byCommunity.map((c) => ({ value: c.id, label: c.name })),
                ],
              },
            ]}
          />
        ) : (
          <InlineHeader level={3} title={byCommunity[0]?.name ?? ""} />
        ))}
      {byCommunity && ORGANIZATION_WIDE.includes(shown) && (
        <p className="m-0 text-body-sm text-subtle">
          This section applies to the whole organization, not to one community.
        </p>
      )}
      <Tabs<Tab>
        variant="capsule"
        label="Organization sections"
        value={shown}
        onValueChange={onTab}
        items={items.filter((item) => visible(item.value))}
        renderPanel={(value) =>
          // Only the shown tab reads, and it reads again each time it is shown.
          value === shown ? (
            value === "organization" ? (
              <OrganizationView key={orgId} client={client} orgId={orgId} />
            ) : value === "workspaces" ? (
              byCommunity ? (
                <CommunitiesView
                  key={orgId}
                  client={client}
                  orgId={orgId}
                  communities={selected ? [selected] : byCommunity}
                  restricted={restricted}
                  agentCreation={communities?.agentCreation}
                />
              ) : (
                <WorkspacesView key={orgId} client={client} orgId={orgId} />
              )
            ) : value === "users" ? (
              <UsersView key={orgId} client={client} orgId={orgId} />
            ) : value === "agents" ? (
              <AgentsView
                key={orgId}
                client={client}
                orgId={orgId}
                communities={byCommunity}
                community={selected}
                restricted={restricted}
              />
            ) : value === "requests" ? (
              <AgentRequestsView
                key={orgId}
                client={client}
                orgId={orgId}
                communities={byCommunity}
                community={selected}
                onAnswered={waiting.reload}
              />
            ) : value === "usage" ? (
              <UsageView
                key={orgId}
                client={client}
                orgId={orgId}
                community={selected}
                restricted={restricted}
              />
            ) : value === "integrations" ? (
              <IntegrationsView
                key={orgId}
                client={client}
                orgId={orgId}
                community={selected}
                readOnly={restricted}
              />
            ) : value === "knowledge" ? (
              <KnowledgeView
                key={orgId}
                client={client}
                orgId={orgId}
                community={selected}
                communities={byCommunity}
                readOnly={restricted}
                {...(uploader ? { uploader } : {})}
              />
            ) : (
              <ConnectionsView key={orgId} client={client} orgId={orgId} />
            )
          ) : null
        }
      />
    </div>
  );
}
