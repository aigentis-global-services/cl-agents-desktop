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
import { commonText } from "./common-text";
import { linkText } from "../channel-links/text";
import { LoadFailure } from "./parts";
import { ChannelLinksView } from "../channel-links/ChannelLinksView";
import type { ChannelLinksClient } from "../channel-links/client";
import type { LinkableChannel } from "../channel-links/RequestLinkDialog";
import { useLoad } from "./use-load";
import { UsageView } from "./UsageView";
import { UsersView } from "./UsersView";
import { WorkspacesView } from "./WorkspacesView";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const panelText = plain(
  defineMessages({
    organization: {
      id: "admin.panel.organization",
      defaultMessage: "Organization",
    },
    loadingOrganizations: {
      id: "admin.panel.loadingOrganizations",
      defaultMessage: "Loading your organizations",
    },
    loadWhat: {
      id: "admin.panel.loadWhat",
      defaultMessage: "your organizations",
    },
    noOrganization: {
      id: "admin.panel.noOrganization",
      defaultMessage: "No organization to manage",
    },
    noOrganizationDescription: {
      id: "admin.panel.noOrganizationDescription",
      defaultMessage:
        "Your account isn’t an administrator of an organization on this server.",
    },
    setUpTitle: {
      id: "admin.panel.setUpTitle",
      defaultMessage: "Set up {alias}",
    },
    setUpDescription: {
      id: "admin.panel.setUpDescription",
      defaultMessage:
        "Colmenis hasn’t set up this organization yet. Setting it up creates its default limits and an aiGentis Bedrock model connection, which aiGentis bills.",
    },
    loadingCommunities: {
      id: "admin.panel.loadingCommunities",
      defaultMessage: "Loading communities",
    },
    noCommunity: {
      id: "admin.panel.noCommunity",
      defaultMessage: "No community to manage",
    },
    noCommunityDescription: {
      id: "admin.panel.noCommunityDescription",
      defaultMessage:
        "Your account doesn’t administer a community of this organization.",
    },
    tabCommunitySettings: {
      id: "admin.panel.tabCommunitySettings",
      defaultMessage: "Community settings",
    },
    tabUsers: { id: "admin.panel.tabUsers", defaultMessage: "Users" },
    tabAgentRequests: {
      id: "admin.panel.tabAgentRequests",
      defaultMessage: "Agent requests",
    },
    tabAgentRequestsCount: {
      id: "admin.panel.tabAgentRequestsCount",
      defaultMessage: "Agent requests ({count})",
    },
    tabUsage: { id: "admin.panel.tabUsage", defaultMessage: "Usage" },
    tabConnections: {
      id: "admin.panel.tabConnections",
      defaultMessage: "Connections",
    },
    tabKnowledge: {
      id: "admin.panel.tabKnowledge",
      defaultMessage: "Knowledge",
    },
    tabIntegrations: {
      id: "admin.panel.tabIntegrations",
      defaultMessage: "Integrations",
    },
    allCommunities: {
      id: "admin.panel.allCommunities",
      defaultMessage: "All communities",
    },
    organizationWide: {
      id: "admin.panel.organizationWide",
      defaultMessage:
        "This section applies to the whole organization, not to one community.",
    },
    sections: {
      id: "admin.panel.sections",
      defaultMessage: "Organization sections",
    },
  }),
);

type Tab =
  | "organization"
  | "workspaces"
  | "users"
  | "agents"
  | "requests"
  | "usage"
  | "connections"
  | "knowledge"
  | "integrations"
  | "links";

