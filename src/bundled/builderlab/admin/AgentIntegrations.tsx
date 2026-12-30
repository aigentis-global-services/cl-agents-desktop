import { useId, useState } from "react";
import { defineMessages } from "react-intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { Select } from "../../../shared/design-system/ui/Select";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";
import type { AdminClient } from "./client";
import { commonText } from "./common-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Agent, Integration } from "./schema";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

const agentIntegrationsText = plain(
  defineMessages({
    title: {
      id: "admin.agentIntegrations.title",
      defaultMessage: "Integration accounts of {name}",
    },
    description: {
      id: "admin.agentIntegrations.description",
      defaultMessage:
        "Choose which of the accounts shared with this agent’s community it may read. It never gets more than its community.",
    },
    scope: {
      id: "admin.agentIntegrations.scope",
      defaultMessage: "Accounts this agent may use",
    },
    all: {
      id: "admin.agentIntegrations.all",
      defaultMessage: "All shared with the community",
    },
    some: {
      id: "admin.agentIntegrations.some",
      defaultMessage: "Only the accounts I choose",
    },
    legend: {
      id: "admin.agentIntegrations.legend",
      defaultMessage: "Accounts",
    },
    account: {
      id: "admin.agentIntegrations.account",
      defaultMessage: "{name} ({alias})",
    },
    noneShared: {
      id: "admin.agentIntegrations.noneShared",
      defaultMessage:
        "No account is shared with this community yet. Share one from Integrations.",
    },
    applies: {
      id: "admin.agentIntegrations.applies",
      defaultMessage:
        "A change applies within about a minute. The agent restarts only if its tools change.",
    },
    loading: {
      id: "admin.agentIntegrations.loading",
      defaultMessage: "Loading integration accounts",
    },
    loadWhat: {
      id: "admin.agentIntegrations.loadWhat",
      defaultMessage: "integration accounts",
    },
  }),
);

/** The accounts an agent may be pinned to: those shared with its community. */
const sharedWith = (agent: Agent, account: Integration) =>
  agent.communityId
    ? account.communityIds.includes(agent.communityId)
    : account.workspaceIds.includes(agent.workspaceId);

/**
 * Chooses which integration accounts an agent may use: all the accounts shared
 * with its community (the default), or an explicit subset of them
 * (`agents/update`). A runtime without the route answers with its own error,
 * which is shown here.
 */
export function AgentIntegrations({
  client,
  orgId,
  agent,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  agent: Agent;
  /** `changed` is true after a refusal, so the list can be read again. */
  onClose(changed: boolean): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const loaded = useLoad(
    (signal) => client.listIntegrations(orgId, signal),
    `${orgId}|${agent.agentId}`,
  );
  const { pending, error, run } = useSubmit();
  const formId = useId();
  const start = agent.integrationAccountIds;
  const [pinned, setPinned] = useState(start !== null);
  const [chosen, setChosen] = useState<string[]>([...(start ?? [])]);
  const close = () => onClose(error !== undefined);

  const accounts =
    loaded.state.kind === "ready"
      ? loaded.state.value.integrations.filter((account) =>
          sharedWith(agent, account),
        )
      : [];
  const offered = new Set(accounts.map((a) => a.integrationId));
  // Only what can still be chosen is sent: an account unshared since is gone.
  const next = pinned ? chosen.filter((id) => offered.has(id)) : null;
  const unchanged =
    next === null
      ? start === null
      : start !== null &&
        next.length === start.length &&
        next.every((id) => start.includes(id));
  const ready = loaded.state.kind === "ready";

  const submit = async () => {
    if (!ready || unchanged) return;
    const done = await run(async (signal) => {
      await client.updateAgent(
        orgId,
        agent.agentId,
        { integrationAccountIds: next },
        agent.revision,
        signal,
      );
    });
    if (done) onDone();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && close()}
      preventClose={pending}
      title={intl.formatMessage(agentIntegrationsText.title, {
        name: agent.name,
      })}
      description={intl.formatMessage(agentIntegrationsText.description)}
      actions={
        <>
          <Button disabled={pending} onClick={close}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!ready || unchanged || pending}
          >
            {intl.formatMessage(commonText.saveChanges)}
          </Button>
        </>
      }
    >
      {loaded.state.kind === "loading" ? (
        <LoadingRegion
          pending
          label={intl.formatMessage(agentIntegrationsText.loading)}
        >
          <div className="min-h-24" />
        </LoadingRegion>
      ) : loaded.state.kind === "failed" ? (
        <LoadFailure
          error={loaded.state.error}
          onRetry={loaded.reload}
          what={intl.formatMessage(agentIntegrationsText.loadWhat)}
        />
      ) : (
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
            label={intl.formatMessage(agentIntegrationsText.scope)}
            value={pinned ? "some" : "all"}
            onValueChange={(value) => setPinned(value === "some")}
            groups={[
              {
                label: "",
                options: [
                  {
                    value: "all",
                    label: intl.formatMessage(agentIntegrationsText.all),
                  },
                  {
                    value: "some",
                    label: intl.formatMessage(agentIntegrationsText.some),
                  },
                ],
              },
            ]}
          />
          {pinned &&
            (accounts.length === 0 ? (
              <p className="m-0 text-caption text-subtle">
                {intl.formatMessage(agentIntegrationsText.noneShared)}
              </p>
            ) : (
              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className="text-label-sm">
                  {intl.formatMessage(agentIntegrationsText.legend)}
                </legend>
                {accounts.map((account) => (
                  <Checkbox
                    key={account.integrationId}
                    label={
                      account.alias
                        ? intl.formatMessage(agentIntegrationsText.account, {
                            name: account.name,
                            alias: account.alias,
                          })
                        : account.name
                    }
                    checked={chosen.includes(account.integrationId)}
                    onCheckedChange={(on) =>
                      setChosen((now) =>
                        on
                          ? [...now, account.integrationId]
                          : now.filter((id) => id !== account.integrationId),
                      )
                    }
                  />
                ))}
              </fieldset>
            ))}
          <p className="m-0 text-caption text-subtle">
            {intl.formatMessage(agentIntegrationsText.applies)}
          </p>
          {error !== undefined && <ErrorLine error={error} />}
        </form>
      )}
    </Dialog>
  );
}
