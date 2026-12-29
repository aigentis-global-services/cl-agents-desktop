import { useState } from "react";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { LinkIcon, PlusIcon } from "../../../shared/design-system/icons";
import { managementDate } from "../management-date";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import {
  expiryWarning,
  integrationFailureText,
  keyAge,
} from "./integration-text";
import { commonText } from "./common-text";
import { IntegrationForm } from "./IntegrationForm";
import { ErrorLine, LoadFailure } from "./parts";
import {
  INTEGRATION_AREAS,
  type AreaCheck,
  type Integration,
  type IntegrationCatalogEntry,
  type Workspace,
} from "./schema";
import { useCommunityShares } from "./use-community-shares";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const integrationsText = plain(
  defineMessages({
    checkOk: { id: "admin.integrations.checkOk", defaultMessage: "Readable" },
    checkCanWrite: {
      id: "admin.integrations.checkCanWrite",
      defaultMessage:
        "Readable, and the Odoo user can also write here. Use a read-only user",
    },
    checkNotPermitted: {
      id: "admin.integrations.checkNotPermitted",
      defaultMessage: "The Odoo user can’t read this",
    },
    checkUnavailable: {
      id: "admin.integrations.checkUnavailable",
      defaultMessage: "The Odoo app or a field is missing",
    },
    checkUnknown: {
      id: "admin.integrations.checkUnknown",
      defaultMessage: "Not checked",
    },
    loading: {
      id: "admin.integrations.loading",
      defaultMessage: "Loading integrations",
    },
    loadWhat: {
      id: "admin.integrations.loadWhat",
      defaultMessage: "integrations",
    },
    loadWhatCommunity: {
      id: "admin.integrations.loadWhatCommunity",
      defaultMessage: "the community’s integrations",
    },
    removedCommunity: {
      id: "admin.integrations.removedCommunity",
      defaultMessage: "A removed community",
    },
    subtitleCommunity: {
      id: "admin.integrations.subtitleCommunity",
      defaultMessage: "Lets agents of {name} read your Odoo, never change it.",
    },
    subtitleAll: {
      id: "admin.integrations.subtitleAll",
      defaultMessage:
        "Lets agents of chosen communities read your Odoo, never change it.",
    },
    connectOdoo: {
      id: "admin.integrations.connectOdoo",
      defaultMessage: "Connect Odoo",
    },
    adminConnects: {
      id: "admin.integrations.adminConnects",
      defaultMessage:
        "An organization administrator connects and changes Odoo accounts.",
    },
    communitiesFailed: {
      id: "admin.integrations.communitiesFailed",
      defaultMessage:
        "Communities couldn’t be loaded, so integrations can’t be connected or edited right now.",
    },
    emptyTitle: {
      id: "admin.integrations.emptyTitle",
      defaultMessage: "No Odoo integrations yet",
    },
    emptyReadOnly: {
      id: "admin.integrations.emptyReadOnly",
      defaultMessage: "No Odoo account is shared with this community yet.",
    },
    emptyDescription: {
      id: "admin.integrations.emptyDescription",
      defaultMessage:
        "Connect an Odoo with a dedicated user’s API key, then choose the areas and the communities whose agents may read it.",
    },
    testAria: {
      id: "admin.integrations.testAria",
      defaultMessage: "Test connection {name}",
    },
    test: { id: "admin.integrations.test", defaultMessage: "Test connection" },
    editAria: {
      id: "admin.integrations.editAria",
      defaultMessage: "Edit {name}",
    },
    disconnectAria: {
      id: "admin.integrations.disconnectAria",
      defaultMessage: "Disconnect {name}",
    },
    disconnect: {
      id: "admin.integrations.disconnect",
      defaultMessage: "Disconnect",
    },
    odooVersion: {
      id: "admin.integrations.odooVersion",
      defaultMessage: "Odoo {version}",
    },
    odooUser: {
      id: "admin.integrations.odooUser",
      defaultMessage: "Odoo user {name}",
    },
    statusActive: {
      id: "admin.integrations.statusActive",
      defaultMessage: "Active",
    },
    statusFailed: {
      id: "admin.integrations.statusFailed",
      defaultMessage: "Failed",
    },
    statusUnknown: {
      id: "admin.integrations.statusUnknown",
      defaultMessage: "Status unknown",
    },
    enabled: { id: "admin.integrations.enabled", defaultMessage: "Enabled" },
    disabled: { id: "admin.integrations.disabled", defaultMessage: "Disabled" },
    keyAdminRights: {
      id: "admin.integrations.keyAdminRights",
      defaultMessage: "Key has admin rights",
    },
    riskAcceptedOn: {
      id: "admin.integrations.riskAcceptedOn",
      defaultMessage: "The Settings-right risk was accepted on {date}.",
    },
    riskAccepted: {
      id: "admin.integrations.riskAccepted",
      defaultMessage: "The Settings-right risk was accepted.",
    },
    envStaging: {
      id: "admin.integrations.envStaging",
      defaultMessage: "Staging",
    },
    envProduction: {
      id: "admin.integrations.envProduction",
      defaultMessage: "Production",
    },
    envUnknown: {
      id: "admin.integrations.envUnknown",
      defaultMessage: "Environment unknown",
    },
    database: {
      id: "admin.integrations.database",
      defaultMessage: "Database {name}",
    },
    communities: {
      id: "admin.integrations.communities",
      defaultMessage: "Communities: {names}",
    },
    noCommunity: {
      id: "admin.integrations.noCommunity",
      defaultMessage: "No community can read it yet",
    },
    notCheckedYet: {
      id: "admin.integrations.notCheckedYet",
      defaultMessage: "Not checked yet",
    },
    checkedAt: {
      id: "admin.integrations.checkedAt",
      defaultMessage: "{reason} ({when})",
    },
    lastCheckWorkedOn: {
      id: "admin.integrations.lastCheckWorkedOn",
      defaultMessage: "Last check worked on {when}",
    },
    lastCheckWorked: {
      id: "admin.integrations.lastCheckWorked",
      defaultMessage: "Last check worked",
    },
    checkResultUnknown: {
      id: "admin.integrations.checkResultUnknown",
      defaultMessage: "Check result unknown",
    },
    areaLine: {
      id: "admin.integrations.areaLine",
      defaultMessage: "{area}: {result}",
    },
    noAreaShared: {
      id: "admin.integrations.noAreaShared",
      defaultMessage: "No area is shared yet",
    },
    keyChanged: {
      id: "admin.integrations.keyChanged",
      defaultMessage: "Key changed {age}",
    },
    keyExpiresOn: {
      id: "admin.integrations.keyExpiresOn",
      defaultMessage: "Key expires on {date}",
    },
    tools: { id: "admin.integrations.tools", defaultMessage: "Tools: {tools}" },
    returns: {
      id: "admin.integrations.returns",
      defaultMessage: "Returns: {fields}",
    },
    catalogNote: {
      id: "admin.integrations.catalogNote",
      defaultMessage:
        "An area also shows the names of linked records: Sales shows the customer’s name without Contacts. Colmenis never returns salaries, bank accounts, costs and margins, passwords or tokens, attachments, notes or street addresses.",
    },
    disconnectTitle: {
      id: "admin.integrations.disconnectTitle",
      defaultMessage: "Disconnect {name}?",
    },
    disconnectDescription: {
      id: "admin.integrations.disconnectDescription",
      defaultMessage:
        "Agents can no longer read this Odoo, the stored key is destroyed, and the agents of its communities restart, which interrupts what they are doing. To stop access at once whatever Colmenis does, also delete the key in Odoo: that is the emergency stop.",
    },
  }),
);

