import { useEffect, useState } from "react";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { SharedAgentWarning } from "../../features/channel-links/badges";
import { activeIntl } from "../../i18n/intl";
import {
  draftChanges,
  draftFormOf,
  recommendationUnavailableText,
  validateDraftForm,
  type AgentDraft,
  type DraftChannel,
  type DraftForm,
  type RemoteAgentModel,
  type RemoteAgentModelCatalog,
} from "../../features/agents/agent-drafts";
import type { Agents } from "../../features/agents/service";
import { Button } from "../../shared/design-system/ui/Button";
import { Checkbox } from "../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import { Select } from "../../shared/design-system/ui/Select";
import { Textarea } from "../../shared/design-system/ui/Textarea";

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
const messages = plain(
  defineMessages({
    effortXhigh: {
      id: "agentCreation.draft.effort.xhigh",
      defaultMessage: "Extra high",
    },
    effortLow: { id: "agentCreation.draft.effort.low", defaultMessage: "Low" },
    effortMedium: {
      id: "agentCreation.draft.effort.medium",
      defaultMessage: "Medium",
    },
    effortHigh: {
      id: "agentCreation.draft.effort.high",
      defaultMessage: "High",
    },
    cost: {
      id: "agentCreation.draft.cost",
      defaultMessage:
        "{tier, select, low {low cost} medium {medium cost} high {high cost} other {{tier} cost}}",
    },
    unavailable: {
      id: "agentCreation.draft.unavailable",
      defaultMessage: "Not available right now",
    },
    loadingModels: {
      id: "agentCreation.draft.loadingModels",
      defaultMessage: "Loading the models this community offers.",
    },
    modelsFailed: {
      id: "agentCreation.draft.modelsFailed",
      defaultMessage:
        "The models could not be loaded, so the proposal cannot be accepted yet.",
    },
    chooseModelFirst: {
      id: "agentCreation.draft.chooseModelFirst",
      defaultMessage: "Choose a model.",
    },
    saved: {
      id: "agentCreation.draft.saved",
      defaultMessage:
        "Saved. The proposal keeps these edits until you accept it.",
    },
    forYou: {
      id: "agentCreation.draft.forYou",
      defaultMessage: "{name} is creating this agent for you.",
    },
    byAgent: {
      id: "agentCreation.draft.byAgent",
      defaultMessage: "{name}, your agent, proposed this agent.",
    },
    description: {
      id: "agentCreation.draft.description",
      defaultMessage: "{who} Nothing is created until you accept.",
    },
    close: { id: "agentCreation.draft.close", defaultMessage: "Close" },
    reject: { id: "agentCreation.draft.reject", defaultMessage: "Reject" },
    save: { id: "agentCreation.draft.save", defaultMessage: "Save" },
    accept: { id: "agentCreation.draft.accept", defaultMessage: "Accept" },
    community: {
      id: "agentCreation.draft.community",
      defaultMessage: "Community",
    },
    unknown: { id: "agentCreation.draft.unknown", defaultMessage: "Unknown" },
    requestedBy: {
      id: "agentCreation.draft.requestedBy",
      defaultMessage: "Requested by",
    },
    forYouSuffix: {
      id: "agentCreation.draft.forYouSuffix",
      defaultMessage: ", for you",
    },
    name: { id: "agentCreation.draft.name", defaultMessage: "Name" },
    purpose: { id: "agentCreation.draft.purpose", defaultMessage: "Purpose" },
    instructions: {
      id: "agentCreation.draft.instructions",
      defaultMessage: "Instructions",
    },
    channels: {
      id: "agentCreation.draft.channels",
      defaultMessage: "Channels the agent joins",
    },
    channelCannotAdd: {
      id: "agentCreation.draft.channelCannotAdd",
      defaultMessage: "{name} (you can't add agents here)",
    },
    noChannels: {
      id: "agentCreation.draft.noChannels",
      defaultMessage:
        "No channels to choose from. Connect to the community to list its channels.",
    },
    recommended: {
      id: "agentCreation.draft.recommended",
      defaultMessage: "Recommended: {explanation}",
    },
    model: { id: "agentCreation.draft.model", defaultMessage: "Model" },
    chooseModel: {
      id: "agentCreation.draft.chooseModel",
      defaultMessage: "Choose a model",
    },
    thinking: {
      id: "agentCreation.draft.thinking",
      defaultMessage: "Thinking",
    },
    channelFailures: {
      id: "agentCreation.draft.channelFailures",
      defaultMessage:
        "The agent was created, but it could not be added to every channel. Add it from the channel's members.",
    },
  }),
);
const effortLabel = (id: string) => {
  const intl = activeIntl();
  if (id === "xhigh") return intl.formatMessage(messages.effortXhigh);
  if (id === "low") return intl.formatMessage(messages.effortLow);
  if (id === "medium") return intl.formatMessage(messages.effortMedium);
  if (id === "high") return intl.formatMessage(messages.effortHigh);
  return `${id.charAt(0).toUpperCase()}${id.slice(1)}`;
};
const host = (community: string | undefined) => {
  try {
    return community ? new URL(community).host : undefined;
  } catch {
    return community;
  }
};

