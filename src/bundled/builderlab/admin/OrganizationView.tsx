import { activeIntl } from "../../../i18n/intl";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { AdminApiError, type AdminClient } from "./client";
import { amount, date, money, organizationStatusLabel } from "./format";
import { commonText } from "./common-text";
import { OrganizationLanguage } from "./OrganizationLanguage";
import { Facts, LoadFailure } from "./parts";
import type { Quota } from "./schema";
import { useLoad } from "./use-load";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const orgText = plain(
  defineMessages({
    notMeasured: {
      id: "admin.organization.notMeasured",
      defaultMessage: "not measured yet, limit {limit}",
    },
    usedOf: {
      id: "admin.organization.usedOf",
      defaultMessage: "{used} of {limit}",
    },
    loadWhat: {
      id: "admin.organization.loadWhat",
      defaultMessage: "the organization",
    },
    loading: {
      id: "admin.organization.loading",
      defaultMessage: "Loading the organization",
    },
    setUpLabel: {
      id: "admin.organization.setUpLabel",
      defaultMessage: "Set up",
    },
    suspended: {
      id: "admin.organization.suspended",
      defaultMessage:
        "This organization is suspended. Its agents are stopped until it is reactivated.",
    },
    offboarding: {
      id: "admin.organization.offboarding",
      defaultMessage:
        "This organization is being offboarded, so it can’t be changed.",
    },
    limitsAndUsage: {
      id: "admin.organization.limitsAndUsage",
      defaultMessage: "Limits and usage",
    },
    operatorsNote: {
      id: "admin.organization.operatorsNote",
      defaultMessage:
        "Colmenis operators set the organization’s limits. Each community can use up to these amounts.",
    },
    communityUsage: {
      id: "admin.organization.communityUsage",
      defaultMessage: "Community usage",
    },
    noCommunities: {
      id: "admin.organization.noCommunities",
      defaultMessage: "No communities yet.",
    },
    storageGib: {
      id: "admin.organization.storageGib",
      defaultMessage: "Storage",
    },
    workspaceLine: {
      id: "admin.organization.workspaceLine",
      defaultMessage:
        "{agents} agents · Storage: {storage} GiB · Spend this month: {spend}",
    },
    storageValue: {
      id: "admin.organization.storageValue",
      defaultMessage: "{value} GiB",
    },
  }),
);

const of = (used: string, limit: string) =>
  activeIntl().formatMessage(orgText.usedOf, { used, limit });
/** Usage against its limit; what the server has not measured is not shown as zero. */
const measured = (
  used: number | null,
  limit: number,
  show: (value: number) => string,
) =>
  used === null
    ? activeIntl().formatMessage(orgText.notMeasured, { limit: show(limit) })
    : of(show(used), show(limit));

/** The organization's status, its limits and what each workspace uses. */
export function OrganizationView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const intl = activeIntl();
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
        what={intl.formatMessage(orgText.loadWhat)}
      />
    );
  if (state.kind === "loading")
    return (
      <LoadingRegion pending label={intl.formatMessage(orgText.loading)}>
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
              label: intl.formatMessage(commonText.status),
              value: (
                <Badge>{organizationStatusLabel(organization.status)}</Badge>
              ),
            },
            {
              label: intl.formatMessage(orgText.setUpLabel),
              value: date(organization.createdAt) || "—",
            },
          ]}
        />
        <OrganizationLanguage client={client} orgId={orgId} />
        {organization.status === "suspended" && (
          <p role="status" className="m-0 text-body-sm">
            {intl.formatMessage(orgText.suspended)}
          </p>
        )}
        {organization.status === "offboarding" && (
          <p role="status" className="m-0 text-body-sm">
            {intl.formatMessage(orgText.offboarding)}
          </p>
        )}
      </div>
      <section
        aria-label={intl.formatMessage(orgText.limitsAndUsage)}
        className="grid gap-3"
      >
        <InlineHeader
          title={intl.formatMessage(orgText.limitsAndUsage)}
          level={3}
        />
        <Facts
          items={[
            {
              label: intl.formatMessage(commonText.communities),
              value: of(
                String(usage.workspaces),
                String(limit.maxWorkspaces ?? "—"),
              ),
            },
            {
              label: intl.formatMessage(commonText.agents),
              value: of(String(usage.agents), String(limit.maxAgents)),
            },
            {
              label: intl.formatMessage(orgText.storageGib),
              value: intl.formatMessage(orgText.storageValue, {
                value: measured(usage.volumeUsedGib, limit.volumeGib, amount),
              }),
            },
            {
              label: intl.formatMessage(commonText.spendThisMonth),
              value: measured(usage.spendUsd, limit.monthlyBudgetUsd, money),
            },
            {
              label: intl.formatMessage(commonText.quotaRpm),
              value: amount(limit.rpm),
            },
            {
              label: intl.formatMessage(commonText.quotaTpm),
              value: amount(limit.tpm),
            },
          ]}
        />
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(orgText.operatorsNote)}
        </p>
      </section>
      <section
        aria-label={intl.formatMessage(orgText.communityUsage)}
        className="grid gap-3"
      >
        <InlineHeader
          title={intl.formatMessage(orgText.communityUsage)}
          level={3}
        />
        {quotas.workspaces.length === 0 ? (
          <p className="m-0 text-body-sm text-subtle">
            {intl.formatMessage(orgText.noCommunities)}
          </p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {quotas.workspaces.map((workspace) => (
              <li
                key={workspace.workspaceId}
                className="grid gap-1 rounded-lg border border-default p-3"
              >
                <span className="text-label-sm">{workspace.name}</span>
                <span className="text-body-sm text-subtle">
                  {intl.formatMessage(orgText.workspaceLine, {
                    agents: of(
                      String(workspace.usage.agents),
                      String(workspace.quota.maxAgents),
                    ),
                    storage: measured(
                      workspace.usage.volumeUsedGib,
                      workspace.quota.volumeGib,
                      amount,
                    ),
                    spend: measured(
                      workspace.usage.spendUsd,
                      workspace.quota.monthlyBudgetUsd,
                      money,
                    ),
                  })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