type Dialogs =
  | { kind: "connect" }
  | { kind: "edit"; integration: Integration; notice?: string }
  | { kind: "disconnect"; integration: Integration };

const AREA_NAMES = {
  contacts: commonText.areaContacts,
  sales: commonText.areaSales,
  inventory: commonText.areaInventory,
};
const CHECK_TEXT: Record<AreaCheck, MessageDescriptor> = {
  ok: integrationsText.checkOk,
  can_write: integrationsText.checkCanWrite,
  not_permitted: integrationsText.checkNotPermitted,
  unavailable: integrationsText.checkUnavailable,
  unknown: integrationsText.checkUnknown,
};
const title = (text: string) =>
  text in AREA_NAMES
    ? activeIntl().formatMessage(AREA_NAMES[text as keyof typeof AREA_NAMES])
    : text.charAt(0).toUpperCase() + text.slice(1);

/** Odoo integrations: connect, choose areas and communities, test, edit, disconnect. */
export function IntegrationsView({
  client,
  orgId,
  community,
  readOnly = false,
}: {
  client: AdminClient;
  orgId: string;
  /** Show only the accounts shared with this community. */
  community?: AdminCommunity | undefined;
  /** Connecting, testing, editing and disconnecting accounts is an
   * organization administrator's: a community administrator only reads. */
  readOnly?: boolean;
}) {
  const intl = activeIntl();
  const loaded = useLoad(
    (signal) => client.listIntegrations(orgId, signal),
    orgId,
  );
  const shares = useCommunityShares(client, orgId, community);
  const workspaces = useLoad<Workspace[]>(async (signal) => {
    const all: Workspace[] = [];
    if (readOnly) return all;
    let cursor: string | undefined;
    do {
      const page = await client.listWorkspaces(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  }, orgId);
  const [dialog, setDialog] = useState<Dialogs>();
  const [verifying, setVerifying] = useState<string>();
  const [failure, setFailure] = useState<unknown>();

  if (loaded.state.kind === "loading")
    return (
      <LoadingRegion
        pending
        label={intl.formatMessage(integrationsText.loading)}
      >
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (loaded.state.kind === "failed")
    return (
      <LoadFailure
        error={loaded.state.error}
        onRetry={loaded.reload}
        what={intl.formatMessage(integrationsText.loadWhat)}
      />
    );
  if (shares.kind === "loading")
    return (
      <LoadingRegion
        pending
        label={intl.formatMessage(integrationsText.loading)}
      >
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (shares.kind === "failed")
    return (
      <LoadFailure
        error={shares.error}
        onRetry={loaded.reload}
        what={intl.formatMessage(integrationsText.loadWhatCommunity)}
      />
    );
  const { catalog } = loaded.state.value;
  const integrations =
    shares.kind === "ready"
      ? loaded.state.value.integrations.filter((integration) =>
          shares.integrationAccountIds.has(integration.integrationId),
        )
      : loaded.state.value.integrations;
  const known = workspaces.state.kind === "ready" ? workspaces.state.value : [];
  const canChange = !readOnly && workspaces.state.kind === "ready";
  const nameOf = (id: string) =>
    known.find((w) => w.workspaceId === id)?.name ??
    intl.formatMessage(integrationsText.removedCommunity);
  const close = () => setDialog(undefined);
  const verify = async (integration: Integration) => {
    setVerifying(integration.integrationId);
    setFailure(undefined);
    try {
      await client.verifyIntegration(
        orgId,
        integration.integrationId,
        new AbortController().signal,
      );
      loaded.reload();
    } catch (error) {
      setFailure(error);
    } finally {
      setVerifying(undefined);
    }
  };
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Odoo"
        subtitle={
          community
            ? intl.formatMessage(integrationsText.subtitleCommunity, {
                name: community.name,
              })
            : intl.formatMessage(integrationsText.subtitleAll)
        }
        actions={
          readOnly ? undefined : (
            <Button
              variant="prominent"
              disabled={!canChange}
              onClick={() => setDialog({ kind: "connect" })}
            >
              <PlusIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(integrationsText.connectOdoo)}
            </Button>
          )
        }
      />
      {readOnly && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(integrationsText.adminConnects)}
        </p>
      )}
      {!readOnly && workspaces.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(integrationsText.communitiesFailed)}
        </p>
      )}
      {failure !== undefined && <ErrorLine error={failure} />}
      {integrations.length === 0 ? (
        <EmptyState
          icon={<LinkIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(integrationsText.emptyTitle)}
          description={
            readOnly
              ? intl.formatMessage(integrationsText.emptyReadOnly)
              : intl.formatMessage(integrationsText.emptyDescription)
          }
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {integrations.map((integration) => (
            <li key={integration.integrationId}>
              <ManagementRow
                icon={<LinkIcon size={20} />}
                title={integration.name}
                detail={
                  <IntegrationFacts
                    integration={integration}
                    nameOf={readOnly ? undefined : nameOf}
                  />
                }
                actions={
                  readOnly ? undefined : (
                    <>
                      <Button
                        size="sm"
                        aria-label={intl.formatMessage(
                          integrationsText.testAria,
                          {
                            name: integration.name,
                          },
                        )}
                        loading={verifying === integration.integrationId}
                        onClick={() => void verify(integration)}
                      >
                        {intl.formatMessage(integrationsText.test)}
                      </Button>
                      <Button
                        size="sm"
                        aria-label={intl.formatMessage(
                          integrationsText.editAria,
                          {
                            name: integration.name,
                          },
                        )}
                        disabled={!canChange}
                        onClick={() => setDialog({ kind: "edit", integration })}
                      >
                        {intl.formatMessage(commonText.edit)}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        aria-label={intl.formatMessage(
                          integrationsText.disconnectAria,
                          { name: integration.name },
                        )}
                        onClick={() =>
                          setDialog({ kind: "disconnect", integration })
                        }
                      >
                        {intl.formatMessage(integrationsText.disconnect)}
                      </Button>
                    </>
                  )
                }
              />
            </li>
          ))}
        </ul>
      )}
      <Catalog catalog={catalog} />
      {(dialog?.kind === "connect" || dialog?.kind === "edit") && (
        <IntegrationForm
          key={
            dialog.kind === "edit"
              ? `${dialog.integration.integrationId}:${dialog.integration.revision}`
              : "connect"
          }
          client={client}
          orgId={orgId}
          integration={dialog.kind === "edit" ? dialog.integration : undefined}
          notice={dialog.kind === "edit" ? dialog.notice : undefined}
          workspaces={known}
          onClose={close}
          onSaved={() => {
            close();
            loaded.reload();
          }}
          onLatest={(latest) => {
            loaded.reload();
            setDialog({
              kind: "edit",
              integration: latest,
              notice: intl.formatMessage(commonText.latestNotice),
            });
          }}
          onGone={() => {
            close();
            loaded.reload();
          }}
        />
      )}
      {dialog?.kind === "disconnect" && (
        <Disconnect
          client={client}
          orgId={orgId}
          integration={dialog.integration}
          onClose={close}
          onDone={() => {
            close();
            loaded.reload();
          }}
        />
      )}
    </div>
  );
}

