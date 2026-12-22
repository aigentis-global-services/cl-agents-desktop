import { useState } from "react";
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

type Dialogs =
  | { kind: "connect" }
  | { kind: "edit"; integration: Integration; notice?: string }
  | { kind: "disconnect"; integration: Integration };

const AREA_NAMES = {
  contacts: "Contacts",
  sales: "Sales",
  inventory: "Inventory",
};
const CHECK_TEXT: Record<AreaCheck, string> = {
  ok: "Readable",
  can_write:
    "Readable, and the Odoo user can also write here. Use a read-only user",
  not_permitted: "The Odoo user can’t read this",
  unavailable: "The Odoo app or a field is missing",
  unknown: "Not checked",
};
const title = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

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
      <LoadingRegion pending label="Loading integrations">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (loaded.state.kind === "failed")
    return (
      <LoadFailure
        error={loaded.state.error}
        onRetry={loaded.reload}
        what="integrations"
      />
    );
  if (shares.kind === "loading")
    return (
      <LoadingRegion pending label="Loading integrations">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (shares.kind === "failed")
    return (
      <LoadFailure
        error={shares.error}
        onRetry={loaded.reload}
        what="the community’s integrations"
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
    known.find((w) => w.workspaceId === id)?.name ?? "A removed community";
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
            ? `Lets agents of ${community.name} read your Odoo, never change it.`
            : "Lets agents of chosen communities read your Odoo, never change it."
        }
        actions={
          readOnly ? undefined : (
            <Button
              variant="prominent"
              disabled={!canChange}
              onClick={() => setDialog({ kind: "connect" })}
            >
              <PlusIcon size={16} aria-hidden="true" /> Connect Odoo
            </Button>
          )
        }
      />
      {readOnly && (
        <p className="m-0 text-body-sm text-subtle">
          An organization administrator connects and changes Odoo accounts.
        </p>
      )}
      {!readOnly && workspaces.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          Communities couldn’t be loaded, so integrations can’t be connected or
          edited right now.
        </p>
      )}
      {failure !== undefined && <ErrorLine error={failure} />}
      {integrations.length === 0 ? (
        <EmptyState
          icon={<LinkIcon size={24} aria-hidden="true" />}
          title="No Odoo integrations yet"
          description={
            readOnly
              ? "No Odoo account is shared with this community yet."
              : "Connect an Odoo with a dedicated user’s API key, then choose the areas and the communities whose agents may read it."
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
                        aria-label={`Test connection ${integration.name}`}
                        loading={verifying === integration.integrationId}
                        onClick={() => void verify(integration)}
                      >
                        Test connection
                      </Button>
                      <Button
                        size="sm"
                        aria-label={`Edit ${integration.name}`}
                        disabled={!canChange}
                        onClick={() => setDialog({ kind: "edit", integration })}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        aria-label={`Disconnect ${integration.name}`}
                        onClick={() =>
                          setDialog({ kind: "disconnect", integration })
                        }
                      >
                        Disconnect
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
              notice:
                "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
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
  const check = integration.lastVerification;
  const when = managementDate(check?.at);
  const age = keyAge(integration.secretUpdatedAt);
  const expires = integration.secretExpiresAt;
  const warning = expiryWarning(expires);
  const about = [
    check?.odooVersion ? `Odoo ${check.odooVersion}` : undefined,
    check?.userName ? `Odoo user ${check.userName}` : undefined,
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
            ? "Active"
            : integration.status === "failed"
              ? "Failed"
              : "Status unknown"}
        </Badge>
        <Badge>{integration.enabled ? "Enabled" : "Disabled"}</Badge>
        {check?.warnings.includes("administrator_user") && (
          <Badge>Key has admin rights</Badge>
        )}
      </span>
      {integration.adminUserRiskAcceptance && (
        <span className="block">
          The Settings-right risk was accepted
          {managementDate(integration.adminUserRiskAcceptance.acceptedAt)
            ? ` on ${managementDate(integration.adminUserRiskAcceptance.acceptedAt)}`
            : ""}
          .
        </span>
      )}
      <span className="block break-words">
        {integration.url} ·{" "}
        {integration.environment === "staging"
          ? "Staging"
          : integration.environment === "production"
            ? "Production"
            : "Environment unknown"}
        {integration.database ? ` · Database ${integration.database}` : ""}
      </span>
      {nameOf && (
        <span className="block">
          {integration.workspaceIds.length
            ? `Communities: ${integration.workspaceIds.map(nameOf).join(", ")}`
            : "No community can read it yet"}
        </span>
      )}
      {check === null ? (
        <span className="block">Not checked yet</span>
      ) : (
        <>
          {check.result === "failed" ? (
            <span className="block">
              {integrationFailureText(check.errorCode)}
              {when ? ` (${when})` : ""}
            </span>
          ) : (
            <span className="block">
              {check.result === "succeeded"
                ? `Last check worked${when ? ` on ${when}` : ""}`
                : "Check result unknown"}
            </span>
          )}
          {about.length > 0 && (
            <span className="block break-words">{about.join(" · ")}</span>
          )}
        </>
      )}
      {checked.map((area) => (
        <span key={area} className="block">
          {AREA_NAMES[area]}:{" "}
          {check?.areas[area]
            ? CHECK_TEXT[check.areas[area]]
            : "Not checked yet"}
        </span>
      ))}
      {INTEGRATION_AREAS.every((a) => integration.areas[a] === "none") && (
        <span className="block">No area is shared yet</span>
      )}
      {age && <span className="block">Key changed {age}</span>}
      {expires && !warning && (
        <span className="block">
          Key expires on {managementDate(expires) ?? expires}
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
  if (catalog.length === 0) return null;
  return (
    <section
      aria-label="What agents can read"
      className="grid gap-2 rounded-lg border border-default p-3 text-body-sm"
    >
      <h3 className="m-0 text-label-sm">What agents can read</h3>
      {catalog.map((entry) => (
        <div key={entry.area} className="grid gap-0.5">
          <span className="text-label-sm">{title(entry.area)}</span>
          <span className="text-caption text-subtle">
            Tools: {entry.tools.join(", ")}
          </span>
          <span className="text-caption text-subtle">
            Returns: {entry.fields.join(", ")}
          </span>
        </div>
      ))}
      <p className="m-0 text-caption text-subtle">
        An area also shows the names of linked records: Sales shows the
        customer’s name without Contacts. Colmenis never returns salaries, bank
        accounts, costs and margins, passwords or tokens, attachments, notes or
        street addresses.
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
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={`Disconnect ${integration.name}?`}
      description="Agents can no longer read this Odoo, the stored key is destroyed, and the agents of its communities restart, which interrupts what they are doing. To stop access at once whatever Colmenis does, also delete the key in Odoo: that is the emergency stop."
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            Cancel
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
            Disconnect
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
