import { useId, useState } from "react";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import {
  AdminApiError,
  type AdminClient,
  type CommunitySettingsUpdate,
} from "./client";
import { commonText } from "./common-text";
import { effortLabel, harnessLabel } from "./format";
import { ErrorLine } from "./parts";
import {
  KNOWN_HARNESSES,
  type CommunitySettings,
  type Connection,
  type Integration,
  type Knowledge,
  type QuotaInput,
} from "./schema";
import { knowledgeText } from "./knowledge-text";
import { useSubmit } from "./use-submit";

import { plain } from "../../../i18n/descriptors";

const settingsText = plain(
  defineMessages({
    title: {
      id: "admin.communitySettings.title",
      defaultMessage: "Settings of {name}",
    },
    description: {
      id: "admin.communitySettings.description",
      defaultMessage:
        "What the agents of this community may use: harnesses, models, limits and the budget for agents on people’s computers.",
    },
    problemBudget: {
      id: "admin.communitySettings.problemBudget",
      defaultMessage:
        "Enter the local agent budget as a number, or leave it blank.",
    },
    deleting: {
      id: "admin.communitySettings.deleting",
      defaultMessage:
        "This community is being deleted, so its settings can’t be changed.",
    },
    archived: {
      id: "admin.communitySettings.archived",
      defaultMessage:
        "This community is archived, so its settings can’t be changed.",
    },
    noneChosen: {
      id: "admin.communitySettings.noneChosen",
      defaultMessage: "None chosen",
    },
    adminChoosesConnection: {
      id: "admin.communitySettings.adminChoosesConnection",
      defaultMessage:
        "An organization administrator chooses the model connection.",
    },
    integrationsLegend: {
      id: "admin.communitySettings.integrationsLegend",
      defaultMessage: "Integration accounts agents may use",
    },
    adminChoosesThese: {
      id: "admin.communitySettings.adminChoosesThese",
      defaultMessage: "An organization administrator chooses these.",
    },
    budgetLabel: {
      id: "admin.communitySettings.budgetLabel",
      defaultMessage: "Local agent budget (USD per person per month)",
    },
    budgetRestricted: {
      id: "admin.communitySettings.budgetRestricted",
      defaultMessage:
        "What each person’s agents on their own computer may spend through the Colmenis gateway in this community. An organization administrator sets it.",
    },
    budgetHint: {
      id: "admin.communitySettings.budgetHint",
      defaultMessage:
        "What each person’s agents on their own computer may spend through the Colmenis gateway in this community. Leave blank to keep the current budget.",
    },
    limitsRestricted: {
      id: "admin.communitySettings.limitsRestricted",
      defaultMessage: "An organization administrator sets the limits.",
    },
    limitsHint: {
      id: "admin.communitySettings.limitsHint",
      defaultMessage:
        "Leave a limit as it is to keep it. A limit can’t be higher than the organization’s.",
    },
  }),
);

const QUOTA_FIELDS = [
  { key: "maxAgents", label: commonText.agents, whole: true },
  { key: "volumeGib", label: commonText.quotaStorage, whole: true },
  { key: "monthlyBudgetUsd", label: commonText.quotaBudget, whole: false },
  { key: "rpm", label: commonText.quotaRpm, whole: true },
  { key: "tpm", label: commonText.quotaTpm, whole: true },
] as const satisfies readonly {
  key: keyof QuotaInput;
  label: MessageDescriptor;
  whole: boolean;
}[];
type QuotaKey = (typeof QUOTA_FIELDS)[number]["key"];

type Draft = {
  harnesses: string[];
  defaultHarness: string;
  connectionId: string;
  models: string[];
  defaultModel: string;
  effort: string;
  budget: string;
  quota: Record<QuotaKey, string>;
};

const supported = (connection: Connection | undefined, modelId: string) =>
  connection?.models.find((model) => model.modelId === modelId)
    ?.reasoningEfforts ?? [];
