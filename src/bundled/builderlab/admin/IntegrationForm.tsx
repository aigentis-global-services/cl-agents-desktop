import { useEffect, useId, useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import {
  AdminApiError,
  type AdminClient,
  type IntegrationUpdate,
} from "./client";
import { commonText } from "./common-text";
import {
  adminUserRisk,
  adminUserRiskAccept,
  odooOrigin,
} from "./integration-text";
import { ErrorLine } from "./parts";
import {
  type AreaAccess,
  INTEGRATION_AREAS,
  type Integration,
  type IntegrationArea,
} from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const integrationFormText = plain(
  defineMessages({
    quotaExceeded: {
      id: "admin.integrationForm.quotaExceeded",
      defaultMessage:
        "An organization can have at most 10 integrations. Disconnect one first.",
    },
    beingDeleted: {
      id: "admin.integrationForm.beingDeleted",
      defaultMessage: "{name} (being deleted)",
    },
    goneCommunity: {
      id: "admin.integrationForm.goneCommunity",
      defaultMessage: "A community that no longer exists",
    },
    problemName: {
      id: "admin.integrationForm.problemName",
      defaultMessage: "Enter a name of 1 to 64 characters.",
    },
    aliasLabel: {
      id: "admin.integrationForm.aliasLabel",
      defaultMessage: "Alias",
    },
    aliasHint: {
      id: "admin.integrationForm.aliasHint",
      defaultMessage:
        "Permanent: it can’t be changed later. It is how agents name this account, for example “ventas”.",
    },
    aliasFixed: {
      id: "admin.integrationForm.aliasFixed",
      defaultMessage: "The alias is permanent and can’t be changed.",
    },
    problemAlias: {
      id: "admin.integrationForm.problemAlias",
      defaultMessage:
        "The alias starts with a lowercase letter and has 2 to 20 lowercase letters or digits, without spaces.",
    },
    unshareNote: {
      id: "admin.integrationForm.unshareNote",
      defaultMessage:
        "Removing a community also unpins this account from that community’s agents.",
    },
    problemAddress: {
      id: "admin.integrationForm.problemAddress",
      defaultMessage:
        "Enter the https address of your Odoo, such as {example1} or {example2}, without a port.",
    },
    problemDatabase: {
      id: "admin.integrationForm.problemDatabase",
      defaultMessage:
        "The database name uses letters, digits, dots, hyphens and underscores, up to 63 characters.",
    },
    problemKey: {
      id: "admin.integrationForm.problemKey",
      defaultMessage: "Enter the API key of the Odoo user.",
    },
    problemKeyFormat: {
      id: "admin.integrationForm.problemKeyFormat",
      defaultMessage:
        "An Odoo API key has 16 to 128 characters, without spaces.",
    },
    problemNewKey: {
      id: "admin.integrationForm.problemNewKey",
      defaultMessage:
        "Changing the URL or database needs a new API key, so a saved key is only ever sent to the address it was entered for.",
    },
    problemExpiry: {
      id: "admin.integrationForm.problemExpiry",
      defaultMessage:
        "The key’s expiry must be in the future and within 400 days.",
    },
    problemAccept: {
      id: "admin.integrationForm.problemAccept",
      defaultMessage:
        "Tick “{label}” to use a key whose Odoo user has the Settings right.",
    },
    editTitle: {
      id: "admin.integrationForm.editTitle",
      defaultMessage: "Edit {name}",
    },
    connectOdoo: {
      id: "admin.integrationForm.connectOdoo",
      defaultMessage: "Connect Odoo",
    },
    description: {
      id: "admin.integrationForm.description",
      defaultMessage:
        "Lets the agents of the communities you choose read Odoo, never change it.",
    },
    connect: { id: "admin.integrationForm.connect", defaultMessage: "Connect" },
    dedicatedUser: {
      id: "admin.integrationForm.dedicatedUser",
      defaultMessage:
        "Use a dedicated Odoo user without Settings rights, and with only the groups of the areas you choose below.",
    },
    readOnlyKey: {
      id: "admin.integrationForm.readOnlyKey",
      defaultMessage: "On Odoo 20 a read-only API key is recommended.",
    },
    enabled: { id: "admin.integrationForm.enabled", defaultMessage: "Enabled" },
    odooUrl: {
      id: "admin.integrationForm.odooUrl",
      defaultMessage: "Odoo URL",
    },
    odooUrlHint: {
      id: "admin.integrationForm.odooUrlHint",
      defaultMessage:
        "The address you open Odoo at, such as {example1} or {example2}. A path such as /odoo is dropped.",
    },
    database: {
      id: "admin.integrationForm.database",
      defaultMessage: "Database",
    },
    databaseHint: {
      id: "admin.integrationForm.databaseHint",
      defaultMessage:
        "Only where the address serves several databases, such as Odoo.sh staging branches.",
    },
    environment: {
      id: "admin.integrationForm.environment",
      defaultMessage: "Environment",
    },
    environmentHint: {
      id: "admin.integrationForm.environmentHint",
      defaultMessage:
        "Staging databases hold a copy of production data, so treat them as production.",
    },
    production: {
      id: "admin.integrationForm.production",
      defaultMessage: "Production",
    },
    staging: { id: "admin.integrationForm.staging", defaultMessage: "Staging" },
    keyStored: {
      id: "admin.integrationForm.keyStored",
      defaultMessage:
        "A key is stored and can’t be shown. Enter a new one to rotate it, or leave this empty to keep it.",
    },
    keyNone: {
      id: "admin.integrationForm.keyNone",
      defaultMessage: "No key is stored. Enter one to store it.",
    },
    keyNew: {
      id: "admin.integrationForm.keyNew",
      defaultMessage:
        "Checked against Odoo first, then stored for this integration only. It can’t be shown again.",
    },
    keyExpiryHint: {
      id: "admin.integrationForm.keyExpiryHint",
      defaultMessage:
        "The expiry you chose in Odoo. Colmenis warns 14 and 3 days before.",
    },
    areaNone: { id: "admin.integrationForm.areaNone", defaultMessage: "None" },
    areaRead: { id: "admin.integrationForm.areaRead", defaultMessage: "Read" },
    communitiesLegend: {
      id: "admin.integrationForm.communitiesLegend",
      defaultMessage: "Communities that may read it",
    },
    noCommunities: {
      id: "admin.integrationForm.noCommunities",
      defaultMessage: "There are no communities yet. Create one first.",
    },
    everybodyRead: {
      id: "admin.integrationForm.everybodyRead",
      defaultMessage:
        "Everybody who can instruct the agents of the chosen communities can read what those agents read from Odoo.",
    },
    savingRestarts: {
      id: "admin.integrationForm.savingRestarts",
      defaultMessage:
        "Saving restarts the agents of the communities concerned, and that interrupts what they are doing.",
    },
    keyNotKept: {
      id: "admin.integrationForm.keyNotKept",
      defaultMessage:
        "The key isn’t kept after a refusal. Paste the API key again and tick the box to continue.",
    },
  }),
);

const ALIAS = /^[a-z][a-z0-9]{1,19}$/;
const DATABASE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/;
const KEY_LENGTH = { min: 16, max: 128 };
const MAX_EXPIRY_DAYS = 400;
const DAY = 86_400_000;
const areaLabel = (area: IntegrationArea) =>
  activeIntl().formatMessage(
    {
      contacts: commonText.areaContacts,
      sales: commonText.areaSales,
      inventory: commonText.areaInventory,
    }[area],
  );
const ODOO_EXAMPLES = {
  example1: "https://<name>.odoo.com",
  example2: "https://odoo.example.com",
};
type Environment = "production" | "staging";
type Areas = Record<IntegrationArea, AreaAccess>;

const hasControl = (value: string) =>
  [...value].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);