const channelName = (channel: { id: string; name: string }) =>
  channel.name === channel.id ? channel.name : `#${channel.name}`;

function modelDescription(model: RemoteAgentModel) {
  const parts = [
    model.description,
    model.costTier
      ? activeIntl().formatMessage(messages.cost, { tier: model.costTier })
      : undefined,
    model.available === false
      ? activeIntl().formatMessage(messages.unavailable)
      : undefined,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
}

type CatalogState =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; catalog: RemoteAgentModelCatalog };

/** A create proposal as an editable form: the person fixes what the agent
 * proposed, saves it for later, accepts it or rejects it. */
export function AgentDraftForm({
  agents,
  draft,
  settled,
  title,
  onClose,
}: {
  agents: Agents;
  draft: AgentDraft;
  /** The proposal left the list: it was answered, so only Close remains. */
  settled: boolean;
  title: string;
  /** `"sent_to_admins"`: the community's administrators answer it (D97). */
  onClose(outcome?: "sent_to_admins"): void;
}) {
  const intl = activeIntl();
  const [form, setForm] = useState<DraftForm>(() => draftFormOf(draft));
  const [catalog, setCatalog] = useState<CatalogState>({ status: "loading" });
  const [channels] = useState(() => agents.agentDraftChannels(draft.id));
  const [pending, setPending] = useState<"save" | "accept" | "reject">();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [failures, setFailures] = useState<readonly string[]>([]);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let current = true;
    agents.agentDraftCatalog(draft.id).then(
      (loaded) => {
        if (!current) return;
        setCatalog({ status: "ready", catalog: loaded });
        // The form's own model stays; without one the recommendation fills in.
        setForm((now) => {
          if (now.modelId) {
            const model = loaded.models.find((item) => item.id === now.modelId);
            return now.reasoningEffort || !model
              ? now
              : {
                  ...now,
                  reasoningEffort: model.supportedReasoningEfforts[0] ?? "",
                };
          }
          return loaded.recommendation
            ? {
                ...now,
                modelId: loaded.recommendation.modelId,
                reasoningEffort: loaded.recommendation.reasoningEffort,
              }
            : now;
        });
      },
      (reason) => {
        if (current) setCatalog({ status: "error", error: message(reason) });
      },
    );
    return () => {
      current = false;
    };
  }, [agents, draft.id]);

  const loaded = catalog.status === "ready" ? catalog.catalog : undefined;
  const errors = validateDraftForm(form, loaded);
  const changes = draftChanges(form, draft);
  const changed = Object.keys(changes).length > 0;
  const chosen = loaded?.models.find((model) => model.id === form.modelId);
  const blocked = settled || !!pending;
  const acceptReason = !loaded
    ? catalog.status === "loading"
      ? intl.formatMessage(messages.loadingModels)
      : intl.formatMessage(messages.modelsFailed)
    : loaded.recommendationUnavailable &&
        (!chosen || chosen.available === false)
      ? recommendationUnavailableText(loaded.recommendationUnavailable)
      : !form.modelId
        ? intl.formatMessage(messages.chooseModelFirst)
        : undefined;
  const invalid = Object.keys(errors).length > 0;
  const set = (patch: Partial<DraftForm>) => {
    setForm((now) => ({ ...now, ...patch }));
    setNotice("");
  };

  const run = async (
    which: "save" | "accept" | "reject",
    action: () => Promise<void>,
  ) => {
    setPending(which);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (reason) {
      setError(message(reason));
    } finally {
      setPending(undefined);
    }
  };
  const save = () =>
    run("save", async () => {
      await agents.saveAgentDraft(draft.id, changes);
      setNotice(intl.formatMessage(messages.saved));
    });
  const accept = () =>
    run("accept", async () => {
      const result = await agents.approveAgentDraft(
        draft.id,
        changed ? changes : undefined,
      );
      if (result.sentToAdmins) onClose("sent_to_admins");
      else if (result.channelFailures.length) {
        setFailures(result.channelFailures);
        setAccepted(true);
      } else onClose();
    });
  const reject = () =>
    run("reject", async () => {
      await agents.rejectAgentDraft(draft.id);
      onClose();
    });

  const known = new Set(channels.map((channel) => channel.id));
  const listed: readonly DraftChannel[] = [
    ...channels,
    ...form.channelIds
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: id, canAdd: true })),
  ];
  const models = loaded?.models ?? [];
  const efforts = chosen?.supportedReasoningEfforts ?? [];
  const who =
    draft.resolver === "requester"
      ? intl.formatMessage(messages.forYou, { name: draft.requestedByName })
      : intl.formatMessage(messages.byAgent, { name: draft.requestedByName });

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      title={title}
      description={intl.formatMessage(messages.description, { who })}
      size="wide"
      height="content"
      chromeSpacing="padded"
      actions={
        accepted || settled ? (
          <Button variant="primary" onClick={() => onClose()}>
            {intl.formatMessage(messages.close)}
          </Button>
        ) : (
          <>
            <Button
              variant="subtle"
              loading={pending === "reject"}
              disabled={blocked}
              onClick={() => void reject()}
            >
              {intl.formatMessage(messages.reject)}
            </Button>
            <Button
              variant="subtle"
              loading={pending === "save"}
              disabled={blocked || invalid || !changed}
              onClick={() => void save()}
            >
              {intl.formatMessage(messages.save)}
            </Button>
            <Button
              variant="primary"
              loading={pending === "accept"}
              disabled={blocked || invalid || !!acceptReason}
              onClick={() => void accept()}
            >
              {intl.formatMessage(messages.accept)}
            </Button>
          </>
        )
      }
    >
      <div className="grid gap-4">
        <dl className="m-0 grid gap-1 text-body-sm">
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-secondary">
              {intl.formatMessage(messages.community)}
            </dt>
            <dd className="m-0 min-w-0 break-words">
              {host(draft.community) ?? intl.formatMessage(messages.unknown)}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-secondary">
              {intl.formatMessage(messages.requestedBy)}
            </dt>
            <dd className="m-0 min-w-0 break-words">
              {draft.requestedByName}
              {draft.resolver === "requester"
                ? intl.formatMessage(messages.forYouSuffix)
                : ""}
            </dd>
          </div>
        </dl>
        <Field label={intl.formatMessage(messages.name)} error={errors.name}>
          <Input
            value={form.name}
            disabled={settled}
            onChange={(event) => set({ name: event.target.value })}
          />
        </Field>
        <Field
          label={intl.formatMessage(messages.purpose)}
          optional
          error={errors.purpose}
        >
          <Input
            value={form.purpose}
            disabled={settled}
            onChange={(event) => set({ purpose: event.target.value })}
          />
        </Field>
        <Field
          label={intl.formatMessage(messages.instructions)}
          error={errors.instructions}
        >
          <Textarea
            rows={8}
            value={form.instructions}
            disabled={settled}
            onChange={(event) => set({ instructions: event.target.value })}
          />
        </Field>
        <fieldset className="m-0 grid gap-1 border-0 p-0">
          <legend className="mb-1 text-body-sm text-secondary">
            {intl.formatMessage(messages.channels)}
          </legend>
          {listed.length ? (
            <div className="grid max-h-40 gap-1 overflow-auto">
              {listed.map((channel) => (
                <Checkbox
                  key={channel.id}
                  size="sm"
                  disabled={settled}
                  checked={form.channelIds.includes(channel.id)}
                  onCheckedChange={(checked) =>
                    set({
                      channelIds: checked
                        ? [...form.channelIds, channel.id]
                        : form.channelIds.filter((id) => id !== channel.id),
                    })
                  }
                  label={
                    channel.canAdd
                      ? channelName(channel)
                      : intl.formatMessage(messages.channelCannotAdd, {
                          name: channelName(channel),
                        })
                  }
                />
              ))}
            </div>
          ) : (
            <p className="m-0 text-body-sm text-secondary">
              {intl.formatMessage(messages.noChannels)}
            </p>
          )}
          {listed.some(
            (channel) => channel.linked && form.channelIds.includes(channel.id),
          ) && <SharedAgentWarning />}
          {errors.channels && (
            <p role="alert" className="m-0 text-body-sm text-danger">
              {errors.channels}
            </p>
          )}
        </fieldset>
        {catalog.status === "error" && (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {catalog.error}
          </p>
        )}
        {loaded && (
          <div className="grid gap-2">
            {loaded.recommendation?.explanation && (
              <p className="m-0 text-body-sm text-secondary">
                {intl.formatMessage(messages.recommended, {
                  explanation: loaded.recommendation.explanation,
                })}
              </p>
            )}
            {loaded.recommendationUnavailable && (
              <p className="m-0 text-body-sm text-secondary">
                {recommendationUnavailableText(
                  loaded.recommendationUnavailable,
                )}
              </p>
            )}
            <Select
              variant="field"
              label={intl.formatMessage(messages.model)}
              placeholder={intl.formatMessage(messages.chooseModel)}
              value={form.modelId}
              disabled={settled}
              error={errors.model}
              groups={[
                {
                  label: "",
                  options: models.map((model) => ({
                    value: model.id,
                    label: model.displayName,
                    disabled: model.available === false,
                    ...(modelDescription(model)
                      ? { description: modelDescription(model) }
                      : {}),
                  })),
                },
              ]}
              onValueChange={(modelId) => {
                const model = models.find((item) => item.id === modelId);
                set({
                  modelId,
                  reasoningEffort: model?.supportedReasoningEfforts.includes(
                    form.reasoningEffort,
                  )
                    ? form.reasoningEffort
                    : (model?.supportedReasoningEfforts[0] ?? ""),
                });
              }}
            />
            {chosen && (
              <Select
                variant="field"
                label={intl.formatMessage(messages.thinking)}
                value={form.reasoningEffort}
                disabled={settled}
                groups={[
                  {
                    label: "",
                    options: efforts.map((effort) => ({
                      value: effort,
                      label: effortLabel(effort),
                    })),
                  },
                ]}
                onValueChange={(reasoningEffort) => set({ reasoningEffort })}
              />
            )}
          </div>
        )}
        {!settled && !accepted && acceptReason && (
          <p role="status" className="m-0 text-body-sm text-secondary">
            {acceptReason}
          </p>
        )}
        {notice && (
          <p role="status" className="m-0 text-body-sm text-secondary">
            {notice}
          </p>
        )}
        {accepted && (
          <div role="alert" className="grid gap-1 text-body-sm">
            <p className="m-0">
              {intl.formatMessage(messages.channelFailures)}
            </p>
            <ul className="m-0 pl-5">
              {failures.map((failure) => (
                <li key={failure}>{failure}</li>
              ))}
            </ul>
          </div>
        )}
        {error && (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
