import { Badge } from "../../../shared/design-system/ui/Badge";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { AdminApiError, type AdminClient } from "./client";
import { amount, date, money, organizationStatusLabel } from "./format";
import { Facts, LoadFailure } from "./parts";
import type { Quota } from "./schema";
import { useLoad } from "./use-load";

const of = (used: string, limit: string) => `${used} of ${limit}`;
/** Usage against its limit; what the server has not measured is not shown as zero. */
const measured = (
  used: number | null,
  limit: number,
  show: (value: number) => string,
) =>
  used === null
    ? `not measured yet, limit ${show(limit)}`
    : of(show(used), show(limit));

/** The organization's status, its limits and what each workspace uses. */
export function OrganizationView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  // Reading the organization sets it up on first access; read the usage after.
  const { state, reload } = useLoad(async (signal) => {
    const organization = await client.organization(orgId, signal);
    const quotas = await client.quotas(orgId, signal);
    // Only a community administrator gets none, and they cannot read this.
    if (!quotas.org) throw new AdminApiError("invalid_response");
    return { organization, quotas, quota: quotas.org };
  }, orgId);
  if (state.kind === "failed")
    return (
      <LoadFailure
        error={state.error}
        onRetry={reload}
        what="the organization"
      />
    );
  if (state.kind === "loading")
    return (
      <LoadingRegion pending label="Loading the organization">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  const { organization, quotas, quota } = state.value;
  const { usage } = quota;
  const limit: Quota = quota.quota;
  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <Facts
          items={[
            {
              label: "Status",
              value: (
                <Badge>{organizationStatusLabel(organization.status)}</Badge>
              ),
            },
            { label: "Set up", value: date(organization.createdAt) || "—" },
          ]}
        />
        {organization.status === "suspended" && (
          <p role="status" className="m-0 text-body-sm">
            This organization is suspended. Its agents are stopped until it is
            reactivated.
          </p>
        )}
        {organization.status === "offboarding" && (
          <p role="status" className="m-0 text-body-sm">
            This organization is being offboarded, so it can’t be changed.
          </p>
        )}
      </div>
      <section aria-label="Limits and usage" className="grid gap-3">
        <InlineHeader title="Limits and usage" level={3} />
        <Facts
          items={[
            {
              label: "Communities",
              value: of(
                String(usage.workspaces),
                String(limit.maxWorkspaces ?? "—"),
              ),
            },
            {
              label: "Agents",
              value: of(String(usage.agents), String(limit.maxAgents)),
            },
            {
              label: "Storage",
              value: `${measured(usage.volumeUsedGib, limit.volumeGib, amount)} GiB`,
            },
            {
              label: "Spend this month",
              value: measured(usage.spendUsd, limit.monthlyBudgetUsd, money),
            },
            { label: "Requests per minute", value: amount(limit.rpm) },
            { label: "Tokens per minute", value: amount(limit.tpm) },
          ]}
        />
        <p className="m-0 text-caption text-subtle">
          Colmenis operators set the organization’s limits. Each community can
          use up to these amounts.
        </p>
      </section>
      <section aria-label="Community usage" className="grid gap-3">
        <InlineHeader title="Community usage" level={3} />
        {quotas.workspaces.length === 0 ? (
          <p className="m-0 text-body-sm text-subtle">No communities yet.</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {quotas.workspaces.map((workspace) => (
              <li
                key={workspace.workspaceId}
                className="grid gap-1 rounded-lg border border-default p-3"
              >
                <span className="text-label-sm">{workspace.name}</span>
                <span className="text-body-sm text-subtle">
                  {of(
                    String(workspace.usage.agents),
                    String(workspace.quota.maxAgents),
                  )}{" "}
                  agents · Storage:{" "}
                  {measured(
                    workspace.usage.volumeUsedGib,
                    workspace.quota.volumeGib,
                    amount,
                  )}{" "}
                  GiB · Spend this month:{" "}
                  {measured(
                    workspace.usage.spendUsd,
                    workspace.quota.monthlyBudgetUsd,
                    money,
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
