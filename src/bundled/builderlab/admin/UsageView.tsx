import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { ChartBarIcon } from "../../../shared/design-system/icons";
import { activeIntl } from "../../../i18n/intl";
import { ownKnowledgeText } from "./own-knowledge-text";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { count, date, dateTime, spendMoney } from "./format";
import { LocalAgents } from "./LocalAgents";
import { commonText } from "./common-text";
import { LoadFailure, Meter } from "./parts";
import type {
  AgentSpend,
  KnowledgeSpend,
  SpendSummary,
  Tokens,
  WorkspaceSpend,
} from "./schema";
import { useLoad } from "./use-load";
import { useOwnerNames } from "./use-owners";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const usageText = plain(
  defineMessages({
    title: { id: "admin.usage.title", defaultMessage: "Usage" },
    subtitleRestricted: {
      id: "admin.usage.subtitleRestricted",
      defaultMessage:
        "What the agents of the communities you administer spent on models this month.",
    },
    subtitle: {
      id: "admin.usage.subtitle",
      defaultMessage:
        "What your organization’s agents spent on models this month.",
    },
    loading: { id: "admin.usage.loading", defaultMessage: "Loading usage" },
    loadWhat: { id: "admin.usage.loadWhat", defaultMessage: "usage" },
    unknownCommunity: {
      id: "admin.usage.unknownCommunity",
      defaultMessage: "Unknown community",
    },
    thisMonth: { id: "admin.usage.thisMonth", defaultMessage: "This month" },
    yourCommunities: {
      id: "admin.usage.yourCommunities",
      defaultMessage: "Your communities in total",
    },
    orgTotal: {
      id: "admin.usage.orgTotal",
      defaultMessage: "Organization total",
    },
    ofBudget: {
      id: "admin.usage.ofBudget",
      defaultMessage: "of {budget} budget",
    },
    spendAgainstBudget: {
      id: "admin.usage.spendAgainstBudget",
      defaultMessage: "Spend against the budget",
    },
    tokensLine: {
      id: "admin.usage.tokensLine",
      defaultMessage: "Tokens: {tokens}",
    },
    sinceNote: {
      id: "admin.usage.sinceNote",
      defaultMessage:
        "Since {since}, as of {asOf}. Usage is refreshed about once a minute. The totals include calls that name no agent, so they can be higher than the communities or agents below add up to.",
    },
    communityThisMonth: {
      id: "admin.usage.communityThisMonth",
      defaultMessage: "{name} this month",
    },
    communitySpendAgainstBudget: {
      id: "admin.usage.communitySpendAgainstBudget",
      defaultMessage: "{name} spend against its budget",
    },
    emptyTitle: {
      id: "admin.usage.emptyTitle",
      defaultMessage: "No usage yet this month",
    },
    emptyDescription: {
      id: "admin.usage.emptyDescription",
      defaultMessage: "No agent has used a model this month.",
    },
    byCommunity: {
      id: "admin.usage.byCommunity",
      defaultMessage: "By community",
    },
    spendByCommunity: {
      id: "admin.usage.spendByCommunity",
      defaultMessage: "Spend by community",
    },
    ofSpend: { id: "admin.usage.ofSpend", defaultMessage: "of {budget}" },
    byAgent: { id: "admin.usage.byAgent", defaultMessage: "By agent" },
    noAgentUsed: {
      id: "admin.usage.noAgentUsed",
      defaultMessage: "No agent has used a model this month.",
    },
    spendByAgent: {
      id: "admin.usage.spendByAgent",
      defaultMessage: "Spend by agent",
    },
    truncated: {
      id: "admin.usage.truncated",
      defaultMessage:
        "Only the highest-spending agents are listed. The community totals above include the others.",
    },
    notAttributed: {
      id: "admin.usage.notAttributed",
      defaultMessage:
        "Not attributed to an agent: {amount}. This is spend on your models that names no agent, such as checks of a model connection.",
    },
    gatewayNote: {
      id: "admin.usage.gatewayNote",
      defaultMessage:
        "Only calls through the Colmenis model gateway are counted. Agents on someone’s own computer count when they use that person’s gateway key; one run with a personal provider account isn’t included, so this isn’t a bill.",
    },
    deleted: { id: "admin.usage.deleted", defaultMessage: "Deleted" },
    agentShare: {
      id: "admin.usage.agentShare",
      defaultMessage: "{name} share of this month’s spend",
    },
  }),
);

