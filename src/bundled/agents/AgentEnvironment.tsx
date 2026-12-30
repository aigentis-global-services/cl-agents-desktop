import { invoke, isTauri } from "@tauri-apps/api/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { DotsThreeIcon, PlusIcon } from "../../shared/design-system/icons";
import { Badge } from "../../shared/design-system/ui/Badge";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Input } from "../../shared/design-system/ui/Input";
import {
  MenuItem,
  MenuPopup,
  MenuRoot,
  MenuTrigger,
} from "../../shared/design-system/ui/Menu";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { useToastNotification } from "../../shared/design-system/ui/Toast";
import { useAgentSaveState } from "../../features/agents/AgentSaveButton";
import { SettingsSectionLink } from "../../features/navigation/SettingsSectionLink";
import {
  awaitingRestart,
  deviceEnvNames,
  deviceEnvSaved,
  hasName,
} from "./agent-env";
import styles from "./AgentEnvironment.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t, rich } from "../../features/agents/text";

const txt = plain(
  defineMessages({
    agentRestart: {
      id: "agents.environment.agentRestart",
      defaultMessage: "Restart agent",
    },
    agentSaved: {
      id: "agents.environment.agentSaved",
      defaultMessage: "Changes saved. Restart the agent to apply them.",
    },
    agentConfirm: {
      id: "agents.environment.agentConfirm",
      defaultMessage: "Restart this agent?",
    },
    agentConsequence: {
      id: "agents.environment.agentConsequence",
      defaultMessage:
        "Its processes stop, and its next message starts them with the saved environment variables. Other agents keep running.",
    },
    deviceRestart: {
      id: "agents.environment.deviceRestart",
      defaultMessage: "Restart agents",
    },
    deviceSaved: {
      id: "agents.environment.deviceSaved",
      defaultMessage: "Changes saved. Restart agents to apply them.",
    },
    deviceConfirm: {
      id: "agents.environment.deviceConfirm",
      defaultMessage: "Restart agents?",
    },
    deviceConsequence: {
      id: "agents.environment.deviceConsequence",
      defaultMessage:
        "Colmenis reloads, which ends calls and turns in progress. Each agent's next message starts it with the saved environment variables.",
    },
    title: {
      id: "agents.environment.title",
      defaultMessage: "Environment variables",
    },
    retry: { id: "agents.environment.retry", defaultMessage: "Retry" },
    saveFailed: {
      id: "agents.environment.saveFailed",
      defaultMessage: "Couldn't save environment variables",
    },
    saved: { id: "agents.environment.saved", defaultMessage: "Saved" },
    removed: { id: "agents.environment.removed", defaultMessage: "Removed" },
    variableName: {
      id: "agents.environment.variableName",
      defaultMessage: "Variable name",
    },
    valueOf: {
      id: "agents.environment.valueOf",
      defaultMessage: "Value of {name}",
    },
    newVariable: {
      id: "agents.environment.newVariable",
      defaultMessage: "new variable",
    },
    newValue: {
      id: "agents.environment.newValue",
      defaultMessage: "New value",
    },
    value: { id: "agents.environment.value", defaultMessage: "Value" },
    cancel: { id: "agents.environment.cancel", defaultMessage: "Cancel" },
    save: { id: "agents.environment.save", defaultMessage: "Save" },
    agentSubtitle: {
      id: "agents.environment.agentSubtitle",
      defaultMessage:
        "Variables this agent starts with. They override the <link>device-wide variables</link> with the same name.",
    },
    deviceSubtitle: {
      id: "agents.environment.deviceSubtitle",
      defaultMessage: "Variables every local agent on this device starts with.",
    },
    add: { id: "agents.environment.add", defaultMessage: "Add variable" },
    none: { id: "agents.environment.none", defaultMessage: "No variables yet" },
    variable: { id: "agents.environment.variable", defaultMessage: "Variable" },
    overrides: {
      id: "agents.environment.overrides",
      defaultMessage: "Overrides the device-wide value",
    },
    actions: {
      id: "agents.environment.actions",
      defaultMessage: "{name} actions",
    },
    replace: { id: "agents.environment.replace", defaultMessage: "Replace" },
    remove: { id: "agents.environment.remove", defaultMessage: "Remove" },
    restart: { id: "agents.environment.restart", defaultMessage: "Restart" },
  }),
);

type Status = { names: string[]; saved?: boolean };
/** The one row open for editing: a saved name to replace, or a new one. */
type Draft = { replacing?: string; name: string; value: string };

// One set of tracks for every row, so the columns line up: the name takes
// the room, Value fits the Saved pill and the actions fit the ⋯ menu.
const ROW =
  "grid grid-cols-[minmax(0,1fr)_6.5rem_1.75rem] items-center gap-2 px-3 py-2";

type Props =
  | {
      agent: string;
      /** Stops the agent's processes, so its next turn starts with the list. */
      restartAgent: () => Promise<void>;
      /** Opens a Settings section, for the link to the device-wide list. */
      openSettings?: ((section: string) => void) | undefined;
    }
  | { agent?: undefined; restartAgent?: undefined; openSettings?: undefined };

