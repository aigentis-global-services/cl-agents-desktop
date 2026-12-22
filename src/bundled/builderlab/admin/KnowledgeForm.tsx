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
  type KnowledgeUpdate,
} from "./client";
import { ErrorLine } from "./parts";
import type { Knowledge, Workspace } from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const hasControl = (text: string) =>
  [...text].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);
const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** Register a granted base (`knowledge` absent) or edit a registered one.
 * `knowledge` is the version being edited; a stale one is a conflict the
 * person resolves by loading the latest. */
export function KnowledgeForm({
  client,
  orgId,
  knowledge,
  available,
  workspaces,
  notice,
  onClose,
  onSaved,
  onLatest,
  onGone,
}: {
  client: AdminClient;
  orgId: string;
  knowledge?: Knowledge | undefined;
  /** AWS ids of the bases a new registration may use. */
  available: readonly string[];
  workspaces: readonly Workspace[];
  /** Said above the form, such as that the latest version replaced the draft. */
  notice?: string | undefined;
  onClose(): void;
  onSaved(): void;
  onLatest(knowledge: Knowledge): void;
  /** The base was removed meanwhile. */
  onGone(): void;
}) {
  const editing = knowledge !== undefined;
  const [baseId, setBaseId] = useState(available[0] ?? "");
  const [name, setName] = useState(knowledge?.name ?? "");
  const [description, setDescription] = useState(knowledge?.description ?? "");
  const [chosen, setChosen] = useState<string[]>([
    ...(knowledge?.workspaceIds ?? []),
  ]);
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const [reloading, setReloading] = useState(false);
  const formId = useId();
  const trimmedName = name.trim();
  const trimmedDescription = description.trim();
  // A workspace that is chosen stays visible even if it is going or gone.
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
  const problem =
    !editing && !baseId
      ? "Choose a base."
      : !NAME.test(trimmedName)
        ? "Enter a name of up to 40 characters: lowercase letters, digits and hyphens, starting with a letter or digit."
        : !trimmedDescription ||
            trimmedDescription.length > 300 ||
            hasControl(trimmedDescription)
          ? "Describe what the base holds in 1 to 300 characters. Agents read this to decide when to search it."
          : undefined;

  const toggle = (id: string, on: boolean) =>
    setChosen((now) => (on ? [...now, id] : now.filter((w) => w !== id)));

  const submit = async () => {
    if (problem) return;
    const saved = await run(async (signal) => {
      if (knowledge) {
        const patch: {
          -readonly [K in keyof KnowledgeUpdate]: KnowledgeUpdate[K];
        } = {};
        if (trimmedName !== knowledge.name) patch.name = trimmedName;
        if (trimmedDescription !== knowledge.description)
          patch.description = trimmedDescription;
        if (!sameSet(chosen, knowledge.workspaceIds))
          patch.workspaceIds = chosen;
        if (Object.keys(patch).length === 0) return;
        await client.updateKnowledge(
          orgId,
          knowledge.knowledgeId,
          patch,
          knowledge.revision,
          signal,
        );
        return;
      }
      const input = {
        name: trimmedName,
        description: trimmedDescription,
        knowledgeBaseId: baseId,
        workspaceIds: [...chosen].sort(),
      };
      // The same request retried keeps its key; an edited one gets a new key.
      const key = await idempotency.keyFor(input);
      await client.createKnowledge(orgId, key, input, signal);
      idempotency.forget();
    });
    if (saved) onSaved();
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    if (!knowledge) return;
    setReloading(true);
    try {
      const latest = (
        await client.listKnowledge(orgId, new AbortController().signal)
      ).knowledge.find((k) => k.knowledgeId === knowledge.knowledgeId);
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
      title={editing ? `Edit ${knowledge.name}` : "Register a knowledge base"}
      description="Documents that agents of the chosen communities can search. They are loaded in AWS, not here."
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
            {editing ? "Save changes" : "Register"}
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
          <p className="m-0 text-caption text-subtle">
            Base {knowledge.knowledgeBaseId}
          </p>
        ) : (
          <Select
            variant="field"
            label="Base"
            value={baseId}
            onValueChange={setBaseId}
            groups={[
              {
                label: "",
                options: available.map((id) => ({ value: id, label: id })),
              },
            ]}
          />
        )}
        <Field
          label="Name"
          description="What agents type to search it, such as hr-policies."
        >
          <Input
            autoComplete="off"
            value={name}
            maxLength={40}
            onValueChange={setName}
          />
        </Field>
        <Field label="Description">
          <Input
            autoComplete="off"
            value={description}
            maxLength={300}
            onValueChange={setDescription}
          />
        </Field>
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="text-label-sm">
            Communities that may search it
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
            Everybody who can use an agent of a chosen community can read what
            the base contains, by asking the agent.
          </p>
          <p className="m-0">
            Saving restarts the agents of the communities concerned, and that
            interrupts what they are doing.
          </p>
        </div>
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