/** Keeps the chosen effort when the model offers it, else a middle choice. */
const effortFor = (
  connection: Connection | undefined,
  modelId: string,
  wanted: string,
) => {
  const efforts = supported(connection, modelId);
  return efforts.includes(wanted)
    ? wanted
    : (efforts.find((effort) => effort === "medium") ?? efforts[0] ?? wanted);
};

const initialDraft = (settings: CommunitySettings): Draft => ({
  harnesses: [...settings.allowedHarnesses],
  defaultHarness: settings.defaultHarness,
  connectionId: settings.connectionIds[0] ?? "",
  models: [...settings.allowedModels],
  defaultModel: settings.defaultModel?.modelId ?? "",
  effort: settings.defaultModel?.reasoningEffort ?? "",
  budget:
    settings.localGatewayBudgetUsd === null
      ? ""
      : String(settings.localGatewayBudgetUsd),
  quota: Object.fromEntries(
    QUOTA_FIELDS.map(({ key }) => [key, String(settings.quota[key])]),
  ) as Record<QuotaKey, string>,
});

/** Reads the limits: empty is "not set", anything else a non-negative number. */
function readQuota(draft: Draft): QuotaInput | "invalid" {
  const quota: Record<string, number> = {};
  for (const { key, whole } of QUOTA_FIELDS) {
    const text = draft.quota[key].trim();
    if (!text) continue;
    const value = Number(text);
    if (
      !Number.isFinite(value) ||
      value < 0 ||
      (whole && !Number.isInteger(value))
    )
      return "invalid";
    quota[key] = value;
  }
  return quota as QuotaInput;
}
/** The budget field: `undefined` when blank (keep it), else a number >= 0. */
function readBudget(draft: Draft): number | undefined | "invalid" {
  const text = draft.budget.trim();
  if (!text) return undefined;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : "invalid";
}

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

const toggled = (set: ReadonlySet<string>, id: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(id);
  else next.delete(id);
  return next;
};

/** Edits what one community lets its agents use. `settings` is the version
 * being edited; a stale one is a conflict the person resolves by loading the
 * latest. Limits and the local agent budget are an organization
 * administrator's to set, which the panel's reader is.
 *
 * Where the runtime names the community's workspace row, it also chooses the
 * integration accounts agents may use, saved with the settings through
 * `workspace_ids` of `integrations/update`. A knowledge base belongs to one
 * community, so its bases are listed here and managed in Knowledge. */
