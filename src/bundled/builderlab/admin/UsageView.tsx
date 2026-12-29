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

const byDescendingSpend = <T extends { spendUsd: number }>(
  items: readonly T[],
) => [...items].sort((a, b) => b.spendUsd - a.spendUsd);

const tokensText = (tokens: Tokens) =>
  `${count(tokens.input)} in · ${count(tokens.output)} out`;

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
  const { state, reload } = useLoad(
    (signal) => client.spendSummary(orgId, signal),
    orgId,
  );
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Usage"
        subtitle={
          restricted
            ? "What the agents of the communities you administer spent on models this month."
            : "What your organization’s agents spent on models this month."
        }
      />
      {state.kind === "loading" ? (
        <LoadingRegion pending label="Loading usage">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : state.kind === "failed" ? (
        <LoadFailure error={state.error} onRetry={reload} what="usage" />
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
    return group ? groupName(group) : "Unknown community";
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
      <section aria-label="This month" className="grid gap-2">
        {community && (
          <p className="m-0 text-caption text-subtle">
            {restricted ? "Your communities in total" : "Organization total"}
          </p>
        )}
        <p className="m-0 text-label">
          {spendMoney(summary.totalUsd)}
          {summary.budgetUsd !== null && (
            <span className="text-body text-subtle">
              {" "}
              of {spendMoney(summary.budgetUsd)} budget
            </span>
          )}
        </p>
        {summary.budgetUsd !== null && (
          <Meter
            label="Spend against the budget"
            value={summary.totalUsd}
            max={summary.budgetUsd}
          />
        )}
        <p className="m-0 text-body-sm">
          Tokens: {count(summary.totalTokens.input)} in ·{" "}
          {count(summary.totalTokens.output)} out
        </p>
        <p className="m-0 text-caption text-subtle">
          Since {date(summary.periodStart)}, as of {dateTime(summary.asOf)}.
          Usage is refreshed about once a minute. The totals include calls that
          name no agent, so they can be higher than the communities or agents
          below add up to.
        </p>
      </section>
      {community && (
        <section
          aria-label={`${community.name} this month`}
          className="grid gap-2"
        >
          <InlineHeader title={community.name} level={3} />
          <p className="m-0 text-label">
            {spendMoney(own.usd)}
            {own.budget !== null && (
              <span className="text-body text-subtle">
                {" "}
                of {spendMoney(own.budget)} budget
              </span>
            )}
          </p>
          {own.budget !== null && (
            <Meter
              label={`${community.name} spend against its budget`}
              value={own.usd}
              max={own.budget}
            />
          )}
          <p className="m-0 text-body-sm">
            Tokens: {count(own.input)} in · {count(own.output)} out
          </p>
        </section>
      )}
      {empty ? (
        <EmptyState
          icon={<ChartBarIcon size={24} aria-hidden="true" />}
          title="No usage yet this month"
          description="No agent has used a model this month."
        />
      ) : (
        <>
          <section aria-label="By community" className="grid gap-2">
            <InlineHeader title="By community" level={3} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">Spend by community</caption>
                <thead>
                  <tr>
                    <th scope="col" className={HEAD}>
                      Community
                    </th>
                    <th scope="col" className={HEAD}>
                      Spend
                    </th>
                    <th scope="col" className={HEAD}>
                      Tokens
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
                                of {spendMoney(workspace.budgetUsd)}
                              </span>
                            )}
                          </span>
                          {workspace.budgetUsd !== null && (
                            <Meter
                              label={`${groupName(workspace)} spend against its budget`}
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
          <section aria-label="By agent" className="grid gap-2">
            <InlineHeader title="By agent" level={3} />
            {agents.length === 0 ? (
              <p className="m-0 text-body-sm text-subtle">
                No agent has used a model this month.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <caption className="sr-only">Spend by agent</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={HEAD}>
                        Agent
                      </th>
                      <th scope="col" className={HEAD}>
                        Spend
                      </th>
                      <th scope="col" className={HEAD}>
                        Tokens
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
                Only the highest-spending agents are listed. The community
                totals above include the others.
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
            Not attributed to an agent: {spendMoney(summary.unattributedUsd)}.
            This is spend on your models that names no agent, such as checks of
            a model connection.
          </p>
        )}
        <p className="m-0 text-caption text-subtle">
          Only calls through the Colmenis model gateway are counted. Agents on
          someone’s own computer count when they use that person’s gateway key;
          one run with a personal provider account isn’t included, so this isn’t
          a bill.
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
  return (
    <tr className="border-t border-default">
      <th scope="row" className={`${CELL} text-left font-normal`}>
        <span className="break-words">{agent.name}</span>
        {agent.deleted && (
          <>
            {" "}
            <Badge>Deleted</Badge>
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
              label={`${agent.name} share of this month’s spend`}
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
                Spend
              </th>
              <th scope="col" className={HEAD}>
                Tokens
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
