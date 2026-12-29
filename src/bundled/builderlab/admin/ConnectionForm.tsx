import { useId, useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import { PlusIcon, TrashIcon } from "../../../shared/design-system/icons";
import {
  AdminApiError,
  type AdminClient,
  type ConnectionSettingsInput,
  type ModelInput,
} from "./client";
import { commonText } from "./common-text";
import { kindLabel } from "./format";
import { ErrorLine } from "./parts";
import type { Connection, ConnectionKind } from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const connectionFormText = plain(
  defineMessages({
    problemName: {
      id: "admin.connectionForm.problemName",
      defaultMessage: "Enter a name of 1 to 64 characters.",
    },
    problemRoleArn: {
      id: "admin.connectionForm.problemRoleArn",
      defaultMessage: "Enter the role’s ARN, such as {example}.",
    },
    problemUrl: {
      id: "admin.connectionForm.problemUrl",
      defaultMessage:
        "Enter an https:// address with no credentials, query or fragment.",
    },
    problemSecret: {
      id: "admin.connectionForm.problemSecret",
      defaultMessage: "Enter the API key.",
    },
    problemModelCount: {
      id: "admin.connectionForm.problemModelCount",
      defaultMessage: "Define 1 to {max} models.",
    },
    problemModelNames: {
      id: "admin.connectionForm.problemModelNames",
      defaultMessage:
        "Model names use lowercase letters, numbers, dots, hyphens and underscores, and start with a letter or number.",
    },
    problemModelUnique: {
      id: "admin.connectionForm.problemModelUnique",
      defaultMessage: "Each model needs its own name.",
    },
    problemModelFields: {
      id: "admin.connectionForm.problemModelFields",
      defaultMessage:
        "Give each model an upstream model, a display name and at least one reasoning effort.",
    },
    editTitle: {
      id: "admin.connectionForm.editTitle",
      defaultMessage: "Edit {name}",
    },
    newTitle: {
      id: "admin.connectionForm.newTitle",
      defaultMessage: "New model connection",
    },
    description: {
      id: "admin.connectionForm.description",
      defaultMessage: "A connection is how a community reaches its models.",
    },
    create: {
      id: "admin.connectionForm.create",
      defaultMessage: "Create connection",
    },
    typeFixed: {
      id: "admin.connectionForm.typeFixed",
      defaultMessage: "Type: {kind}. The type can’t be changed.",
    },
    aigentisNote: {
      id: "admin.connectionForm.aigentisNote",
      defaultMessage:
        "Models come from the aiGentis catalog and are billed by aiGentis.",
    },
    roleArnHint: {
      id: "admin.connectionForm.roleArnHint",
      defaultMessage:
        "The IAM role in your AWS account that Colmenis may assume.",
    },
    afterCreate: {
      id: "admin.connectionForm.afterCreate",
      defaultMessage:
        "After you create the connection, Colmenis shows the external ID and trusted principal to put in the role’s trust policy.",
    },
    endpointAddress: {
      id: "admin.connectionForm.endpointAddress",
      defaultMessage: "Endpoint address",
    },
    endpointHint: {
      id: "admin.connectionForm.endpointHint",
      defaultMessage: "An https:// address.",
    },
    replaceKey: {
      id: "admin.connectionForm.replaceKey",
      defaultMessage: "Replace API key",
    },
    keyStored: {
      id: "admin.connectionForm.keyStored",
      defaultMessage:
        "A key is stored and can’t be shown. Enter a new one to replace it, or leave this empty to keep it.",
    },
    keyNone: {
      id: "admin.connectionForm.keyNone",
      defaultMessage: "No key is stored. Enter one to store it.",
    },
    keyNew: {
      id: "admin.connectionForm.keyNew",
      defaultMessage:
        "Stored for this connection only. It can’t be shown again.",
    },
    modelName: {
      id: "admin.connectionForm.modelName",
      defaultMessage: "Model {n} name",
    },
    modelDisplayName: {
      id: "admin.connectionForm.modelDisplayName",
      defaultMessage: "Model {n} display name",
    },
    modelUpstream: {
      id: "admin.connectionForm.modelUpstream",
      defaultMessage: "Model {n} upstream model",
    },
    modelEfforts: {
      id: "admin.connectionForm.modelEfforts",
      defaultMessage: "Model {n} reasoning efforts",
    },
    commaSeparated: {
      id: "admin.connectionForm.commaSeparated",
      defaultMessage: "Separated by commas.",
    },
    fastInference: {
      id: "admin.connectionForm.fastInference",
      defaultMessage: "Fast inference",
    },
    removeModel: {
      id: "admin.connectionForm.removeModel",
      defaultMessage: "Remove model {n}",
    },
    addModel: {
      id: "admin.connectionForm.addModel",
      defaultMessage: "Add a model",
    },
    keyCleared: {
      id: "admin.connectionForm.keyCleared",
      defaultMessage:
        "The API key was cleared when you submitted. Enter it again to retry.",
    },
  }),
);

type Kind = Exclude<ConnectionKind, "unknown">;
const REGIONS = ["us-east-1", "us-east-2", "us-west-2"];
const ROLE_ARN = /^arn:aws:iam::\d{12}:role\/.+$/;
const MODEL_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_MODELS = 20;

type ModelDraft = {
  /** Identifies the row while it is edited; never sent. */
  rowId: number;
  name: string;
  upstreamModel: string;
  displayName: string;
  efforts: string;
  fast: boolean;
};
type Draft = {
  kind: Kind;
  name: string;
  roleArn: string;
  region: string;
  baseUrl: string;
  /** Write-only: never filled from the server, cleared on submit. */
  secret: string;
  models: ModelDraft[];
};

let rows = 0;
const blankModel = (): ModelDraft => ({
  rowId: ++rows,
  name: "",
  upstreamModel: "",
  displayName: "",
  efforts: "low, medium, high",
  fast: false,
});
const efforts = (text: string) =>
  text
    .split(",")
    .map((effort) => effort.trim())
    .filter(Boolean);

function initialDraft(connection: Connection | undefined, kind: Kind): Draft {
  if (!connection)
    return {
      kind,
      name: "",
      roleArn: "",
      region: "us-east-2",
      baseUrl: "",
      secret: "",
      models: [blankModel()],
    };
  return {
    kind: connection.kind === "unknown" ? kind : connection.kind,
    name: connection.name,
    roleArn: connection.settings.roleArn ?? "",
    region: connection.settings.region ?? "us-east-2",
    baseUrl: connection.settings.baseUrl ?? "",
    secret: "",
    models: connection.models.map((model) => ({
      rowId: ++rows,
      name: model.name,
      upstreamModel: model.upstreamModel,
      displayName: model.displayName,
      efforts: model.reasoningEfforts.join(", "),
      fast: model.fast,
    })),
  };
}

function validBaseUrl(text: string): boolean {
  try {
    const url = new URL(text);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

const settingsOf = (draft: Draft): ConnectionSettingsInput =>
  draft.kind === "customer_bedrock"
    ? { roleArn: draft.roleArn.trim(), region: draft.region }
    : draft.kind === "customer_openai_compatible"
      ? { baseUrl: draft.baseUrl.trim() }
      : {};
const modelsOf = (draft: Draft): ModelInput[] =>
  draft.models.map((model) => ({
    name: model.name.trim(),
    upstreamModel: model.upstreamModel.trim(),
    displayName: model.displayName.trim(),
    reasoningEfforts: efforts(model.efforts),
    fast: model.fast,
  }));

/** Create or edit a model connection. The secret field is write-only. */
export function ConnectionForm({
  client,
  orgId,
  connection,
  offerAigentis,
  notice,
  onClose,
  onSaved,
  onLatest,
}: {
  client: AdminClient;
  orgId: string;
  connection?: Connection | undefined;
  /** False when the organization already has its aiGentis connection. */
  offerAigentis: boolean;
  notice?: string | undefined;
  onClose(): void;
  onSaved(connection: Connection): void;
  onLatest(connection: Connection): void;
}) {
  const intl = activeIntl();
  const editing = connection !== undefined;
  const [draft, setDraft] = useState(() =>
    initialDraft(connection, "customer_bedrock"),
  );
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const [reloading, setReloading] = useState(false);
  const formId = useId();
  const patch = (changes: Partial<Draft>) =>
    setDraft((d) => ({ ...d, ...changes }));
  const kind = draft.kind;
  const customer = kind !== "aigentis_bedrock";
  const needsSecret =
    kind === "customer_anthropic" || kind === "customer_openai_compatible";
  const name = draft.name.trim();
  const names = draft.models.map((model) => model.name.trim());

  const problem =
    !name || name.length > 64
      ? intl.formatMessage(connectionFormText.problemName)
      : kind === "customer_bedrock" && !ROLE_ARN.test(draft.roleArn.trim())
        ? intl.formatMessage(connectionFormText.problemRoleArn, {
            example: "arn:aws:iam::123456789012:role/name",
          })
        : kind === "customer_openai_compatible" &&
            !validBaseUrl(draft.baseUrl.trim())
          ? intl.formatMessage(connectionFormText.problemUrl)
          : needsSecret && !editing && !draft.secret
            ? intl.formatMessage(connectionFormText.problemSecret)
            : customer &&
                (draft.models.length < 1 || draft.models.length > MAX_MODELS)
              ? intl.formatMessage(connectionFormText.problemModelCount, {
                  max: MAX_MODELS,
                })
              : customer && names.some((n) => !MODEL_NAME.test(n))
                ? intl.formatMessage(connectionFormText.problemModelNames)
                : customer && new Set(names).size !== names.length
                  ? intl.formatMessage(connectionFormText.problemModelUnique)
                  : customer &&
                      draft.models.some(
                        (m) =>
                          !m.upstreamModel.trim() ||
                          !m.displayName.trim() ||
                          efforts(m.efforts).length === 0,
                      )
                    ? intl.formatMessage(connectionFormText.problemModelFields)
                    : undefined;

  const submit = async () => {
    if (problem) return;
    // Take the secret out of the form before anything is sent: whatever
    // happens next, the field is empty.
    const secret = draft.secret;
    patch({ secret: "" });
    await run(async (signal) => {
      if (connection) {
        const changed: Record<string, unknown> = {};
        const before = initialDraft(connection, draft.kind);
        if (name !== connection.name) changed.name = name;
        if (
          JSON.stringify(settingsOf(draft)) !==
          JSON.stringify(settingsOf(before))
        )
          changed.settings = settingsOf(draft);
        if (secret) changed.secret = secret;
        if (
          customer &&
          JSON.stringify(modelsOf(draft)) !== JSON.stringify(modelsOf(before))
        )
          changed.models = modelsOf(draft);
        if (Object.keys(changed).length === 0) {
          onClose();
          return;
        }
        const updated = await client.updateConnection(
          orgId,
          connection.connectionId,
          changed,
          connection.revision,
          signal,
        );
        onSaved(updated);
        return;
      }
      const input = {
        name,
        kind,
        settings: settingsOf(draft),
        ...(needsSecret ? { secret } : {}),
        ...(customer ? { models: modelsOf(draft) } : {}),
      };
      const key = await idempotency.keyFor(input);
      const created = await client.createConnection(orgId, key, input, signal);
      idempotency.forget();
      onSaved(created);
    });
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    if (!connection) return;
    setReloading(true);
    try {
      onLatest(
        await client.getConnection(
          orgId,
          connection.connectionId,
          new AbortController().signal,
        ),
      );
    } catch {
      setReloading(false);
    }
  };
  const setModel = (index: number, changes: Partial<ModelDraft>) =>
    patch({
      models: draft.models.map((model, i) =>
        i === index ? { ...model, ...changes } : model,
      ),
    });
  const kinds: Kind[] = [
    "customer_bedrock",
    "customer_anthropic",
    "customer_openai_compatible",
    ...(offerAigentis ? (["aigentis_bedrock"] as const) : []),
  ];

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={
        editing
          ? intl.formatMessage(connectionFormText.editTitle, {
              name: connection.name,
            })
          : intl.formatMessage(connectionFormText.newTitle)
      }
      description={intl.formatMessage(connectionFormText.description)}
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
              : intl.formatMessage(connectionFormText.create)}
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
        {editing ? (
          <p className="m-0 text-body-sm text-subtle">
            {intl.formatMessage(connectionFormText.typeFixed, {
              kind: kindLabel(kind),
            })}
          </p>
        ) : (
          <Select
            variant="field"
            label={intl.formatMessage(commonText.type)}
            value={kind}
            onValueChange={(value) =>
              patch({
                kind: kinds.find((k) => k === value) ?? kind,
                secret: "",
              })
            }
            groups={[
              {
                label: "",
                options: kinds.map((k) => ({ value: k, label: kindLabel(k) })),
              },
            ]}
          />
        )}
        <Field label={intl.formatMessage(commonText.name)}>
          <Input
            autoComplete="off"
            maxLength={64}
            value={draft.name}
            onValueChange={(value) => patch({ name: value })}
          />
        </Field>
        {kind === "aigentis_bedrock" && (
          <p className="m-0 text-body-sm text-subtle">
            {intl.formatMessage(connectionFormText.aigentisNote)}
          </p>
        )}
        {kind === "customer_bedrock" && (
          <>
            <Field
              label={intl.formatMessage(commonText.roleArn)}
              description={intl.formatMessage(connectionFormText.roleArnHint)}
            >
              <Input
                autoComplete="off"
                spellCheck={false}
                value={draft.roleArn}
                onValueChange={(value) => patch({ roleArn: value })}
              />
            </Field>
            <Select
              variant="field"
              label={intl.formatMessage(commonText.awsRegion)}
              value={draft.region}
              onValueChange={(value) => patch({ region: value })}
              groups={[
                {
                  label: "",
                  options: REGIONS.map((region) => ({
                    value: region,
                    label: region,
                  })),
                },
              ]}
            />
            {!editing && (
              <p className="m-0 text-caption text-subtle">
                {intl.formatMessage(connectionFormText.afterCreate)}
              </p>
            )}
          </>
        )}
        {kind === "customer_openai_compatible" && (
          <Field
            label={intl.formatMessage(connectionFormText.endpointAddress)}
            description={intl.formatMessage(connectionFormText.endpointHint)}
          >
            <Input
              autoComplete="off"
              spellCheck={false}
              value={draft.baseUrl}
              onValueChange={(value) => patch({ baseUrl: value })}
            />
          </Field>
        )}
        {needsSecret && (
          <Field
            label={
              editing
                ? intl.formatMessage(connectionFormText.replaceKey)
                : intl.formatMessage(commonText.apiKey)
            }
            description={
              editing
                ? connection.hasSecret
                  ? intl.formatMessage(connectionFormText.keyStored)
                  : intl.formatMessage(connectionFormText.keyNone)
                : intl.formatMessage(connectionFormText.keyNew)
            }
            optional={editing}
          >
            <Input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={draft.secret}
              onValueChange={(value) => patch({ secret: value })}
            />
          </Field>
        )}
        {customer && (
          <fieldset className="m-0 grid gap-3 border-0 p-0">
            <legend className="text-label-sm">
              {intl.formatMessage(commonText.models)}
            </legend>
            {draft.models.map((model, index) => (
              <div
                key={model.rowId}
                className="grid gap-3 rounded-lg border border-default p-3"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label={intl.formatMessage(connectionFormText.modelName, {
                      n: index + 1,
                    })}
                  >
                    <Input
                      autoComplete="off"
                      spellCheck={false}
                      value={model.name}
                      onValueChange={(value) =>
                        setModel(index, { name: value })
                      }
                    />
                  </Field>
                  <Field
                    label={intl.formatMessage(
                      connectionFormText.modelDisplayName,
                      { n: index + 1 },
                    )}
                  >
                    <Input
                      autoComplete="off"
                      value={model.displayName}
                      onValueChange={(value) =>
                        setModel(index, { displayName: value })
                      }
                    />
                  </Field>
                  <Field
                    label={intl.formatMessage(
                      connectionFormText.modelUpstream,
                      { n: index + 1 },
                    )}
                  >
                    <Input
                      autoComplete="off"
                      spellCheck={false}
                      value={model.upstreamModel}
                      onValueChange={(value) =>
                        setModel(index, { upstreamModel: value })
                      }
                    />
                  </Field>
                  <Field
                    label={intl.formatMessage(connectionFormText.modelEfforts, {
                      n: index + 1,
                    })}
                    description={intl.formatMessage(
                      connectionFormText.commaSeparated,
                    )}
                  >
                    <Input
                      autoComplete="off"
                      spellCheck={false}
                      value={model.efforts}
                      onValueChange={(value) =>
                        setModel(index, { efforts: value })
                      }
                    />
                  </Field>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Checkbox
                    label={intl.formatMessage(connectionFormText.fastInference)}
                    checked={model.fast}
                    onCheckedChange={(on) => setModel(index, { fast: on })}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={intl.formatMessage(
                      connectionFormText.removeModel,
                      {
                        n: index + 1,
                      },
                    )}
                    disabled={draft.models.length <= 1}
                    onClick={() =>
                      patch({
                        models: draft.models.filter((_, i) => i !== index),
                      })
                    }
                  >
                    <TrashIcon size={16} aria-hidden="true" />{" "}
                    {intl.formatMessage(commonText.remove)}
                  </Button>
                </div>
              </div>
            ))}
            <div>
              <Button
                disabled={draft.models.length >= MAX_MODELS}
                onClick={() =>
                  patch({ models: [...draft.models, blankModel()] })
                }
              >
                <PlusIcon size={16} aria-hidden="true" />{" "}
                {intl.formatMessage(connectionFormText.addModel)}
              </Button>
            </div>
          </fieldset>
        )}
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
            {needsSecret && !editing && !draft.secret && (
              <p className="m-0 text-caption text-subtle">
                {intl.formatMessage(connectionFormText.keyCleared)}
              </p>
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