export function CommunitySettingsForm({
  client,
  orgId,
  name,
  settings,
  restricted = false,
  connections,
  knowledge = [],
  integrations = [],
  notice,
  onClose,
  onSaved,
  onLatest,
}: {
  client: AdminClient;
  orgId: string;
  /** The community's name, for the title. */
  name: string;
  settings: CommunitySettings;
  /** The reader administers this community but not the organization: the
   * limits, the local agent budget, the model connection and what is shared
   * with the community are shown, never changed or sent. */
  restricted?: boolean;
  connections: readonly Connection[];
  /** The organization's knowledge bases and integration accounts. */
  knowledge?: readonly Knowledge[];
  integrations?: readonly Integration[];
  notice?: string | undefined;
  onClose(): void;
  onSaved(): void;
  /** Loads the latest version into the form, discarding this draft. */
  onLatest(settings: CommunitySettings): void;
}) {
  const intl = activeIntl();
  const [draft, setDraft] = useState(() => initialDraft(settings));
  const { pending, error, run } = useSubmit();
  const [reloading, setReloading] = useState(false);
  const workspaceId = settings.workspaceId;
  const owned = knowledge.filter(
    (base) => base.communityId === settings.communityId,
  );
  const startIntegrations = new Set(settings.integrationAccountIds);
  const [integrationsOn, setIntegrationsOn] = useState(startIntegrations);
  const formId = useId();
  const archived =
    settings.status === "archived" || settings.status === "deleting";
  const connection = connections.find(
    (c) => c.connectionId === draft.connectionId,
  );
  const offered = connection?.models ?? [];
  // A model the community allows but the connection no longer offers stays visible.
  const modelRows = [
    ...offered.map((model) => ({
      id: model.modelId,
      label: model.displayName,
    })),
    ...draft.models
      .filter((id) => !offered.some((model) => model.modelId === id))
      .map((id) => ({
        id,
        // Without the connection's models, none is known to be gone.
        label: restricted
          ? id
          : intl.formatMessage(commonText.noLongerOffered, { id }),
      })),
  ];
  // Without the connection's models, the efforts a model supports are unknown.
  const effortOptions = restricted
    ? [...new Set([draft.effort, "low", "medium", "high"].filter(Boolean))]
    : supported(connection, draft.defaultModel);
  const patch = (changes: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...changes }));
  const harnessIds = [
    ...KNOWN_HARNESSES,
    ...draft.harnesses.filter(
      (id) => !(KNOWN_HARNESSES as readonly string[]).includes(id),
    ),
  ];
  const quota = restricted ? ({} as QuotaInput) : readQuota(draft);
  const budget = restricted ? undefined : readBudget(draft);
  const problem =
    draft.harnesses.length === 0
      ? intl.formatMessage(commonText.problemHarness)
      : !draft.harnesses.includes(draft.defaultHarness)
        ? intl.formatMessage(commonText.problemDefaultHarness)
        : !connection && !restricted
          ? intl.formatMessage(commonText.problemConnection)
          : draft.models.length === 0
            ? intl.formatMessage(commonText.problemModels)
            : !draft.models.includes(draft.defaultModel) || !draft.effort
              ? intl.formatMessage(commonText.problemDefaultModel)
              : quota === "invalid"
                ? intl.formatMessage(commonText.problemLimits)
                : budget === "invalid"
                  ? intl.formatMessage(settingsText.problemBudget)
                  : undefined;

  const toggleHarness = (id: string, on: boolean) => {
    const harnesses = on
      ? [...draft.harnesses, id]
      : draft.harnesses.filter((h) => h !== id);
    patch({
      harnesses,
      defaultHarness: harnesses.includes(draft.defaultHarness)
        ? draft.defaultHarness
        : (harnesses[0] ?? ""),
    });
  };
  const chooseConnection = (connectionId: string) => {
    const next = connections.find((c) => c.connectionId === connectionId);
    const first = next?.models[0]?.modelId ?? "";
    patch({
      connectionId,
      models: next?.models.map((model) => model.modelId) ?? [],
      defaultModel: first,
      effort: effortFor(next, first, draft.effort),
    });
  };
  const toggleModel = (id: string, on: boolean) => {
    const models = on
      ? [...draft.models, id]
      : draft.models.filter((m) => m !== id);
    const defaultModel = models.includes(draft.defaultModel)
      ? draft.defaultModel
      : (models[0] ?? "");
    patch({
      models,
      defaultModel,
      effort: effortFor(connection, defaultModel, draft.effort),
    });
  };

  const changes = (): CommunitySettingsUpdate => {
    if (quota === "invalid" || budget === "invalid") return {};
    const changed: Record<string, unknown> = {};
    if (!sameSet(draft.harnesses, settings.allowedHarnesses))
      changed.allowedHarnesses = draft.harnesses;
    if (draft.defaultHarness !== settings.defaultHarness)
      changed.defaultHarness = draft.defaultHarness;
    const connectionChanged = draft.connectionId !== settings.connectionIds[0];
    if (connectionChanged) changed.connectionId = draft.connectionId;
    // A new connection needs its models and default model in the same request.
    if (connectionChanged || !sameSet(draft.models, settings.allowedModels))
      changed.allowedModels = draft.models;
    if (
      connectionChanged ||
      draft.defaultModel !== settings.defaultModel?.modelId ||
      draft.effort !== settings.defaultModel?.reasoningEffort
    )
      changed.defaultModel = {
        modelId: draft.defaultModel,
        reasoningEffort: draft.effort,
      };
    const limits = Object.fromEntries(
      Object.entries(quota).filter(
        ([key, value]) => value !== settings.quota[key as QuotaKey],
      ),
    );
    if (Object.keys(limits).length) changed.quota = limits;
    if (budget !== undefined && budget !== settings.localGatewayBudgetUsd)
      changed.localGatewayBudgetUsd = budget;
    return changed as CommunitySettingsUpdate;
  };

  const submit = async () => {
    if (problem || archived) return;
    const saved = await run(async (signal) => {
      const patchBody = changes();
      if (Object.keys(patchBody).length > 0)
        await client.updateCommunitySettings(
          orgId,
          settings.communityId,
          patchBody,
          settings.revision,
          signal,
        );
      if (!workspaceId) return;
      // Each base and account keeps the other communities it is shared with.
      const sharedWith = (ids: readonly string[], on: boolean) =>
        on
          ? [...new Set([...ids, workspaceId])]
          : ids.filter((id) => id !== workspaceId);
      for (const account of integrations)
        if (
          integrationsOn.has(account.integrationId) !==
          startIntegrations.has(account.integrationId)
        )
          await client.updateIntegration(
            orgId,
            account.integrationId,
            {
              workspaceIds: sharedWith(
                account.workspaceIds,
                integrationsOn.has(account.integrationId),
              ),
            },
            account.revision,
            signal,
          );
    });
    if (saved) onSaved();
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    setReloading(true);
    try {
      onLatest(
        await client.getCommunitySettings(
          orgId,
          settings.communityId,
          new AbortController().signal,
        ),
      );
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
      title={intl.formatMessage(settingsText.title, { name })}
      description={intl.formatMessage(settingsText.description)}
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
            disabled={!!problem || pending || archived}
          >
            {intl.formatMessage(commonText.saveChanges)}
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
        {archived && (
          <p role="status" className="m-0 text-body-sm">
            {settings.status === "deleting"
              ? intl.formatMessage(settingsText.deleting)
              : intl.formatMessage(settingsText.archived)}
          </p>
        )}
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">
            {intl.formatMessage(commonText.allowedHarnesses)}
          </legend>
          {harnessIds.map((id) => (
            <Checkbox
              key={id}
              label={harnessLabel(id)}
              checked={draft.harnesses.includes(id)}
              onCheckedChange={(on) => toggleHarness(id, on)}
            />
          ))}
        </fieldset>
        <Select
          variant="field"
          label={intl.formatMessage(commonText.harness)}
          value={draft.defaultHarness}
          onValueChange={(value) => patch({ defaultHarness: value })}
          groups={[
            {
              label: "",
              options: draft.harnesses.map((id) => ({
                value: id,
                label: harnessLabel(id),
              })),
            },
          ]}
        />
        {restricted ? (
          <div className="grid gap-1">
            <p className="m-0 text-label-sm">
              {intl.formatMessage(commonText.modelConnection)}
            </p>
            <p className="m-0 break-words text-body-sm">
              {settings.connectionIds[0] ??
                intl.formatMessage(settingsText.noneChosen)}
            </p>
            <p className="m-0 text-caption text-subtle">
              {intl.formatMessage(settingsText.adminChoosesConnection)}
            </p>
          </div>
        ) : (
          <Select
            variant="field"
            label={intl.formatMessage(commonText.modelConnection)}
            value={draft.connectionId}
            onValueChange={chooseConnection}
            groups={[
              {
                label: "",
                options: connections.map((c) => ({
                  value: c.connectionId,
                  label: c.name,
                })),
              },
            ]}
          />
        )}
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">
            {intl.formatMessage(commonText.allowedModels)}
          </legend>
          {modelRows.map(({ id, label }) => (
            <Checkbox
              key={id}
              label={label}
              checked={draft.models.includes(id)}
              onCheckedChange={(on) => toggleModel(id, on)}
            />
          ))}
        </fieldset>
        {owned.length > 0 && (
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="text-label-sm">
              {intl.formatMessage(knowledgeText.settingsLegend)}
            </legend>
            <ul className="m-0 grid list-none gap-1 p-0 text-body-sm">
              {owned.map((base) => (
                <li key={base.knowledgeId}>
                  {base.paused
                    ? intl.formatMessage(knowledgeText.settingsPaused, {
                        name: base.name,
                      })
                    : base.name}
                </li>
              ))}
            </ul>
            <p className="m-0 text-caption text-subtle">
              {intl.formatMessage(knowledgeText.settingsNote)}
            </p>
          </fieldset>
        )}
        {workspaceId && integrations.length > 0 && (
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="text-label-sm">
              {intl.formatMessage(settingsText.integrationsLegend)}
            </legend>
            {restricted && (
              <p className="m-0 text-caption text-subtle">
                {intl.formatMessage(settingsText.adminChoosesThese)}
              </p>
            )}
            {integrations.map((account) => (
              <Checkbox
                key={account.integrationId}
                label={account.name}
                disabled={restricted}
                checked={integrationsOn.has(account.integrationId)}
                onCheckedChange={(on) =>
                  setIntegrationsOn((previous) =>
                    toggled(previous, account.integrationId, on === true),
                  )
                }
              />
            ))}
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            variant="field"
            label={intl.formatMessage(commonText.defaultModel)}
            value={draft.defaultModel}
            onValueChange={(value) =>
              patch({
                defaultModel: value,
                effort: effortFor(connection, value, draft.effort),
              })
            }
            groups={[
              {
                label: "",
                options: modelRows
                  .filter(({ id }) => draft.models.includes(id))
                  .map(({ id, label }) => ({ value: id, label })),
              },
            ]}
          />
          <Select
            variant="field"
            label={intl.formatMessage(commonText.reasoningEffort)}
            value={draft.effort}
            onValueChange={(value) => patch({ effort: value })}
            groups={[
              {
                label: "",
                options: effortOptions.map((effort) => ({
                  value: effort,
                  label: effortLabel(effort),
                })),
              },
            ]}
          />
        </div>
        <Field
          label={intl.formatMessage(settingsText.budgetLabel)}
          description={
            restricted
              ? intl.formatMessage(settingsText.budgetRestricted)
              : intl.formatMessage(settingsText.budgetHint)
          }
        >
          <Input
            inputMode="decimal"
            autoComplete="off"
            disabled={restricted}
            value={draft.budget}
            onValueChange={(value) => patch({ budget: value })}
          />
        </Field>
        <fieldset className="m-0 grid gap-3 border-0 p-0">
          <legend className="text-label-sm">
            {intl.formatMessage(commonText.limits)}
          </legend>
          <p className="m-0 text-caption text-subtle">
            {restricted
              ? intl.formatMessage(settingsText.limitsRestricted)
              : intl.formatMessage(settingsText.limitsHint)}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {QUOTA_FIELDS.map(({ key, label }) => (
              <Field key={key} label={intl.formatMessage(label)}>
                <Input
                  inputMode="decimal"
                  autoComplete="off"
                  disabled={restricted}
                  value={draft.quota[key]}
                  onValueChange={(value) =>
                    patch({ quota: { ...draft.quota, [key]: value } })
                  }
                />
              </Field>
            ))}
          </div>
        </fieldset>
        {error !== undefined && (
          <div className="grid gap-2">
            <ErrorLine error={error} />
            {conflict && (
              <div>
                <Button loading={reloading} onClick={() => void loadLatest()}>
                  {intl.formatMessage(commonText.loadLatest)}
                </Button>
              </div>
            )}
          </div>
        )}
        {problem && error === undefined && (
          <p className="m-0 text-caption text-subtle">{problem}</p>
        )}
      </form>
    </Dialog>
  );
}