const printable = (value: string) =>
  [...value].every((ch) => ch.charCodeAt(0) >= 33 && ch.charCodeAt(0) <= 126);
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));
const dateOf = (iso: string | null) => (iso ? iso.slice(0, 10) : "");

/** Words for a failure where the general ones don't fit this section. */
function failureMessage(error: unknown): string | undefined {
  if (error instanceof AdminApiError && error.code === "quota_exceeded")
    return activeIntl().formatMessage(integrationFormText.quotaExceeded);
  return undefined;
}

/** Connect Odoo (`integration` absent) or edit a connected one. The key is
 * write-only: it is never filled in, and is emptied the moment it is sent. */
/** A place an account can be shared with: a community, or a workspace where
 * Builderlab names no communities. */
export type ShareTarget = Readonly<{
  id: string;
  name: string;
  /** Being deleted: shown only while it is still chosen. */
  deleting?: boolean;
}>;

export function IntegrationForm({
  client,
  orgId,
  integration,
  targets,
  by,
  notice,
  onClose,
  onSaved,
  onLatest,
  onGone,
}: {
  client: AdminClient;
  orgId: string;
  integration?: Integration | undefined;
  targets: readonly ShareTarget[];
  /** What the ids are: `community_ids`, or the deprecated `workspace_ids`. */
  by: "community" | "workspace";
  notice?: string | undefined;
  onClose(): void;
  onSaved(): void;
  onLatest(integration: Integration): void;
  onGone(): void;
}) {
  const intl = activeIntl();
  const editing = integration !== undefined;
  const [name, setName] = useState(integration?.name ?? "");
  const [alias, setAlias] = useState(integration?.alias ?? "");
  const [url, setUrl] = useState(integration?.url ?? "");
  const [database, setDatabase] = useState(integration?.database ?? "");
  const [environment, setEnvironment] = useState<Environment>(
    integration?.environment === "staging" ? "staging" : "production",
  );
  // Write-only: never filled from the server, emptied on submit.
  const [apiKey, setApiKey] = useState("");
  const [expiry, setExpiry] = useState(
    dateOf(integration?.secretExpiresAt ?? null),
  );
  const [areas, setAreas] = useState<Areas>({
    ...(integration?.areas ?? {
      contacts: "none",
      sales: "none",
      inventory: "none",
    }),
  });
  const [enabled, setEnabled] = useState(integration?.enabled ?? true);
  const shared =
    (by === "community"
      ? integration?.communityIds
      : integration?.workspaceIds) ?? [];
  const [chosen, setChosen] = useState<string[]>([...shared]);
  const { pending, error, run } = useSubmit();
  // Odoo found that the key's user has the Settings right. The admin may accept
  // that risk for this key (contract §4.10); the warning stays once seen.
  const refusedAdmin =
    error instanceof AdminApiError && error.reason === "administrator_user";
  const [adminRiskSeen, setAdminRiskSeen] = useState(false);
  const [acceptRisk, setAcceptRisk] = useState(false);
  useEffect(() => {
    if (refusedAdmin) setAdminRiskSeen(true);
  }, [refusedAdmin]);
  const adminRisk = adminRiskSeen || refusedAdmin;
  const idempotency = useIdempotencyKey();
  const [reloading, setReloading] = useState(false);
  const formId = useId();

  const trimmedName = name.trim();
  // "" when the address isn't one Odoo can be reached at; `problem` says so.
  const address = odooOrigin(url) ?? "";
  const db = database.trim();
  const rows = [
    ...targets
      .filter((t) => !t.deleting || chosen.includes(t.id))
      .map((t) => ({
        id: t.id,
        label: t.deleting
          ? intl.formatMessage(integrationFormText.beingDeleted, {
              name: t.name,
            })
          : t.name,
      })),
    ...chosen
      .filter((id) => !targets.some((t) => t.id === id))
      .map((id) => ({
        id,
        label: intl.formatMessage(integrationFormText.goneCommunity),
      })),
  ];
  const addressChanged =
    editing &&
    (address !== integration.url || db !== (integration.database ?? ""));
  const expiryChanged = expiry !== dateOf(integration?.secretExpiresAt ?? null);
  const expiryTime = expiry ? Date.parse(`${expiry}T00:00:00Z`) : undefined;
  const problem =
    !trimmedName || trimmedName.length > 64 || hasControl(trimmedName)
      ? intl.formatMessage(integrationFormText.problemName)
      : !editing && !ALIAS.test(alias)
        ? intl.formatMessage(integrationFormText.problemAlias)
        : !address
          ? intl.formatMessage(
              integrationFormText.problemAddress,
              ODOO_EXAMPLES,
            )
          : db && !DATABASE.test(db)
            ? intl.formatMessage(integrationFormText.problemDatabase)
            : !editing && !apiKey
              ? intl.formatMessage(integrationFormText.problemKey)
              : apiKey &&
                  (apiKey.length < KEY_LENGTH.min ||
                    apiKey.length > KEY_LENGTH.max ||
                    !printable(apiKey))
                ? intl.formatMessage(integrationFormText.problemKeyFormat)
                : addressChanged && !apiKey
                  ? intl.formatMessage(integrationFormText.problemNewKey)
                  : expiryChanged &&
                      expiryTime !== undefined &&
                      (!Number.isFinite(expiryTime) ||
                        expiryTime <= Date.now() ||
                        expiryTime > Date.now() + MAX_EXPIRY_DAYS * DAY)
                    ? intl.formatMessage(integrationFormText.problemExpiry)
                    : adminRisk && apiKey && !acceptRisk
                      ? intl.formatMessage(integrationFormText.problemAccept, {
                          label: adminUserRiskAccept(),
                        })
                      : undefined;

  const toggle = (id: string, on: boolean) =>
    setChosen((now) => (on ? [...now, id] : now.filter((w) => w !== id)));
  const settings = (): {
    url: string;
    database?: string;
    environment: Environment;
  } => ({
    url: address,
    ...(db ? { database: db } : {}),
    environment,
  });

  const submit = async () => {
    if (problem) return;
    const key = apiKey;
    const accepting = adminRisk && acceptRisk;
    setApiKey("");
    const saved = await run(async (signal) => {
      const expiresAt = expiry ? `${expiry}T00:00:00Z` : undefined;
      if (integration) {
        const patch: {
          -readonly [K in keyof IntegrationUpdate]: IntegrationUpdate[K];
        } = {};
        if (trimmedName !== integration.name) patch.name = trimmedName;
        if (enabled !== integration.enabled) patch.enabled = enabled;
        if (addressChanged || environment !== integration.environment)
          patch.settings = settings();
        if (key) patch.apiKey = key;
        if (key && accepting) patch.acceptAdminUserRisk = true;
        if (expiryChanged) patch.secretExpiresAt = expiresAt ?? null;
        if (INTEGRATION_AREAS.some((a) => areas[a] !== integration.areas[a]))
          patch.areas = areas;
        if (!sameSet(chosen, shared)) {
          if (by === "community") patch.communityIds = chosen;
          else patch.workspaceIds = chosen;
        }
        if (Object.keys(patch).length === 0) return;
        await client.updateIntegration(
          orgId,
          integration.integrationId,
          patch,
          integration.revision,
          signal,
        );
        return;
      }
      const input = {
        name: trimmedName,
        alias,
        url: address,
        ...(db ? { database: db } : {}),
        environment,
        apiKey: key,
        ...(expiresAt ? { secretExpiresAt: expiresAt } : {}),
        areas,
        ...(by === "community"
          ? { communityIds: [...chosen].sort() }
          : { workspaceIds: [...chosen].sort() }),
        ...(accepting ? { acceptAdminUserRisk: true } : {}),
      };
      // The same request retried keeps its key; an edited one gets a new key.
      // Only a hash of the body is kept, in memory.
      const idempotencyKey = await idempotency.keyFor(input);
      await client.createIntegration(orgId, idempotencyKey, input, signal);
      idempotency.forget();
    });
    if (saved) onSaved();
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    if (!integration) return;
    setReloading(true);
    try {
      const latest = (
        await client.listIntegrations(orgId, new AbortController().signal)
      ).integrations.find((i) => i.integrationId === integration.integrationId);
      if (latest) onLatest(latest);
      else onGone();
    } catch {
      setReloading(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={
        editing
          ? intl.formatMessage(integrationFormText.editTitle, {
              name: integration.name,
            })
          : intl.formatMessage(integrationFormText.connectOdoo)
      }
      description={intl.formatMessage(integrationFormText.description)}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!!problem || pending}
          >
            {editing
              ? intl.formatMessage(commonText.saveChanges)
              : intl.formatMessage(integrationFormText.connect)}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {notice && (
          <p role="status" className="m-0 text-body-sm">
            {notice}
          </p>
        )}
        <div className="grid gap-1 text-caption text-subtle">
          <p className="m-0">
            {intl.formatMessage(integrationFormText.dedicatedUser)}
          </p>
          <p className="m-0">
            {intl.formatMessage(integrationFormText.readOnlyKey)}
          </p>
        </div>
        {editing && (
          <Checkbox
            label={intl.formatMessage(integrationFormText.enabled)}
            checked={enabled}
            onCheckedChange={setEnabled}
          />
        )}
        <Field label={intl.formatMessage(commonText.name)}>
          <Input
            autoComplete="off"
            value={name}
            maxLength={64}
            onValueChange={setName}
          />
        </Field>
        {(!editing || integration.alias) && (
          <Field
            label={intl.formatMessage(integrationFormText.aliasLabel)}
            description={
              editing
                ? intl.formatMessage(integrationFormText.aliasFixed)
                : intl.formatMessage(integrationFormText.aliasHint)
            }
          >
            <Input
              autoComplete="off"
              spellCheck={false}
              value={alias}
              maxLength={20}
              readOnly={editing}
              onValueChange={setAlias}
            />
          </Field>
        )}
        <Field
          label={intl.formatMessage(integrationFormText.odooUrl)}
          description={intl.formatMessage(
            integrationFormText.odooUrlHint,
            ODOO_EXAMPLES,
          )}
        >
          <Input
            autoComplete="off"
            spellCheck={false}
            value={url}
            onValueChange={setUrl}
          />
        </Field>
        <Field
          label={intl.formatMessage(integrationFormText.database)}
          description={intl.formatMessage(integrationFormText.databaseHint)}
          optional
        >
          <Input
            autoComplete="off"
            spellCheck={false}
            value={database}
            maxLength={63}
            onValueChange={setDatabase}
          />
        </Field>
        <Select
          variant="field"
          label={intl.formatMessage(integrationFormText.environment)}
          value={environment}
          onValueChange={(value) =>
            setEnvironment(value === "staging" ? "staging" : "production")
          }
          description={intl.formatMessage(integrationFormText.environmentHint)}
          groups={[
            {
              label: "",
              options: [
                {
                  value: "production",
                  label: intl.formatMessage(integrationFormText.production),
                },
                {
                  value: "staging",
                  label: intl.formatMessage(integrationFormText.staging),
                },
              ],
            },
          ]}
        />
        <Field
          label={intl.formatMessage(commonText.apiKey)}
          description={
            editing
              ? integration.hasSecret
                ? intl.formatMessage(integrationFormText.keyStored)
                : intl.formatMessage(integrationFormText.keyNone)
              : intl.formatMessage(integrationFormText.keyNew)
          }
          optional={editing}
        >
          <Input
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onValueChange={setApiKey}
          />
        </Field>
        <Field
          label={intl.formatMessage(commonText.keyExpiresOn)}
          description={intl.formatMessage(integrationFormText.keyExpiryHint)}
          optional
        >
          <Input type="date" value={expiry} onValueChange={setExpiry} />
        </Field>
        <fieldset className="m-0 grid gap-3 border-0 p-0">
          <legend className="text-label-sm">
            {intl.formatMessage(commonText.whatAgentsCanRead)}
          </legend>
          {INTEGRATION_AREAS.map((area) => (
            <Select
              key={area}
              variant="field"
              label={areaLabel(area)}
              value={areas[area]}
              onValueChange={(value) =>
                setAreas((now) => ({
                  ...now,
                  [area]: value === "read" ? "read" : "none",
                }))
              }
              groups={[
                {
                  label: "",
                  options: [
                    {
                      value: "none",
                      label: intl.formatMessage(integrationFormText.areaNone),
                    },
                    {
                      value: "read",
                      label: intl.formatMessage(integrationFormText.areaRead),
                    },
                  ],
                },
              ]}
            />
          ))}
        </fieldset>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">
            {intl.formatMessage(integrationFormText.communitiesLegend)}
          </legend>
          {rows.length === 0 ? (
            <p className="m-0 text-caption text-subtle">
              {intl.formatMessage(integrationFormText.noCommunities)}
            </p>
          ) : (
            rows.map(({ id, label }) => (
              <Checkbox
                key={id}
                label={label}
                checked={chosen.includes(id)}
                onCheckedChange={(on) => toggle(id, on)}
              />
            ))
          )}
        </fieldset>
        <div className="grid gap-1 text-caption text-subtle">
          <p className="m-0">
            {intl.formatMessage(integrationFormText.everybodyRead)}
          </p>
          <p className="m-0">
            {intl.formatMessage(integrationFormText.savingRestarts)}
          </p>
          {editing && (
            <p className="m-0">
              {intl.formatMessage(integrationFormText.unshareNote)}
            </p>
          )}
        </div>
        {adminRisk && (
          <div
            role="alert"
            className="grid gap-2 rounded-lg border border-default p-3"
          >
            <p className="m-0 text-body-sm">{adminUserRisk()}</p>
            <p className="m-0 text-body-sm">
              {intl.formatMessage(integrationFormText.keyNotKept)}
            </p>
            <Checkbox
              label={adminUserRiskAccept()}
              checked={acceptRisk}
              onCheckedChange={setAcceptRisk}
            />
          </div>
        )}
        {error !== undefined && !refusedAdmin && (
          <div className="grid gap-2">
            <ErrorLine error={error} message={failureMessage(error)} />
            {conflict && (
              <div>
                <Button loading={reloading} onClick={() => void loadLatest()}>
                  {intl.formatMessage(commonText.loadLatest)}
                </Button>
              </div>
            )}
          </div>
        )}
        {/* The refusal itself is explained above, so what still blocks saving
            (such as the key to paste again) must stay visible. */}
        {problem && (error === undefined || refusedAdmin) && (
          <p className="m-0 text-caption text-subtle">{problem}</p>
        )}
      </form>
    </Dialog>
  );
}