function IntegrationFacts({
  integration,
  nameOf,
}: {
  integration: Integration;
  nameOf: ((id: string) => string) | undefined;
}) {
  const intl = activeIntl();
  const check = integration.lastVerification;
  const when = managementDate(check?.at);
  const age = keyAge(integration.secretUpdatedAt);
  const expires = integration.secretExpiresAt;
  const warning = expiryWarning(expires);
  const about = [
    check?.odooVersion
      ? intl.formatMessage(integrationsText.odooVersion, {
          version: check.odooVersion,
        })
      : undefined,
    check?.userName
      ? intl.formatMessage(integrationsText.odooUser, { name: check.userName })
      : undefined,
    check?.companies.length ? check.companies.join(", ") : undefined,
  ].filter(Boolean);
  const checked = INTEGRATION_AREAS.filter(
    (area) =>
      integration.areas[area] === "read" || check?.areas[area] !== undefined,
  );
  return (
    <>
      <span className="flex flex-wrap items-center gap-2">
        <Badge tone={integration.status === "active" ? "success" : "neutral"}>
          {integration.status === "active"
            ? intl.formatMessage(integrationsText.statusActive)
            : integration.status === "failed"
              ? intl.formatMessage(integrationsText.statusFailed)
              : intl.formatMessage(integrationsText.statusUnknown)}
        </Badge>
        <Badge>
          {integration.enabled
            ? intl.formatMessage(integrationsText.enabled)
            : intl.formatMessage(integrationsText.disabled)}
        </Badge>
        {check?.warnings.includes("administrator_user") && (
          <Badge>{intl.formatMessage(integrationsText.keyAdminRights)}</Badge>
        )}
      </span>
      {integration.adminUserRiskAcceptance && (
        <span className="block">
          {managementDate(integration.adminUserRiskAcceptance.acceptedAt)
            ? intl.formatMessage(integrationsText.riskAcceptedOn, {
                date: managementDate(
                  integration.adminUserRiskAcceptance.acceptedAt,
                ),
              })
            : intl.formatMessage(integrationsText.riskAccepted)}
        </span>
      )}
      <span className="block break-words">
        {integration.url} ·{" "}
        {integration.environment === "staging"
          ? intl.formatMessage(integrationsText.envStaging)
          : integration.environment === "production"
            ? intl.formatMessage(integrationsText.envProduction)
            : intl.formatMessage(integrationsText.envUnknown)}
        {integration.database
          ? ` · ${intl.formatMessage(integrationsText.database, { name: integration.database })}`
          : ""}
      </span>
      {nameOf && (
        <span className="block">
          {integration.workspaceIds.length
            ? intl.formatMessage(integrationsText.communities, {
                names: integration.workspaceIds.map(nameOf).join(", "),
              })
            : intl.formatMessage(integrationsText.noCommunity)}
        </span>
      )}
      {check === null ? (
        <span className="block">
          {intl.formatMessage(integrationsText.notCheckedYet)}
        </span>
      ) : (
        <>
          {check.result === "failed" ? (
            <span className="block">
              {when
                ? intl.formatMessage(integrationsText.checkedAt, {
                    reason: integrationFailureText(check.errorCode),
                    when,
                  })
                : integrationFailureText(check.errorCode)}
            </span>
          ) : (
            <span className="block">
              {check.result === "succeeded"
                ? when
                  ? intl.formatMessage(integrationsText.lastCheckWorkedOn, {
                      when,
                    })
                  : intl.formatMessage(integrationsText.lastCheckWorked)
                : intl.formatMessage(integrationsText.checkResultUnknown)}
            </span>
          )}
          {about.length > 0 && (
            <span className="block break-words">{about.join(" · ")}</span>
          )}
        </>
      )}
      {checked.map((area) => (
        <span key={area} className="block">
          {intl.formatMessage(integrationsText.areaLine, {
            area: intl.formatMessage(AREA_NAMES[area]),
            result: check?.areas[area]
              ? intl.formatMessage(CHECK_TEXT[check.areas[area]])
              : intl.formatMessage(integrationsText.notCheckedYet),
          })}
        </span>
      ))}
      {INTEGRATION_AREAS.every((a) => integration.areas[a] === "none") && (
        <span className="block">
          {intl.formatMessage(integrationsText.noAreaShared)}
        </span>
      )}
      {age && (
        <span className="block">
          {intl.formatMessage(integrationsText.keyChanged, { age })}
        </span>
      )}
      {expires && !warning && (
        <span className="block">
          {intl.formatMessage(integrationsText.keyExpiresOn, {
            date: managementDate(expires) ?? expires,
          })}
        </span>
      )}
      {warning && (
        <span
          role="status"
          className={warning.urgent ? "block error" : "block"}
        >
          {warning.text}
        </span>
      )}
    </>
  );
}

