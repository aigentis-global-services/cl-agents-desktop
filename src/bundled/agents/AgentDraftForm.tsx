import { useEffect, useState } from "react";
import {
  draftChanges,
  draftFormOf,
  recommendationUnavailableText,
  validateDraftForm,
  type AgentDraft,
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
const effortLabel = (id: string) =>
  id === "xhigh" ? "Extra high" : `${id.charAt(0).toUpperCase()}${id.slice(1)}`;
const host = (community: string | undefined) => {
  try {
    return community ? new URL(community).host : undefined;
  } catch {
    return community;
  }
};

function modelDescription(model: RemoteAgentModel) {
  const parts = [
    model.description,
    model.costTier ? `${model.costTier} cost` : undefined,
    model.available === false ? "Not available right now" : undefined,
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
      ? "Loading the models this community offers."
      : "The models could not be loaded, so the proposal cannot be accepted yet."
    : loaded.recommendationUnavailable &&
        (!chosen || chosen.available === false)
      ? recommendationUnavailableText(loaded.recommendationUnavailable)
      : !form.modelId
        ? "Choose a model."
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
      setNotice("Saved. The proposal keeps these edits until you accept it.");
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
  const listed = [
    ...channels,
    ...form.channelIds
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: id, canAdd: true })),
  ];
  const models = loaded?.models ?? [];
  const efforts = chosen?.supportedReasoningEfforts ?? [];
  const who =
    draft.resolver === "requester"
      ? `${draft.requestedByName} is creating this agent for you.`
      : `${draft.requestedByName}, your agent, proposed this agent.`;

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !pending) onClose();
      }}
      title={title}
      description={`${who} Nothing is created until you accept.`}
      size="wide"
      height="content"
      chromeSpacing="padded"
      actions={
        accepted || settled ? (
          <Button variant="primary" onClick={() => onClose()}>
            Close
          </Button>
        ) : (
          <>
            <Button
              variant="subtle"
              loading={pending === "reject"}
              disabled={blocked}
              onClick={() => void reject()}
            >
              Reject
            </Button>
            <Button
              variant="subtle"
              loading={pending === "save"}
              disabled={blocked || invalid || !changed}
              onClick={() => void save()}
            >
              Save
            </Button>
            <Button
              variant="primary"
              loading={pending === "accept"}
              disabled={blocked || invalid || !!acceptReason}
              onClick={() => void accept()}
            >
              Accept
            </Button>
          </>
        )
      }
    >
      <div className="grid gap-4">
        <dl className="m-0 grid gap-1 text-body-sm">
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-secondary">Community</dt>
            <dd className="m-0 min-w-0 break-words">
              {host(draft.community) ?? "Unknown"}
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-24 shrink-0 text-secondary">Requested by</dt>
            <dd className="m-0 min-w-0 break-words">
              {draft.requestedByName}
              {draft.resolver === "requester" ? ", for you" : ""}
            </dd>
          </div>
        </dl>
        <Field label="Name" error={errors.name}>
          <Input
            value={form.name}
            disabled={settled}
            onChange={(event) => set({ name: event.target.value })}
          />
        </Field>
        <Field label="Purpose" optional error={errors.purpose}>
          <Input
            value={form.purpose}
            disabled={settled}
            onChange={(event) => set({ purpose: event.target.value })}
          />
        </Field>
        <Field label="Instructions" error={errors.instructions}>
          <Textarea
            rows={8}
            value={form.instructions}
            disabled={settled}
            onChange={(event) => set({ instructions: event.target.value })}
          />
        </Field>
        <fieldset className="m-0 grid gap-1 border-0 p-0">
          <legend className="mb-1 text-body-sm text-secondary">
            Channels the agent joins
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
                  label={`${channel.name === channel.id ? channel.name : `#${channel.name}`}${channel.canAdd ? "" : " (you can't add agents here)"}`}
                />
              ))}
            </div>
          ) : (
            <p className="m-0 text-body-sm text-secondary">
              No channels to choose from. Connect to the community to list its
              channels.
            </p>
          )}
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
                Recommended: {loaded.recommendation.explanation}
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
              label="Model"
              placeholder="Choose a model"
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
                label="Thinking"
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
              The agent was created, but it could not be added to every channel.
              Add it from the channel's members.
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
