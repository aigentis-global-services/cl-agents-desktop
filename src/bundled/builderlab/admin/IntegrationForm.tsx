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
import {
  ADMIN_USER_RISK,
  ADMIN_USER_RISK_ACCEPT,
  odooOrigin,
} from "./integration-text";
import { ErrorLine } from "./parts";
import {
  type AreaAccess,
  INTEGRATION_AREAS,
  type Integration,
  type IntegrationArea,
  type Workspace,
} from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

const DATABASE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,62}$/;
const KEY_LENGTH = { min: 16, max: 128 };
const MAX_EXPIRY_DAYS = 400;
const DAY = 86_400_000;
const AREA_LABELS: Record<IntegrationArea, string> = {
  contacts: "Contacts",
  sales: "Sales",
  inventory: "Inventory",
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
    return "An organization can have at most 10 integrations. Disconnect one first.";
  return undefined;
}

/** Connect Odoo (`integration` absent) or edit a connected one. The key is
 * write-only: it is never filled in, and is emptied the moment it is sent. */
export function IntegrationForm({
  client,
  orgId,
  integration,
  workspaces,
  notice,
  onClose,
  onSaved,
  onLatest,
  onGone,
}: {
  client: AdminClient;
  orgId: string;
  integration?: Integration | undefined;
  workspaces: readonly Workspace[];
  notice?: string | undefined;
  onClose(): void;
  onSaved(): void;
  onLatest(integration: Integration): void;
  onGone(): void;
}) {
  const editing = integration !== undefined;
  const [name, setName] = useState(integration?.name ?? "");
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
  const [chosen, setChosen] = useState<string[]>([
    ...(integration?.workspaceIds ?? []),
  ]);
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
    ...workspaces
      .filter((w) => w.status === "active" || chosen.includes(w.workspaceId))
      .map((w) => ({
        id: w.workspaceId,
        label: w.status === "active" ? w.name : `${w.name} (being deleted)`,
      })),
    ...chosen
      .filter((id) => !workspaces.some((w) => w.workspaceId === id))
      .map((id) => ({ id, label: "A community that no longer exists" })),
  ];
  const addressChanged =
    editing &&
    (address !== integration.url || db !== (integration.database ?? ""));
  const expiryChanged = expiry !== dateOf(integration?.secretExpiresAt ?? null);
  const expiryTime = expiry ? Date.parse(`${expiry}T00:00:00Z`) : undefined;
  const problem =
    !trimmedName || trimmedName.length > 64 || hasControl(trimmedName)
      ? "Enter a name of 1 to 64 characters."
      : !address
        ? "Enter the https address of your Odoo, such as https://<name>.odoo.com or https://odoo.example.com, without a port."
        : db && !DATABASE.test(db)
          ? "The database name uses letters, digits, dots, hyphens and underscores, up to 63 characters."
          : !editing && !apiKey
            ? "Enter the API key of the Odoo user."
            : apiKey &&
                (apiKey.length < KEY_LENGTH.min ||
                  apiKey.length > KEY_LENGTH.max ||
                  !printable(apiKey))
              ? "An Odoo API key has 16 to 128 characters, without spaces."
              : addressChanged && !apiKey
                ? "Changing the URL or database needs a new API key, so a saved key is only ever sent to the address it was entered for."
                : expiryChanged &&
                    expiryTime !== undefined &&
                    (!Number.isFinite(expiryTime) ||
                      expiryTime <= Date.now() ||
                      expiryTime > Date.now() + MAX_EXPIRY_DAYS * DAY)
                  ? "The key’s expiry must be in the future and within 400 days."
                  : adminRisk && apiKey && !acceptRisk
                    ? `Tick “${ADMIN_USER_RISK_ACCEPT}” to use a key whose Odoo user has the Settings right.`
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
        if (!sameSet(chosen, integration.workspaceIds))
          patch.workspaceIds = chosen;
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
        url: address,
        ...(db ? { database: db } : {}),
        environment,
        apiKey: key,
        ...(expiresAt ? { secretExpiresAt: expiresAt } : {}),
        areas,
        workspaceIds: [...chosen].sort(),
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
      title={editing ? `Edit ${integration.name}` : "Connect Odoo"}
      description="Lets the agents of the communities you choose read Odoo, never change it."
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!!problem || pending}
          >
            {editing ? "Save changes" : "Connect"}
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
            Use a dedicated Odoo user without Settings rights, and with only the
            groups of the areas you choose below.
          </p>
          <p className="m-0">On Odoo 20 a read-only API key is recommended.</p>
        </div>
        {editing && (
          <Checkbox
            label="Enabled"
            checked={enabled}
            onCheckedChange={setEnabled}
          />
        )}
        <Field label="Name">
          <Input
            autoComplete="off"
            value={name}
            maxLength={64}
            onValueChange={setName}
          />
        </Field>
        <Field
          label="Odoo URL"
          description="The address you open Odoo at, such as https://<name>.odoo.com or https://odoo.example.com. A path such as /odoo is dropped."
        >
          <Input
            autoComplete="off"
            spellCheck={false}
            value={url}
            onValueChange={setUrl}
          />
        </Field>
        <Field
          label="Database"
          description="Only where the address serves several databases, such as Odoo.sh staging branches."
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
          label="Environment"
          value={environment}
          onValueChange={(value) =>
            setEnvironment(value === "staging" ? "staging" : "production")
          }
          description="Staging databases hold a copy of production data, so treat them as production."
          groups={[
            {
              label: "",
              options: [
                { value: "production", label: "Production" },
                { value: "staging", label: "Staging" },
              ],
            },
          ]}
        />
        <Field
          label="API key"
          description={
            editing
              ? integration.hasSecret
                ? "A key is stored and can’t be shown. Enter a new one to rotate it, or leave this empty to keep it."
                : "No key is stored. Enter one to store it."
              : "Checked against Odoo first, then stored for this integration only. It can’t be shown again."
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
          label="Key expires on"
          description="The expiry you chose in Odoo. Colmenis warns 14 and 3 days before."
          optional
        >
          <Input type="date" value={expiry} onValueChange={setExpiry} />
        </Field>
        <fieldset className="m-0 grid gap-3 border-0 p-0">
          <legend className="text-label-sm">What agents can read</legend>
          {INTEGRATION_AREAS.map((area) => (
            <Select
              key={area}
              variant="field"
              label={AREA_LABELS[area]}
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
                    { value: "none", label: "None" },
                    { value: "read", label: "Read" },
                  ],
                },
              ]}
            />
          ))}
        </fieldset>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">
            Communities that may read it
          </legend>
          {rows.length === 0 ? (
            <p className="m-0 text-caption text-subtle">
              There are no communities yet. Create one first.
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
            Everybody who can instruct the agents of the chosen communities can
            read what those agents read from Odoo.
          </p>
          <p className="m-0">
            Saving restarts the agents of the communities concerned, and that
            interrupts what they are doing.
          </p>
        </div>
        {adminRisk && (
          <div
            role="alert"
            className="grid gap-2 rounded-lg border border-default p-3"
          >
            <p className="m-0 text-body-sm">{ADMIN_USER_RISK}</p>
            <p className="m-0 text-body-sm">
              The key isn’t kept after a refusal. Paste the API key again and
              tick the box to continue.
            </p>
            <Checkbox
              label={ADMIN_USER_RISK_ACCEPT}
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
                  Load the latest changes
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