const agentWords = () => ({
  restart: t(txt.agentRestart),
  saved: t(txt.agentSaved),
  confirm: t(txt.agentConfirm),
  consequence: t(txt.agentConsequence),
});
const deviceWords = () => ({
  restart: t(txt.deviceRestart),
  saved: t(txt.deviceSaved),
  confirm: t(txt.deviceConfirm),
  consequence: t(txt.deviceConsequence),
});

/** Variables one local agent starts with, or without `agent` every local
 * agent on this device, held natively in the OS credential store. Values are
 * never read back. */
export function AgentEnvironment({ agent, restartAgent, openSettings }: Props) {
  // Every local agent restarts with the page, which ends its processes.
  const run = restartAgent ?? (async () => window.location.reload());
  const words = agent ? agentWords() : deviceWords();
  // Names also on the device list, which this agent's values override.
  const [device, setDevice] = useState<readonly string[]>([]);
  const [names, setNames] = useState<string[] | undefined>();
  const [draft, setDraft] = useState<Draft | undefined>();
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);
  // Outlives this editor, so leaving and coming back keeps the restart offer.
  const [saved, setSaved] = useState(
    () => !!agent && awaitingRestart.has(agent),
  );
  const [confirm, setConfirm] = useState(false);
  const restart = useRef<HTMLButtonElement>(null);
  const notify = useToastNotification();
  // Leaving the agent with a row open asks first; during a save or a
  // restart it waits, so a failed restart's error is never lost.
  useAgentSaveState(!!draft, pending || restarting);
  const fetch = useCallback(() => {
    setError(undefined);
    // Hosts without the native list (test fixtures) answer nothing.
    invoke<Status | null>("agent_env_status", { agent }).then(
      (status) => {
        if (!status) return;
        setNames(status.names);
        // Saved since this page loaded, so running agents may have the old list.
        // Only the device list: an agent's own restart never clears this flag.
        if (status.saved && !agent) setSaved(true);
      },
      (reason: unknown) => setError(String(reason)),
    );
  }, [agent]);
  useEffect(() => {
    if (isTauri()) fetch();
  }, [fetch]);
  // Settings opens over the agent's page, so a device save there is read again.
  useEffect(() => {
    if (!agent) return;
    const read = () =>
      void deviceEnvNames().then((names) => setDevice(names ?? []));
    read();
    deviceEnvSaved.addEventListener("saved", read);
    return () => deviceEnvSaved.removeEventListener("saved", read);
  }, [agent]);
  // An unreadable list is never shown as an empty one.
  if (!names)
    return error ? (
      <div className="mt-section-gap">
        <InlineHeader title={t(txt.title)} />
        <p role="alert" className="m-0 mb-2 text-body-sm">
          {error}
        </p>
        <Button size="sm" onClick={fetch}>
          {t(txt.retry)}
        </Button>
      </div>
    ) : null;
  // Nothing changes the list while a save or a restart runs: a save during
  // a restart could miss the process the restart starts.
  const locked = pending || restarting;
  /** Writes the whole list; a `null` value keeps that row's saved value. */
  const write = async (
    rows: { name: string; value: string | null }[],
    done: string,
  ) => {
    setPending(true);
    setError(undefined);
    try {
      await invoke("agent_env_set", { agent, rows });
      // Stored now, even if the reload below fails.
      if (agent) awaitingRestart.add(agent);
      else deviceEnvSaved.dispatchEvent(new Event("saved"));
      setSaved(true);
      setNames((await invoke<Status>("agent_env_status", { agent })).names);
      setDraft(undefined);
      notify(done, "success");
    } catch (reason) {
      setError(String(reason));
      // Outlives this editor, so a save that fails after Settings closes is
      // still said; fixed text, never a name or value.
      notify(t(txt.saveFailed), "error");
    } finally {
      setPending(false);
    }
  };
  const save = (open: Draft) => {
    const name = open.replacing ?? open.name.trim();
    const rows = names.map((other) => ({
      name: other,
      value: other === open.replacing ? open.value : null,
    }));
    void write(
      open.replacing ? rows : [...rows, { name, value: open.value }],
      t(txt.saved),
    );
  };
  const remove = (name: string) =>
    void write(
      names
        .filter((other) => other !== name)
        .map((other) => ({ name: other, value: null })),
      t(txt.removed),
    );
  const editor = (open: Draft) => (
    <form
      key={open.replacing ?? "new"}
      className={ROW}
      onSubmit={(event) => {
        event.preventDefault();
        save(open);
      }}
    >
      {open.replacing ? (
        <span
          className="truncate font-mono text-body-sm"
          title={open.replacing}
        >
          {open.replacing}
        </span>
      ) : (
        <Input
          aria-label={t(txt.variableName)}
          controlSize="sm"
          placeholder="NAME"
          value={open.name}
          disabled={locked}
          autoFocus
          autoCapitalize="off"
          spellCheck={false}
          onValueChange={(name) => setDraft({ ...open, name })}
        />
      )}
      <span className="col-span-2">
        <Input
          aria-label={t(txt.valueOf, {
            name: open.replacing ?? (open.name.trim() || t(txt.newVariable)),
          })}
          controlSize="sm"
          type="password"
          placeholder={open.replacing ? t(txt.newValue) : t(txt.value)}
          value={open.value}
          disabled={locked}
          autoFocus={!!open.replacing}
          autoComplete="off"
          onValueChange={(value) => setDraft({ ...open, value })}
        />
      </span>
      {/* Save and Cancel get their own line; the columns stay narrow. */}
      <span className="col-span-3 flex items-center justify-end gap-1">
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => {
            setDraft(undefined);
            setError(undefined);
          }}
        >
          {t(txt.cancel)}
        </Button>
        <Button
          type="submit"
          size="sm"
          variant="prominent"
          disabled={open.replacing ? !open.value : !open.name.trim()}
          loading={pending}
        >
          {t(txt.save)}
        </Button>
      </span>
    </form>
  );
  return (
    <div className="mt-section-gap">
      <InlineHeader
        title={t(txt.title)}
        subtitle={
          agent ? (
            // One inline run, so the link wraps with the sentence.
            <span>
              {rich(txt.agentSubtitle, {
                link: (chunks) => (
                  <SettingsSectionLink section="agents" open={openSettings}>
                    {chunks}
                  </SettingsSectionLink>
                ),
              })}
            </span>
          ) : (
            t(txt.deviceSubtitle)
          )
        }
        actions={
          <Button
            size="sm"
            disabled={locked || !!draft}
            onClick={() => setDraft({ name: "", value: "" })}
          >
            <PlusIcon size={17} aria-hidden="true" />
            {t(txt.add)}
          </Button>
        }
      />
      <SettingsGroup>
        {names.length === 0 && !draft ? (
          <p className="m-0 px-3 py-4 text-center text-body-sm text-subtle">
            {t(txt.none)}
          </p>
        ) : (
          <div
            className={`${ROW} ${styles.headings} text-caption text-subtle`}
            aria-hidden="true"
          >
            <span>{t(txt.variable)}</span>
            <span>{t(txt.value)}</span>
            <span />
          </div>
        )}
        {names.map((name) =>
          draft?.replacing === name ? (
            editor(draft)
          ) : (
            <div key={name} className={ROW}>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-mono text-body-sm" title={name}>
                  {name}
                </span>
                {hasName(device, name) && (
                  <span className="truncate text-caption text-subtle">
                    {t(txt.overrides)}
                  </span>
                )}
              </span>
              <span>
                <Badge>
                  <span aria-hidden="true">•••••• </span>
                  {t(txt.saved)}
                </Badge>
              </span>
              <span className="flex justify-end">
                <MenuRoot>
                  <MenuTrigger
                    render={
                      <IconButton
                        aria-label={t(txt.actions, { name })}
                        title={t(txt.actions, { name })}
                        icon={<DotsThreeIcon size={16} aria-hidden="true" />}
                        disabled={locked || !!draft}
                      />
                    }
                  />
                  <MenuPopup align="end" size="compact">
                    <MenuItem
                      onClick={() =>
                        setDraft({ replacing: name, name, value: "" })
                      }
                    >
                      {t(txt.replace)}
                    </MenuItem>
                    <MenuItem tone="danger" onClick={() => remove(name)}>
                      {t(txt.remove)}
                    </MenuItem>
                  </MenuPopup>
                </MenuRoot>
              </span>
            </div>
          ),
        )}
        {draft && !draft.replacing && editor(draft)}
      </SettingsGroup>
      {error && (
        <p role="alert" className="m-0 mt-2 text-body-sm">
          {error}
        </p>
      )}
      {saved && (
        <div className="mt-2">
          <SettingsGroup>
            <div className="flex items-center justify-between gap-3 px-3 py-2">
              <p role="status" className="m-0 text-body-sm">
                {words.saved}
              </p>
              <Button
                ref={restart}
                size="sm"
                // A restart would race a save, or drop an open row.
                disabled={locked || !!draft}
                loading={restarting}
                focusableWhenDisabled
                onClick={() => setConfirm(true)}
              >
                {words.restart}
              </Button>
            </div>
          </SettingsGroup>
        </div>
      )}
      {confirm && (
        <AlertDialog
          title={words.confirm}
          description={words.consequence}
          finalFocus={restart}
          onClose={() => setConfirm(false)}
          actions={
            <>
              <Button onClick={() => setConfirm(false)}>{t(txt.cancel)}</Button>
              <Button
                variant="prominent"
                onClick={() => {
                  setConfirm(false);
                  setRestarting(true);
                  setError(undefined);
                  run()
                    .then(() => {
                      if (agent) awaitingRestart.delete(agent);
                      setSaved(false);
                    })
                    .catch((reason: unknown) =>
                      setError(
                        reason instanceof Error
                          ? reason.message
                          : String(reason),
                      ),
                    )
                    .finally(() => setRestarting(false));
                }}
              >
                {t(txt.restart)}
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