function Catalog({ catalog }: { catalog: readonly IntegrationCatalogEntry[] }) {
  const intl = activeIntl();
  if (catalog.length === 0) return null;
  return (
    <section
      aria-label={intl.formatMessage(commonText.whatAgentsCanRead)}
      className="grid gap-2 rounded-lg border border-default p-3 text-body-sm"
    >
      <h3 className="m-0 text-label-sm">
        {intl.formatMessage(commonText.whatAgentsCanRead)}
      </h3>
      {catalog.map((entry) => (
        <div key={entry.area} className="grid gap-0.5">
          <span className="text-label-sm">{title(entry.area)}</span>
          <span className="text-caption text-subtle">
            {intl.formatMessage(integrationsText.tools, {
              tools: entry.tools.join(", "),
            })}
          </span>
          <span className="text-caption text-subtle">
            {intl.formatMessage(integrationsText.returns, {
              fields: entry.fields.join(", "),
            })}
          </span>
        </div>
      ))}
      <p className="m-0 text-caption text-subtle">
        {intl.formatMessage(integrationsText.catalogNote)}
      </p>
    </section>
  );
}

function Disconnect({
  client,
  orgId,
  integration,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  integration: Integration;
  onClose(): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(integrationsText.disconnectTitle, {
        name: integration.name,
      })}
      description={intl.formatMessage(integrationsText.disconnectDescription)}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                await client.deleteIntegration(
                  orgId,
                  integration.integrationId,
                  signal,
                );
              }).then((done) => done && onDone())
            }
          >
            {intl.formatMessage(integrationsText.disconnect)}
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
