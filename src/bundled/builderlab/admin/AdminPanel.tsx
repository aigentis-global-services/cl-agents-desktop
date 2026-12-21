import { useState, type ReactNode } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Select } from "../../../shared/design-system/ui/Select";
import { Tabs } from "../../../shared/design-system/ui/Tabs";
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
import { AgentsView } from "./AgentsView";
import type { AdminClient } from "./client";
import type { AdminCommunity, CommunitiesSource } from "./communities";
import { CommunitiesView } from "./CommunitiesView";
import { ConnectionsView } from "./ConnectionsView";
import { OrganizationView } from "./OrganizationView";
import { IntegrationsView } from "./IntegrationsView";
import { KnowledgeView } from "./KnowledgeView";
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
}: {
  client: AdminClient;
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
        orgId={org.orgId}
        communities={communities}
        tab={tab}
        onTab={setTab}
      />
    </div>
  );
}

/** The organization's sections. Where Builderlab says which organization each
 * community belongs to, the runtime's settings are per community and the
 * Workspaces section is replaced by Communities; otherwise workspaces stay. */
function OrganizationTabs({
  client,
  orgId,
  communities,
  tab,
  onTab,
}: {
  client: AdminClient;
  orgId: string;
  communities: CommunitiesSource | undefined;
  tab: Tab;
  onTab(tab: Tab): void;
}) {
  const found = useLoad<readonly AdminCommunity[]>(
    async (signal) => (communities ? communities.list(orgId, signal) : []),
    orgId,
  );
  const byCommunity =
    found.state.kind === "ready" && found.state.value.length > 0
      ? found.state.value
      : undefined;
  return (
    // Seven sections outgrow a narrow settings column: let the strip wrap.
    <div className="grid [&_.colmenis-tabs-list]:max-w-full [&_.colmenis-tabs-list]:flex-wrap">
      <Tabs<Tab>
        variant="capsule"
        label="Organization sections"
        value={tab}
        onValueChange={onTab}
        items={[
          {
            value: "organization",
            label: "Organization",
            icon: <ShieldIcon size={16} />,
          },
          {
            value: "workspaces",
            label: byCommunity ? "Community settings" : "Workspaces",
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
        ]}
        renderPanel={(value) =>
          // Only the shown tab reads, and it reads again each time it is shown.
          value === tab ? (
            value === "organization" ? (
              <OrganizationView key={orgId} client={client} orgId={orgId} />
            ) : value === "workspaces" ? (
              byCommunity ? (
                <CommunitiesView
                  key={orgId}
                  client={client}
                  orgId={orgId}
                  communities={byCommunity}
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
              />
            ) : value === "usage" ? (
              <UsageView key={orgId} client={client} orgId={orgId} />
            ) : value === "integrations" ? (
              <IntegrationsView key={orgId} client={client} orgId={orgId} />
            ) : value === "knowledge" ? (
              <KnowledgeView key={orgId} client={client} orgId={orgId} />
            ) : (
              <ConnectionsView key={orgId} client={client} orgId={orgId} />
            )
          ) : null
        }
      />
    </div>
  );
}
