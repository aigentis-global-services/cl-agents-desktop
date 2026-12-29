import { useId, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import {
  AdminApiError,
  type AdminClient,
  type KnowledgeUpdate,
} from "./client";
import type { AdminCommunity } from "./communities";
import { knowledgeText } from "./knowledge-text";
import { ErrorLine } from "./parts";
import type { Knowledge } from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const hasControl = (text: string) =>
  [...text].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);

/** Register a granted base in one community (`knowledge` absent) or edit a
 * registered one. A base never changes community, except a paused one, which
 * takes the community that unpauses it. `knowledge` is the version being
 * edited; a stale one is a conflict the person resolves by loading the
 * latest. */
export function KnowledgeForm({
  client,
  orgId,
  knowledge,
  available,
  communities,
  defaultCommunityId,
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
  /** The communities a base may be put in. */
  communities: readonly AdminCommunity[];
  /** The community chosen in the panel, offered first. */
  defaultCommunityId?: string | undefined;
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
  const paused = knowledge?.paused === true;
  const picksCommunity = !editing || paused;
  const [communityId, setCommunityId] = useState(
    (communities.some((c) => c.id === defaultCommunityId)
      ? defaultCommunityId
      : communities[0]?.id) ?? "",
  );
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const [reloading, setReloading] = useState(false);
  const formId = useId();
  const trimmedName = name.trim();
  const trimmedDescription = description.trim();
  const problem =
    !editing && !baseId
      ? "Choose a base."
      : picksCommunity && !communityId
        ? intl.formatMessage(knowledgeText.formChooseCommunity)
        : !NAME.test(trimmedName)
          ? "Enter a name of up to 40 characters: lowercase letters, digits and hyphens, starting with a letter or digit."
          : !trimmedDescription ||
              trimmedDescription.length > 300 ||
              hasControl(trimmedDescription)
            ? "Describe what the base holds in 1 to 300 characters. Agents read this to decide when to search it."
            : undefined;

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
        if (paused) patch.communityId = communityId;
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
        communityId,
        name: trimmedName,
        description: trimmedDescription,
        knowledgeBaseId: baseId,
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
        await client.listKnowledge(orgId, new AbortController().signal, {
          communityId: knowledge.communityId,
        })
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
      description={intl.formatMessage(knowledgeText.formDescription)}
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
          knowledge.knowledgeBaseId && (
            <p className="m-0 text-caption text-subtle">
              Base {knowledge.knowledgeBaseId}
            </p>
          )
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
        {picksCommunity ? (
          communities.length === 0 ? (
            <p className="m-0 text-caption text-subtle">
              {intl.formatMessage(knowledgeText.formNoCommunities)}
            </p>
          ) : (
            <div className="grid gap-1">
              <Select
                variant="field"
                label={intl.formatMessage(knowledgeText.formCommunity)}
                value={communityId}
                onValueChange={setCommunityId}
                groups={[
                  {
                    label: "",
                    options: communities.map((c) => ({
                      value: c.id,
                      label: c.name,
                    })),
                  },
                ]}
              />
              {paused && (
                <p className="m-0 text-caption text-subtle">
                  {intl.formatMessage(knowledgeText.formPaused)}
                </p>
              )}
            </div>
          )
        ) : (
          <p className="m-0 text-caption text-subtle">
            {intl.formatMessage(knowledgeText.formCommunityFixed, {
              name:
                communities.find((c) => c.id === knowledge.communityId)?.name ??
                "A removed community",
            })}
          </p>
        )}
        <div className="grid gap-1 text-caption text-subtle">
          <p className="m-0">
            {intl.formatMessage(knowledgeText.formCommunityNote)}
          </p>
          {picksCommunity && (
            <p className="m-0">
              {intl.formatMessage(knowledgeText.formRestarts)}
            </p>
          )}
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
