import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { ChartBarIcon } from "../../../shared/design-system/icons";
import type { AdminClient } from "./client";
import { count, date, dateTime, spendMoney } from "./format";
import { LocalAgents } from "./LocalAgents";
import { LoadFailure, Meter } from "./parts";
import type { AgentSpend, SpendSummary, Tokens } from "./schema";
import { useLoad } from "./use-load";
import { useOwnerNames } from "./use-owners";

const byDescendingSpend = <T extends { spendUsd: number }>(
  items: readonly T[],
) => [...items].sort((a, b) => b.spendUsd - a.spendUsd);

const tokensText = (tokens: Tokens) =>
  `${count(tokens.input)} in · ${count(tokens.output)} out`;

const HEAD = "px-2 py-1.5 text-left text-caption font-normal text-subtle";
const CELL = "px-2 py-2 align-top text-body-sm";

/** This month's spend: the total against the budget, then by workspace and by agent. */
export function UsageView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const { state, reload } = useLoad(
    (signal) => client.spendSummary(orgId, signal),
    orgId,
  );
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Usage"
        subtitle="What your organization’s agents spent on models this month."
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
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  summary: SpendSummary;
  onChanged(): void;
}) {
  const workspaces = byDescendingSpend(summary.workspaces);
  const agents = byDescendingSpend(summary.agents);
  const workspaceName = (id: string) =>
    workspaces.find((w) => w.workspaceId === id)?.name ?? "Unknown workspace";
  const ownerName = useOwnerNames(
    client,
    orgId,
    // People of every workspace can have a gateway key, not only agent owners.
    [
      ...agents.map((agent) => agent.workspaceId),
      ...(summary.people ? workspaces.map((w) => w.workspaceId) : []),
    ],
  );
  const empty =
    summary.totalUsd === 0 &&
    agents.length === 0 &&
    (summary.people?.length ?? 0) === 0;
  return (
    <div className="grid gap-6">
      <section aria-label="This month" className="grid gap-2">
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
          name no agent, so they can be higher than the workspaces or agents
          below add up to.
        </p>
      </section>
      {empty ? (
        <EmptyState
          icon={<ChartBarIcon size={24} aria-hidden="true" />}
          title="No usage yet this month"
          description="No agent has used a model this month."
        />
      ) : (
        <>
          <section aria-label="By workspace" className="grid gap-2">
            <InlineHeader title="By workspace" level={3} />
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <caption className="sr-only">Spend by workspace</caption>
                <thead>
                  <tr>
                    <th scope="col" className={HEAD}>
                      Workspace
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
                        {workspace.name}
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
                              label={`${workspace.name} spend against its budget`}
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
                Only the highest-spending agents are listed. The workspace
                totals above include the others.
              </p>
            )}
          </section>
        </>
      )}
      {summary.people && (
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
        <p className="m-0 text-body-sm">
          Not attributed to an agent: {spendMoney(summary.unattributedUsd)}.
          This is spend on your models that names no agent, such as checks of a
          model connection.
        </p>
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