/** Shared channels, where Builderlab serves them. */
export type AdminLinks = Readonly<{
  client: ChannelLinksClient;
  channelsOf(host: string): readonly LinkableChannel[] | undefined;
}>;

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
  links,
}: {
  client: AdminClient;
  links?: AdminLinks | undefined;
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
  const intl = activeIntl();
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
    <ManagementHeader
      navigation={navigation}
      title={intl.formatMessage(panelText.organization)}
    />
  );
  if (organizations.state.kind === "loading")
    return (
      <>
        {heading}
        <LoadingRegion
          pending
          label={intl.formatMessage(panelText.loadingOrganizations)}
        >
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
          what={intl.formatMessage(panelText.loadWhat)}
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
          title={intl.formatMessage(panelText.noOrganization)}
          description={intl.formatMessage(panelText.noOrganizationDescription)}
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
          title={intl.formatMessage(panelText.setUpTitle, { alias: org.alias })}
          description={intl.formatMessage(panelText.setUpDescription)}
          action={
            <Button
              variant="prominent"
              onClick={() => setSetUp(new Set([...setUp, org.orgId]))}
            >
              {intl.formatMessage(panelText.setUpTitle, { alias: org.alias })}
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
          label={intl.formatMessage(panelText.organization)}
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
        links={links}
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
  "links",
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
  links,
}: {
  client: AdminClient;
  links: AdminLinks | undefined;
  org: OrganizationSummary;
  communities: CommunitiesSource | undefined;
  tab: Tab;
  onTab(tab: Tab): void;
  uploader: ObjectUploader | undefined;
}) {
  const intl = activeIntl();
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
  // Channel links belong to a community, so they need the communities.
  const linksShown = !!links && !!byCommunity?.length;
  const visible = (value: string) =>
    (value !== "links" || linksShown) &&
    (!restricted || (COMMUNITY_SECTIONS as readonly string[]).includes(value));
  const shown: Tab = visible(tab) ? tab : "workspaces";
  // What the person may manage decides which sections exist: wait for it.
  if (communities && found.state.kind === "loading")
    return (
      <LoadingRegion
        pending
        label={intl.formatMessage(panelText.loadingCommunities)}
      >
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (restricted && !byCommunity?.length)
    return (
      <EmptyState
        icon={<GlobeIcon size={24} aria-hidden="true" />}
        title={intl.formatMessage(panelText.noCommunity)}
        description={intl.formatMessage(panelText.noCommunityDescription)}
      />
    );
  const items: TabItem<Tab>[] = [
    {
      value: "organization",
      label: intl.formatMessage(panelText.organization),
      icon: <ShieldIcon size={16} />,
    },
    {
      value: "workspaces",
      label: byCommunity
        ? intl.formatMessage(panelText.tabCommunitySettings)
        : intl.formatMessage(commonText.communities),
      icon: byCommunity ? (
        <GlobeIcon size={16} />
      ) : (
        <FolderSimpleIcon size={16} />
      ),
    },
    {
      value: "users",
      label: intl.formatMessage(panelText.tabUsers),
      icon: <UsersIcon size={16} />,
    },
    {
      value: "agents",
      label: intl.formatMessage(commonText.agents),
      icon: <RobotIcon size={16} />,
    },
    {
      value: "requests",
      label:
        requests > 0
          ? intl.formatMessage(panelText.tabAgentRequestsCount, {
              count: requests,
            })
          : intl.formatMessage(panelText.tabAgentRequests),
      icon: <RobotIcon size={16} />,
    },
    {
      value: "usage",
      label: intl.formatMessage(panelText.tabUsage),
      icon: <ChartBarIcon size={16} />,
    },
    {
      value: "connections",
      label: intl.formatMessage(panelText.tabConnections),
      icon: <PlugIcon size={16} />,
    },
    {
      value: "knowledge",
      label: intl.formatMessage(panelText.tabKnowledge),
      icon: <BookIcon size={16} />,
    },
    {
      value: "integrations",
      label: intl.formatMessage(panelText.tabIntegrations),
      icon: <LinkIcon size={16} />,
    },
    {
      value: "links",
      label: intl.formatMessage(linkText.title),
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
            label={intl.formatMessage(commonText.community)}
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
                          label: intl.formatMessage(panelText.allCommunities),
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
          {intl.formatMessage(panelText.organizationWide)}
        </p>
      )}
      <Tabs<Tab>
        variant="capsule"
        label={intl.formatMessage(panelText.sections)}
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
                communities={byCommunity}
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
            ) : value === "links" && links && byCommunity ? (
              <ChannelLinksView
                key={orgId}
                client={links.client}
                communities={byCommunity}
                community={selected}
                channelsOf={links.channelsOf}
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
