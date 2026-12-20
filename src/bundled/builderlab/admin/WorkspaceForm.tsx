import { useId, useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import {
  AdminApiError,
  type AdminClient,
  type WorkspaceUpdate,
} from "./client";
import { effortLabel, harnessLabel } from "./format";
import { ErrorLine } from "./parts";
import {
  KNOWN_HARNESSES,
  type Connection,
  type QuotaInput,
  type Workspace,
} from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

const QUOTA_FIELDS = [
  { key: "maxAgents", label: "Agents", whole: true },
  { key: "volumeGib", label: "Storage (GiB)", whole: true },
  { key: "monthlyBudgetUsd", label: "Monthly budget (USD)", whole: false },
  { key: "rpm", label: "Requests per minute", whole: true },
  { key: "tpm", label: "Tokens per minute", whole: true },
] as const satisfies readonly {
  key: keyof QuotaInput;
  label: string;
  whole: boolean;
}[];
type QuotaKey = (typeof QUOTA_FIELDS)[number]["key"];

type Draft = {
  name: string;
  harnesses: string[];
  defaultHarness: string;
  connectionId: string;
  models: string[];
  defaultModel: string;
  effort: string;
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

function initialDraft(
  workspace: Workspace | undefined,
  connections: readonly Connection[],
): Draft {
  if (workspace)
    return {
      name: workspace.name,
      harnesses: [...workspace.allowedHarnesses],
      defaultHarness: workspace.defaultHarness,
      connectionId: workspace.connectionId,
      models: [...workspace.allowedModels],
      defaultModel: workspace.defaultModel?.modelId ?? "",
      effort: workspace.defaultModel?.reasoningEffort ?? "",
      quota: Object.fromEntries(
        QUOTA_FIELDS.map(({ key }) => [key, String(workspace.quota[key])]),
      ) as Record<QuotaKey, string>,
    };
  const connection =
    connections.find((c) => c.kind === "aigentis_bedrock") ?? connections[0];
  const first = connection?.models[0]?.modelId ?? "";
  return {
    name: "",
    harnesses: ["colmenis-agent"],
    defaultHarness: "colmenis-agent",
    connectionId: connection?.connectionId ?? "",
    models: connection?.models.map((model) => model.modelId) ?? [],
    defaultModel: first,
    effort: effortFor(connection, first, "medium"),
    quota: {
      maxAgents: "",
      volumeGib: "",
      monthlyBudgetUsd: "",
      rpm: "",
      tpm: "",
    },
  };
}

/** Reads a quota field: empty is "not set", anything else must be a non-negative number. */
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

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** Create or edit one workspace. `workspace` is the version being edited; a
 * stale one is a conflict the person resolves by loading the latest. */
export function WorkspaceForm({
  client,
  orgId,
  workspace,
  connections,
  notice,
  onClose,
  onSaved,
  onLatest,
}: {
  client: AdminClient;
  orgId: string;
  workspace?: Workspace | undefined;
  connections: readonly Connection[];
  /** Said above the form, such as that the latest version replaced the draft. */
  notice?: string | undefined;
  onClose(): void;
  onSaved(): void;
  /** Loads the latest version into the form, discarding this draft. */
  onLatest(workspace: Workspace): void;
}) {
  const [draft, setDraft] = useState(() =>
    initialDraft(workspace, connections),
  );
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const [reloading, setReloading] = useState(false);
  const formId = useId();
  const editing = workspace !== undefined;
  const connection = connections.find(
    (c) => c.connectionId === draft.connectionId,
  );
  const offered = connection?.models ?? [];
  // A model the workspace allows but the connection no longer offers stays visible.
  const modelRows = [
    ...offered.map((model) => ({
      id: model.modelId,
      label: model.displayName,
    })),
    ...draft.models
      .filter((id) => !offered.some((model) => model.modelId === id))
      .map((id) => ({ id, label: `${id} (no longer offered)` })),
  ];
  const patch = (changes: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...changes }));
  const harnessIds = [
    ...KNOWN_HARNESSES,
    ...draft.harnesses.filter(
      (id) => !(KNOWN_HARNESSES as readonly string[]).includes(id),
    ),
  ];
  const quota = readQuota(draft);
  const name = draft.name.trim();
  const problem =
    !name || name.length > 64
      ? "Enter a name of 1 to 64 characters."
      : draft.harnesses.length === 0
        ? "Allow at least one harness."
        : !draft.harnesses.includes(draft.defaultHarness)
          ? "Choose a default harness the workspace allows."
          : !connection
            ? "Choose a model connection."
            : draft.models.length === 0
              ? "Allow at least one model."
              : !draft.models.includes(draft.defaultModel) || !draft.effort
                ? "Choose a default model and reasoning effort."
                : quota === "invalid"
                  ? "Enter limits as whole numbers, or leave them blank."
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

  const changes = (): WorkspaceUpdate => {
    if (!workspace || quota === "invalid") return {};
    const changed: Record<string, unknown> = {};
    if (name !== workspace.name) changed.name = name;
    if (!sameSet(draft.harnesses, workspace.allowedHarnesses))
      changed.allowedHarnesses = draft.harnesses;
    if (draft.defaultHarness !== workspace.defaultHarness)
      changed.defaultHarness = draft.defaultHarness;
    const connectionChanged = draft.connectionId !== workspace.connectionId;
    if (connectionChanged) changed.connectionId = draft.connectionId;
    // A new connection needs its models and default model in the same request.
    if (connectionChanged || !sameSet(draft.models, workspace.allowedModels))
      changed.allowedModels = draft.models;
    if (
      connectionChanged ||
      draft.defaultModel !== workspace.defaultModel?.modelId ||
      draft.effort !== workspace.defaultModel?.reasoningEffort
    )
      changed.defaultModel = {
        modelId: draft.defaultModel,
        reasoningEffort: draft.effort,
      };
    const limits = Object.fromEntries(
      Object.entries(quota).filter(
        ([key, value]) => value !== workspace.quota[key as QuotaKey],
      ),
    );
    if (Object.keys(limits).length) changed.quota = limits;
    return changed as WorkspaceUpdate;
  };

  const submit = async () => {
    if (problem || quota === "invalid") return;
    const saved = await run(async (signal) => {
      if (workspace) {
        const patchBody = changes();
        if (Object.keys(patchBody).length === 0) return;
        await client.updateWorkspace(
          orgId,
          workspace.workspaceId,
          patchBody,
          workspace.revision,
          signal,
        );
        return;
      }
      const input = {
        name,
        allowedHarnesses: draft.harnesses,
        defaultHarness: draft.defaultHarness,
        connectionId: draft.connectionId,
        allowedModels: draft.models,
        defaultModel: {
          modelId: draft.defaultModel,
          reasoningEffort: draft.effort,
        },
        quota,
      };
      // The same request retried keeps its key; an edited one gets a new key.
      const key = await idempotency.keyFor(input);
      await client.createWorkspace(orgId, key, input, signal);
      idempotency.forget();
    });
    if (saved) onSaved();
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    if (!workspace) return;
    setReloading(true);
    try {
      onLatest(
        await client.getWorkspace(
          orgId,
          workspace.workspaceId,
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
      title={editing ? `Edit ${workspace.name}` : "New workspace"}
      description="A workspace is where agents run, with its own members, harnesses and model access."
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
            {editing ? "Save changes" : "Create workspace"}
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
        <Field label="Name">
          <Input
            autoComplete="off"
            value={draft.name}
            maxLength={64}
            onValueChange={(value) => patch({ name: value })}
          />
        </Field>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">Harnesses agents may use</legend>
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
          label="Default harness"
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
        <Select
          variant="field"
          label="Model connection"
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
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">Models agents may use</legend>
          {modelRows.map(({ id, label }) => (
            <Checkbox
              key={id}
              label={label}
              checked={draft.models.includes(id)}
              onCheckedChange={(on) => toggleModel(id, on)}
            />
          ))}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            variant="field"
            label="Default model"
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
            label="Reasoning effort"
            value={draft.effort}
            onValueChange={(value) => patch({ effort: value })}
            groups={[
              {
                label: "",
                options: supported(connection, draft.defaultModel).map(
                  (effort) => ({
                    value: effort,
                    label: effortLabel(effort),
                  }),
                ),
              },
            ]}
          />
        </div>
        <fieldset className="m-0 grid gap-3 border-0 p-0">
          <legend className="text-label-sm">Limits</legend>
          <p className="m-0 text-caption text-subtle">
            {editing
              ? "Leave a limit as it is to keep it. A limit can’t be higher than the organization’s."
              : "Leave a limit blank to use the default. A limit can’t be higher than the organization’s."}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {QUOTA_FIELDS.map(({ key, label }) => (
              <Field key={key} label={label}>
                <Input
                  inputMode="decimal"
                  autoComplete="off"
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
                  Load the latest changes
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
