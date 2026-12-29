import { useId, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import {
  AdminApiError,
  type AdminClient,
  type KnowledgeUpdate,
} from "./client";
import { knowledgeErrorMessage, ownKnowledgeText } from "./own-knowledge-text";
import { ErrorLine } from "./parts";
import type { Knowledge } from "./schema";
import { useSubmit } from "./use-submit";

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const hasControl = (text: string) =>
  [...text].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);

/**
 * Edits the name and description of an own base. Only the fields that changed
 * are sent, with the revision the list gave; the base never changes community
 * here. A stale revision is a conflict the person resolves by loading the
 * latest version.
 */
export function OwnKnowledgeEditForm({
  client,
  orgId,
  knowledge,
  onClose,
  onSaved,
  onLatest,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  onClose(): void;
  onSaved(saved: Knowledge): void;
  /** The base's current version, after a conflict. */
  onLatest(latest: Knowledge | undefined): void;
}) {
  const intl = activeIntl();
  const [name, setName] = useState(knowledge.name);
  const [description, setDescription] = useState(knowledge.description);
  const { pending, error, run, clearError } = useSubmit();
  const [reloading, setReloading] = useState(false);
  const formId = useId();
  const trimmedName = name.trim();
  const trimmedDescription = description.trim();
  const nameProblem = !NAME.test(trimmedName) || trimmedName === "channel";
  const descriptionProblem =
    !trimmedDescription ||
    trimmedDescription.length > 300 ||
    hasControl(trimmedDescription);
  const patch: { -readonly [K in keyof KnowledgeUpdate]: KnowledgeUpdate[K] } =
    {};
  if (trimmedName !== knowledge.name) patch.name = trimmedName;
  if (trimmedDescription !== knowledge.description)
    patch.description = trimmedDescription;
  const unchanged = Object.keys(patch).length === 0;
  const problem = nameProblem
    ? intl.formatMessage(ownKnowledgeText.editNameInvalid)
    : descriptionProblem
      ? intl.formatMessage(ownKnowledgeText.editDescriptionInvalid)
      : undefined;

  const submit = async () => {
    if (problem || unchanged) return;
    let saved: Knowledge | undefined;
    const ok = await run(async (signal) => {
      saved = await client.updateKnowledge(
        orgId,
        knowledge.knowledgeId,
        patch,
        knowledge.revision,
        signal,
      );
    });
    if (ok && saved) onSaved(saved);
  };

  const conflict =
    error instanceof AdminApiError && error.code === "revision_conflict";
  const loadLatest = async () => {
    setReloading(true);
    try {
      const { knowledge: rows } = await client.listKnowledge(
        orgId,
        new AbortController().signal,
        { communityId: knowledge.communityId },
      );
      onLatest(rows.find((row) => row.knowledgeId === knowledge.knowledgeId));
      clearError();
    } catch {
      // The conflict stays on screen; the button tries again.
    }
    setReloading(false);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={intl.formatMessage(ownKnowledgeText.editTitle, {
        name: knowledge.name,
      })}
      description={intl.formatMessage(ownKnowledgeText.editDescription)}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(ownKnowledgeText.editCancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!!problem || unchanged || pending}
          >
            {intl.formatMessage(ownKnowledgeText.editSave)}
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
        <Field
          label={intl.formatMessage(ownKnowledgeText.editName)}
          description={intl.formatMessage(ownKnowledgeText.editNameHint)}
        >
          <Input
            autoComplete="off"
            value={name}
            maxLength={40}
            onValueChange={setName}
          />
        </Field>
        <Field
          label={intl.formatMessage(ownKnowledgeText.editDescriptionLabel)}
        >
          <Input
            autoComplete="off"
            value={description}
            maxLength={300}
            onValueChange={setDescription}
          />
        </Field>
        {error !== undefined && (
          <div className="grid gap-2">
            <ErrorLine error={error} message={knowledgeErrorMessage(error)} />
            {conflict && (
              <div>
                <Button loading={reloading} onClick={() => void loadLatest()}>
                  {intl.formatMessage(ownKnowledgeText.editLoadLatest)}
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