const byDescendingSpend = <T extends { spendUsd: number }>(
  items: readonly T[],
) => [...items].sort((a, b) => b.spendUsd - a.spendUsd);

const tokensText = (tokens: Tokens) =>
  activeIntl().formatMessage(commonText.tokensInOut, {
    input: count(tokens.input),
    output: count(tokens.output),
  });

const HEAD = "px-2 py-1.5 text-left text-caption font-normal text-subtle";
const CELL = "px-2 py-2 align-top text-body-sm";

/** The name of a spend group: the community's, where the runtime says it. */
const groupName = (group: WorkspaceSpend) => group.communityName ?? group.name;

/** This month's spend: the organization's total against the budget, then by
 * community and by agent. With `community`, that community's own spend and
 * agents are shown next to the organization's total. */
export function UsageView({
  client,
  orgId,
  community,
  restricted = false,
}: {
  client: AdminClient;
  orgId: string;
  community?: AdminCommunity | undefined;
  /** The reader administers only some communities: the server sends their
   * communities' spend and no organization figures. */
  restricted?: boolean;
}) {
  const intl = activeIntl();
  const { state, reload } = useLoad(
    (signal) => client.spendSummary(orgId, signal),
    orgId,
  );
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(usageText.title)}
        subtitle={
          restricted
            ? intl.formatMessage(usageText.subtitleRestricted)
            : intl.formatMessage(usageText.subtitle)
        }
      />
      {state.kind === "loading" ? (
        <LoadingRegion pending label={intl.formatMessage(usageText.loading)}>
          <div className="min-h-24" />
        </LoadingRegion>
      ) : state.kind === "failed" ? (
        <LoadFailure
          error={state.error}
          onRetry={reload}
          what={intl.formatMessage(usageText.loadWhat)}
        />
      ) : (
        <Summary
          client={client}
          orgId={orgId}
          summary={state.value}
          community={community}
          restricted={restricted}
          onChanged={reload}
        />
      )}
    </div>
  );
}

