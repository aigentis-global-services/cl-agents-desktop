import { useId, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { knowledgeText } from "./knowledge-text";
import { knowledgeErrorMessage, ownKnowledgeText } from "./own-knowledge-text";
import { commonText } from "./common-text";
import { ErrorLine } from "./parts";
import type { Knowledge } from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const ownFormText = plain(
  defineMessages({
    ownFormProblemName: {
      id: "admin.knowledge.ownFormProblemName",
      defaultMessage:
        "Enter a name of up to 40 characters: lowercase letters, digits and hyphens, starting with a letter or digit.",
    },
    ownFormProblemDescription: {
      id: "admin.knowledge.ownFormProblemDescription",
      defaultMessage:
        "Describe what the base holds in 1 to 300 characters. Agents read this to decide when to search it.",
    },
    ownFormNameHint: {
      id: "admin.knowledge.ownFormNameHint",
      defaultMessage: "What agents type to search it, such as hr-policies.",
    },
  }),
);

const NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
const hasControl = (text: string) =>
  [...text].some((ch) => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);

/** Creates an own base (provider Colmenis) in one community. Organization
 * administrators pick any community; a community administrator is offered
 * only theirs. */
export function OwnKnowledgeForm({
  client,
  orgId,
  communities,
  defaultCommunityId,
  onClose,
  onCreated,
}: {
  client: AdminClient;
  orgId: string;
  communities: readonly AdminCommunity[];
  defaultCommunityId?: string | undefined;
  onClose(): void;
  onCreated(knowledge: Knowledge): void;
}) {
  const intl = activeIntl();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [communityId, setCommunityId] = useState(
    (communities.some((c) => c.id === defaultCommunityId)
      ? defaultCommunityId
      : communities[0]?.id) ?? "",
  );
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const formId = useId();
  const trimmedName = name.trim();
  const trimmedDescription = description.trim();
  const problem = !communityId
    ? intl.formatMessage(knowledgeText.formChooseCommunity)
    : !NAME.test(trimmedName)
      ? intl.formatMessage(ownFormText.ownFormProblemName)
      : !trimmedDescription ||
          trimmedDescription.length > 300 ||
          hasControl(trimmedDescription)
        ? intl.formatMessage(ownFormText.ownFormProblemDescription)
        : undefined;

  const submit = async () => {
    if (problem) return;
    const result: { created?: Knowledge } = {};
    const saved = await run(async (signal) => {
      const input = {
        communityId,
        name: trimmedName,
        description: trimmedDescription,
        provider: "colmenis" as const,
      };
      // The same request retried keeps its key; an edited one gets a new key.
      const key = await idempotency.keyFor(input);
      result.created = await client.createKnowledge(orgId, key, input, signal);
      idempotency.forget();
    });
    if (saved && result.created) onCreated(result.created);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={intl.formatMessage(ownKnowledgeText.createTitle)}
      description={intl.formatMessage(ownKnowledgeText.createDescription)}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(ownKnowledgeText.cancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!!problem || pending}
          >
            {intl.formatMessage(ownKnowledgeText.createSubmit)}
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
        {communities.length === 0 ? (
          <p className="m-0 text-caption text-subtle">
            {intl.formatMessage(knowledgeText.formNoCommunities)}
          </p>
        ) : (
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
        )}
        <Field
          label={intl.formatMessage(commonText.name)}
          description={intl.formatMessage(ownFormText.ownFormNameHint)}
        >
          <Input
            autoComplete="off"
            value={name}
            maxLength={40}
            onValueChange={setName}
          />
        </Field>
        <Field label={intl.formatMessage(commonText.description)}>
          <Input
            autoComplete="off"
            value={description}
            maxLength={300}
            onValueChange={setDescription}
          />
        </Field>
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(knowledgeText.formCommunityNote)}
        </p>
        {error !== undefined && (
          <ErrorLine error={error} message={knowledgeErrorMessage(error)} />
        )}
        {problem && error === undefined && (
          <p className="m-0 text-caption text-subtle">{problem}</p>
        )}
      </form>
    </Dialog>
  );
}
