import { useId, useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import { AdminApiError, type AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { commonText } from "./common-text";
import { ErrorLine } from "./parts";
import type { Agent } from "./schema";
import { useIdempotencyKey, useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const duplicateText = plain(
  defineMessages({
    nameTaken: {
      id: "admin.duplicateAgent.nameTaken",
      defaultMessage:
        "Its owner already has an agent with that name in the other community. Choose another name.",
    },
    quota: {
      id: "admin.duplicateAgent.quota",
      defaultMessage:
        "The other community or the organization has reached its limit on agents. Delete or suspend another agent, or ask a Colmenis operator to raise the limit.",
    },
    invalidState: {
      id: "admin.duplicateAgent.invalidState",
      defaultMessage:
        "That isn’t possible right now: the agent is already in that community, or its owner has another agent waiting to be verified.",
    },
    problemTarget: {
      id: "admin.duplicateAgent.problemTarget",
      defaultMessage: "Choose the community to copy it to.",
    },
    problemName: {
      id: "admin.duplicateAgent.problemName",
      defaultMessage: "Use at most 64 characters for the name.",
    },
    title: {
      id: "admin.duplicateAgent.title",
      defaultMessage: "Copy {name} to another community",
    },
    description: {
      id: "admin.duplicateAgent.description",
      defaultMessage:
        "This makes a new agent there, with a new key and the same owner, who verifies it from their computer. It copies the instructions, harness and model where the other community allows them. People, channels, memory and files aren’t copied, and the original stays as it is.",
    },
    copyAgent: {
      id: "admin.duplicateAgent.copyAgent",
      defaultMessage: "Copy agent",
    },
    copyTo: { id: "admin.duplicateAgent.copyTo", defaultMessage: "Copy to" },
    nameHint: {
      id: "admin.duplicateAgent.nameHint",
      defaultMessage: "Leave blank to keep the agent’s name.",
    },
  }),
);

/** What a refusal of `agents/duplicate` means here, in plain words. */
function refusal(error: unknown): string | undefined {
  if (!(error instanceof AdminApiError)) return undefined;
  const intl = activeIntl();
  switch (error.code) {
    case "name_taken":
      return intl.formatMessage(duplicateText.nameTaken);
    case "quota_exceeded":
      return intl.formatMessage(duplicateText.quota);
    case "invalid_state":
      return intl.formatMessage(duplicateText.invalidState);
    default:
      return undefined;
  }
}

/**
 * Copies an agent into another community. An agent never changes community,
 * so this makes a new agent there, with a new key and the same owner, who then
 * verifies it from their computer. It copies the instructions, harness and
 * model where the other community allows them, and never the people, channels,
 * memory or files. The original stays as it is.
 */
export function DuplicateAgent({
  client,
  orgId,
  agent,
  communities,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  agent: Agent;
  communities: readonly AdminCommunity[];
  onClose(): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const targets = communities.filter((c) => c.id !== agent.communityId);
  const [target, setTarget] = useState(targets[0]?.id ?? "");
  const [name, setName] = useState("");
  const { pending, error, run } = useSubmit();
  const idempotency = useIdempotencyKey();
  const formId = useId();
  const trimmed = name.trim();
  const problem = !target
    ? intl.formatMessage(duplicateText.problemTarget)
    : trimmed.length > 64
      ? intl.formatMessage(duplicateText.problemName)
      : undefined;

  const submit = async () => {
    if (problem) return;
    const input = {
      targetCommunityId: target,
      ...(trimmed ? { agentName: trimmed } : {}),
    };
    const done = await run(async (signal) => {
      // The same request retried keeps its key; an edited one gets a new key.
      const key = await idempotency.keyFor({ agent: agent.agentId, ...input });
      await client.duplicateAgent(
        orgId,
        agent.agentId,
        { ...input, idempotencyKey: key },
        signal,
      );
      idempotency.forget();
    });
    if (done) onDone();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      preventClose={pending}
      title={intl.formatMessage(duplicateText.title, { name: agent.name })}
      description={intl.formatMessage(duplicateText.description)}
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
            {intl.formatMessage(duplicateText.copyAgent)}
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
        <Select
          variant="field"
          label={intl.formatMessage(duplicateText.copyTo)}
          value={target}
          onValueChange={setTarget}
          groups={[
            {
              label: "",
              options: targets.map((c) => ({ value: c.id, label: c.name })),
            },
          ]}
        />
        <Field
          label={intl.formatMessage(commonText.name)}
          optional
          description={intl.formatMessage(duplicateText.nameHint)}
        >
          <Input
            autoComplete="off"
            value={name}
            maxLength={64}
            onValueChange={setName}
          />
        </Field>
        {error !== undefined && (
          <ErrorLine error={error} message={refusal(error)} />
        )}
        {problem && error === undefined && (
          <p className="m-0 text-caption text-subtle">{problem}</p>
        )}
      </form>
    </Dialog>
  );
}