function Summary({
  client,
  orgId,
  summary,
  community,
  restricted,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  summary: SpendSummary;
  community: AdminCommunity | undefined;
  restricted: boolean;
  onChanged(): void;
}) {
  const intl = activeIntl();
  const everyGroup = byDescendingSpend(summary.workspaces);
  // A runtime that does not name the community of a group yet names the group
  // after it.
  const workspaces = community
    ? everyGroup.filter((group) =>
        group.communityId
          ? group.communityId === community.id
          : group.name === community.name,
      )
    : everyGroup;
  const inGroups = new Set(workspaces.map((group) => group.workspaceId));
  const agents = byDescendingSpend(summary.agents).filter(
    (agent) =>
      !community ||
      (agent.communityId
        ? agent.communityId === community.id
        : inGroups.has(agent.workspaceId)),
  );
  const workspaceName = (id: string) => {
    const group = everyGroup.find((w) => w.workspaceId === id);
    return group
      ? groupName(group)
      : intl.formatMessage(usageText.unknownCommunity);
  };
  const own = workspaces.reduce(
    (total, group) => ({
      usd: total.usd + group.spendUsd,
      input: total.input + group.tokens.input,
      output: total.output + group.tokens.output,
      budget:
        group.budgetUsd === null
          ? total.budget
          : (total.budget ?? 0) + group.budgetUsd,
    }),
    { usd: 0, input: 0, output: 0, budget: null as number | null },
  );
  const ownerName = useOwnerNames(
    client,
    orgId,
    // People of every community can have a gateway key, not only agent owners.
    restricted
      ? []
      : [
          ...agents.map((agent) => agent.workspaceId),
          ...(summary.people ? everyGroup.map((w) => w.workspaceId) : []),
        ],
  );
  const empty =
    summary.totalUsd === 0 &&
    agents.length === 0 &&
    (summary.people?.length ?? 0) === 0;
  return (
    <div className="grid gap-6">
      <section
        aria-label={intl.formatMessage(usageText.thisMonth)}
        className="grid gap-2"
      >
        {community && (
          <p className="m-0 text-caption text-subtle">
            {restricted
              ? intl.formatMessage(usageText.yourCommunities)
              : intl.formatMessage(usageText.orgTotal)}
          </p>
        )}
        <p className="m-0 text-label">
          {spendMoney(summary.totalUsd)}
          {summary.budgetUsd !== null && (
            <span className="text-body text-subtle">
              {" "}
              {intl.formatMessage(usageText.ofBudget, {
                budget: spendMoney(summary.budgetUsd),
              })}
            </span>
          )}
        </p>
        {summary.budgetUsd !== null && (
          <Meter
            label={intl.formatMessage(usageText.spendAgainstBudget)}
            value={summary.totalUsd}
            max={summary.budgetUsd}
          />
        )}
        <p className="m-0 text-body-sm">
          {intl.formatMessage(usageText.tokensLine, {
            tokens: tokensText(summary.totalTokens),
          })}
        </p>
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(usageText.sinceNote, {
            since: date(summary.periodStart),
            asOf: dateTime(summary.asOf),
          })}
        </p>
      </section>
      {community && (
        <section
          aria-label={intl.formatMessage(usageText.communityThisMonth, {
            name: community.name,
          })}
          className="grid gap-2"
        >
          <InlineHeader title={community.name} level={3} />
          <p className="m-0 text-label">
            {spendMoney(own.usd)}
            {own.budget !== null && (
              <span className="text-body text-subtle">
                {" "}
                {intl.formatMessage(usageText.ofBudget, {
                  budget: spendMoney(own.budget),
                })}
              </span>
            )}
          </p>
          {own.budget !== null && (
            <Meter
              label={intl.formatMessage(usageText.communitySpendAgainstBudget, {
                name: community.name,
              })}
              value={own.usd}
              max={own.budget}
            />
          )}
          <p className="m-0 text-body-sm">
            {intl.formatMessage(usageText.tokensLine, {
              tokens: tokensText({ input: own.input, output: own.output }),
            })}
          </p>
        </section>
      )}
      {empty ? (
        <EmptyState
          icon={<ChartBarIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(usageText.emptyTitle)}
          description={intl.formatMessage(usageText.emptyDescription)}
        />
      ) : (
        <>
          <section
            aria-label={intl.formatMessage(usageText.byCommunity)}
            className="grid gap-2"
          >
            <InlineHeader
              title={intl.formatMessage(usageText.byCommunity)}
              level={3}
            />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">
                  {intl.formatMessage(usageText.spendByCommunity)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={HEAD}>
                      {intl.formatMessage(commonText.community)}
                    </th>
                    <th scope="col" className={HEAD}>
                      {intl.formatMessage(commonText.spend)}
                    </th>
                    <th scope="col" className={HEAD}>
                      {intl.formatMessage(commonText.tokens)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {workspaces.map((workspace) => (
                    <tr
                      key={workspace.workspaceId}
                      className="border-t border-default"
                    >
                      <th
                        scope="row"
                        className={`${CELL} text-left font-normal`}
                      >
                        {groupName(workspace)}
                      </th>
                      <td className={`${CELL} min-w-40`}>
                        <div className="grid gap-1">
                          <span>
                            {spendMoney(workspace.spendUsd)}
                            {workspace.budgetUsd !== null && (
                              <span className="text-subtle">
                                {" "}
                                {intl.formatMessage(usageText.ofSpend, {
                                  budget: spendMoney(workspace.budgetUsd),
                                })}
                              </span>
                            )}
                          </span>
                          {workspace.budgetUsd !== null && (
                            <Meter
                              label={intl.formatMessage(
                                usageText.communitySpendAgainstBudget,
                                { name: groupName(workspace) },
                              )}
                              value={workspace.spendUsd}
                              max={workspace.budgetUsd}
                            />
                          )}
                        </div>
                      </td>
                      <td className={`${CELL} text-subtle`}>
                        {tokensText(workspace.tokens)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section
            aria-label={intl.formatMessage(usageText.byAgent)}
            className="grid gap-2"
          >
            <InlineHeader
              title={intl.formatMessage(usageText.byAgent)}
              level={3}
            />
            {agents.length === 0 ? (
              <p className="m-0 text-body-sm text-subtle">
                {intl.formatMessage(usageText.noAgentUsed)}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <caption className="sr-only">
                    {intl.formatMessage(usageText.spendByAgent)}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className={HEAD}>
                        {intl.formatMessage(commonText.agent)}
                      </th>
                      <th scope="col" className={HEAD}>
                        {intl.formatMessage(commonText.spend)}
                      </th>
                      <th scope="col" className={HEAD}>
                        {intl.formatMessage(commonText.tokens)}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {agents.map((agent) => (
                      <AgentSpendRow
                        key={agent.agentId}
                        agent={agent}
                        owner={ownerName(agent.ownerSubject)}
                        workspace={workspaceName(agent.workspaceId)}
                        total={summary.totalUsd}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {summary.agentsTruncated && (
              <p className="m-0 text-caption text-subtle">
                {intl.formatMessage(usageText.truncated)}
              </p>
            )}
          </section>
        </>
      )}
      <KnowledgeSpendSection
        rows={byDescendingSpend(summary.knowledge ?? []).filter(
          (row) => !community || row.communityId === community.id,
        )}
        communityName={(id) => {
          const group = everyGroup.find((w) => w.communityId === id);
          return group ? groupName(group) : undefined;
        }}
      />
      {summary.people && !restricted && (
        <LocalAgents
          client={client}
          orgId={orgId}
          people={summary.people}
          truncated={summary.peopleTruncated === true}
          ownerName={ownerName}
          onChanged={onChanged}
        />
      )}
      <div className="grid gap-1">
        {summary.unattributedUsd !== null && (
          <p className="m-0 text-body-sm">
            {intl.formatMessage(usageText.notAttributed, {
              amount: spendMoney(summary.unattributedUsd),
            })}
          </p>
        )}
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(usageText.gatewayNote)}
        </p>
      </div>
    </div>
  );
}

function AgentSpendRow({
  agent,
  owner,
  workspace,
  total,
}: {
  agent: AgentSpend;
  owner: string;
  workspace: string;
  total: number;
}) {
  const intl = activeIntl();
  return (
    <tr className="border-t border-default">
      <th scope="row" className={`${CELL} text-left font-normal`}>
        <span className="break-words">{agent.name}</span>
        {agent.deleted && (
          <>
            {" "}
            <Badge>{intl.formatMessage(usageText.deleted)}</Badge>
          </>
        )}
        <span className="block break-words text-caption text-subtle">
          {owner}
        </span>
        <span className="block break-words text-caption text-subtle">
          {workspace}
        </span>
      </th>
      <td className={`${CELL} min-w-32`}>
        <div className="grid gap-1">
          <span>{spendMoney(agent.spendUsd)}</span>
          {total > 0 && (
            <Meter
              label={intl.formatMessage(usageText.agentShare, {
                name: agent.name,
              })}
              value={agent.spendUsd}
              max={total}
            />
          )}
        </div>
      </td>
      <td className={`${CELL} text-subtle`}>{tokensText(agent.tokens)}</td>
    </tr>
  );
}

/** What each own knowledge base spent this month on embeddings (D122). */
function KnowledgeSpendSection({
  rows,
  communityName,
}: {
  rows: readonly KnowledgeSpend[];
  communityName(communityId: string): string | undefined;
}) {
  const intl = activeIntl();
  if (rows.length === 0) return null;
  return (
    <section
      aria-label={intl.formatMessage(ownKnowledgeText.spendTitle)}
      className="grid gap-2"
    >
      <InlineHeader
        title={intl.formatMessage(ownKnowledgeText.spendTitle)}
        level={3}
      />
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <caption className="sr-only">
            {intl.formatMessage(ownKnowledgeText.spendCaption)}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={HEAD}>
                {intl.formatMessage(ownKnowledgeText.spendColBase)}
              </th>
              <th scope="col" className={HEAD}>
                {intl.formatMessage(commonText.spend)}
              </th>
              <th scope="col" className={HEAD}>
                {intl.formatMessage(commonText.tokens)}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.knowledgeId} className="border-t border-default">
                <th scope="row" className={`${CELL} text-left font-normal`}>
                  <span className="break-words">{row.name}</span>
                  {row.deleted && (
                    <>
                      {" "}
                      <Badge>
                        {intl.formatMessage(ownKnowledgeText.spendDeleted)}
                      </Badge>
                    </>
                  )}
                  <span className="block break-words text-caption text-subtle">
                    {communityName(row.communityId) ?? ""}
                  </span>
                </th>
                <td className={CELL}>{spendMoney(row.spendUsd)}</td>
                <td className={`${CELL} text-subtle`}>
                  {tokensText({
                    input: row.inputTokens,
                    output: row.outputTokens,
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="m-0 text-caption text-subtle">
        {intl.formatMessage(ownKnowledgeText.spendNote)}
      </p>
    </section>
  );
}
