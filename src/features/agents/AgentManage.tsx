// Owner actions on an agent that every surface showing it offers: the
// Agents Build view and the profile panel.
import { useRef, useState, type ReactNode } from "react";
import { TrashIcon } from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import type { Agent, Agents } from "./service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    sharedSettings: {
      id: "agents.manage.sharedSettings",
      defaultMessage:
        "Name, type and settings, including instructions, model and workspace, are shared across communities.",
    },
    sameMany: {
      id: "agents.manage.sameMany",
      defaultMessage:
        "{shared} A change to them applies in every community. Their pictures and what they pay attention to are their own in each. Memory is kept per community, so anything they saved here before comes back, and so do their conversations here.",
    },
    sameOne: {
      id: "agents.manage.sameOne",
      defaultMessage:
        "{shared} A change to them applies in every community. Its picture and what it pays attention to are its own in each. Memory is kept per community, so anything it saved here before comes back, and so do its conversations here.",
    },
    deleteAgent: {
      id: "agents.manage.deleteAgent",
      defaultMessage: "Delete agent",
    },
    deleteTitle: {
      id: "agents.manage.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    deleteHosted: {
      id: "agents.manage.deleteHosted",
      defaultMessage:
        "Its provider deletes it and its key, then it leaves every channel and is archived so it no longer appears in member lists or mention suggestions. It can't be undone.",
    },
    deleteSeveral: {
      id: "agents.manage.deleteSeveral",
      defaultMessage:
        "It stops in every community it's in. In each one it leaves every channel and is archived so it no longer appears in member lists or mention suggestions, then its key is deleted from this device. It can't be undone.",
    },
    deleteOne: {
      id: "agents.manage.deleteOne",
      defaultMessage:
        "It stops, leaves every channel and is archived so it no longer appears in member lists or mention suggestions, then its key is deleted from this device. It can't be undone.",
    },
    cancel: { id: "agents.manage.cancel", defaultMessage: "Cancel" },
    delete: { id: "agents.manage.delete", defaultMessage: "Delete" },
    itsCommunities: {
      id: "agents.manage.itsCommunities",
      defaultMessage: "Its communities",
    },
    notConnected: {
      id: "agents.manage.notConnected",
      defaultMessage: " · Not connected",
    },
    forgetIn: {
      id: "agents.manage.forgetIn",
      defaultMessage: "Forget it in {host}",
    },
    forget: { id: "agents.manage.forget", defaultMessage: "Forget" },
    dropNote: {
      id: "agents.manage.dropNote",
      defaultMessage:
        "Remove from Colmenis anyway takes it out of this community and this app without its provider, which may still hold it.",
    },
    dropAnyway: {
      id: "agents.manage.dropAnyway",
      defaultMessage: "Remove from Colmenis anyway",
    },
    forgetNote: {
      id: "agents.manage.forgetNote",
      defaultMessage:
        "Forget deletes it from this device without reaching that community, so it may stay in its channels there.",
    },
    deleteAgain: {
      id: "agents.manage.deleteAgain",
      defaultMessage: "Delete again to finish here.",
    },
    forgetIt: { id: "agents.manage.forgetIt", defaultMessage: "Forget it" },
    removeTitle: {
      id: "agents.manage.removeTitle",
      defaultMessage: "Remove {name} from {place}?",
    },
    removeBody: {
      id: "agents.manage.removeBody",
      defaultMessage:
        "It stops here, leaves this community's channels and is archived here. It stays in your other communities with the same name, type and settings. Add it here again and its memory and conversations here come back, but what it paid attention to here doesn't.",
    },
    remove: { id: "agents.manage.remove", defaultMessage: "Remove" },
    archiveCheckFailed: {
      id: "agents.manage.archiveCheckFailed",
      defaultMessage: "Couldn't check whether it's archived: {reason}",
    },
    archiveState: {
      id: "agents.manage.archiveState",
      defaultMessage: "Archive state",
    },
    archiveUnchecked: {
      id: "agents.manage.archiveUnchecked",
      defaultMessage:
        "Not checked since import, so it may be hidden from member lists and mentions.",
    },
    retry: { id: "agents.manage.retry", defaultMessage: "Retry" },
  }),
);

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const hostOf = (origin: string) => origin.replace(/^https:\/\//, "");

/** Whether the agent shown here is also in another of the owner's
 * communities that it isn't leaving, so it can be removed from this one
 * alone, or again after a Remove that didn't finish. */
export const inSeveral = (agents: Agents, agent: Agent) =>
  agent.place === "here" &&
  agents
    .memberships(agent.pubkey)
    .some((membership) => membership.key !== agent.key && !membership.deleting);

/** One field list for every surface explaining shared settings. */
export const sharedAgentSettings = () => t(txt.sharedSettings);

/** What adding the same agent to another community shares and what it keeps
 * there, as every place that adds one says it. */
export const sameAgent = (many = false) =>
  many
    ? t(txt.sameMany, { shared: sharedAgentSettings() })
    : t(txt.sameOne, { shared: sharedAgentSettings() });

/** Delete, after a confirmation that says what it does. One that cannot
 * finish keeps the dialog open with what is left; the agent stays listed.
 * A community Delete cannot reach can then be given up on. */
export function AgentDelete({
  agents,
  agent,
  onRemoved,
  trigger,
}: {
  agents: Agents;
  agent: Agent;
  onRemoved(): void;
  trigger?: (open: () => void) => ReactNode;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  // Removing it from Colmenis without its provider.
  const [dropping, setDropping] = useState(false);
  const busy = removing || dropping;
  const [error, setError] = useState("");
  const alert = error || agent.strandedError;
  // Forgot where it couldn't reach, so Delete is what is left to press.
  const [forgot, setForgot] = useState(false);
  const memberships =
    agent.place === "here" ? agents.memberships(agent.pubkey) : [];
  const several = memberships.length > 1;
  // Only a Delete that started can be given up on where it can't reach.
  const unreachable = memberships.filter(
    (membership) => membership.deleting && !membership.connected,
  );
  const remove = async () => {
    setRemoving(true);
    setError("");
    setForgot(false);
    try {
      await agents.remove(agent.key);
      setConfirming(false);
      onRemoved();
    } catch (reason) {
      setError(message(reason));
      setRemoving(false);
    }
  };
  const removeFromColmenis = async () => {
    setDropping(true);
    setError("");
    try {
      await agents.removeFromColmenis(agent.key);
      setConfirming(false);
      onRemoved();
    } catch (reason) {
      setError(message(reason));
      setDropping(false);
    }
  };
  const forget = async (key: string) => {
    setRemoving(true);
    setError("");
    try {
      await agents.forget(key);
      if (agents.memberships(agent.pubkey).length) {
        setForgot(true);
        setRemoving(false);
      } else {
        setConfirming(false);
        onRemoved();
      }
    } catch (reason) {
      setError(message(reason));
      setRemoving(false);
    }
  };
  return (
    <>
      {trigger ? (
        trigger(() => setConfirming(true))
      ) : (
        <Button
          size="compact"
          variant="ghost"
          onClick={() => setConfirming(true)}
        >
          <TrashIcon size={14} aria-hidden="true" /> {t(txt.deleteAgent)}
        </Button>
      )}
      <Dialog
        size="compact"
        open={confirming}
        initialFocus={cancel}
        onOpenChange={(open) => {
          setConfirming(open);
          if (!open) setError("");
        }}
        title={t(txt.deleteTitle, { name: agent.name })}
        description={
          agent.place === "hosted"
            ? t(txt.deleteHosted)
            : several
              ? t(txt.deleteSeveral)
              : t(txt.deleteOne)
        }
        preventClose={busy}
        actions={
          <>
            <Button
              ref={cancel}
              onClick={() => {
                setConfirming(false);
                setError("");
              }}
              disabled={busy}
            >
              {t(txt.cancel)}
            </Button>
            <Button
              variant="destructive"
              loading={removing}
              disabled={dropping}
              onClick={() => void remove()}
            >
              {t(txt.delete)}
            </Button>
          </>
        }
      >
        {several || alert || unreachable.length || forgot ? (
          <div className="flex flex-col gap-3">
            {several && (
              <ul
                aria-label={t(txt.itsCommunities)}
                className="m-0 flex list-none flex-col gap-1 p-0"
              >
                {memberships.map((membership) => (
                  <li
                    key={membership.key}
                    className="flex items-center justify-between gap-2 text-body-sm"
                  >
                    <span className="truncate">
                      {hostOf(membership.origin)}
                      {!membership.connected && (
                        <span className="text-secondary">
                          {t(txt.notConnected)}
                        </span>
                      )}
                    </span>
                    {unreachable.includes(membership) && (
                      <Button
                        size="compact"
                        variant="outline"
                        aria-label={t(txt.forgetIn, {
                          host: hostOf(membership.origin),
                        })}
                        disabled={busy}
                        onClick={() => void forget(membership.key)}
                      >
                        {t(txt.forget)}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {alert ? (
              <p role="alert" className="m-0 text-body-sm text-danger">
                {alert}
              </p>
            ) : null}
            {agent.strandedError && (
              <>
                <p className="m-0 text-body-sm text-secondary">
                  {t(txt.dropNote)}
                </p>
                <div>
                  <Button
                    size="compact"
                    variant="destructive"
                    loading={dropping}
                    disabled={removing}
                    onClick={() => void removeFromColmenis()}
                  >
                    {t(txt.dropAnyway)}
                  </Button>
                </div>
              </>
            )}
            {unreachable.length > 0 && (
              <p className="m-0 text-body-sm text-secondary">
                {t(txt.forgetNote)}
              </p>
            )}
            {forgot &&
              !unreachable.length &&
              // A Delete marks every membership; a Remove only its own.
              memberships.every((membership) => membership.deleting) && (
                <p className="m-0 text-body-sm text-secondary">
                  {t(txt.deleteAgain)}
                </p>
              )}
            {!several && unreachable[0] && (
              <div>
                <Button
                  size="compact"
                  // Its last key goes with it.
                  variant="destructive"
                  disabled={busy}
                  onClick={() => void forget(unreachable[0]?.key ?? "")}
                >
                  {t(txt.forgetIt)}
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </Dialog>
    </>
  );
}

/** Takes the agent out of the community shown, after a confirmation, and
 * keeps it in its others. Offer it only while it is in another: see
 * `inSeveral`. */
export function AgentRemoveHere({
  agents,
  agent,
  onRemoved,
  trigger,
}: {
  agents: Agents;
  agent: Agent;
  onRemoved(): void;
  trigger: (open: () => void) => ReactNode;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const place = agent.relay.replace(/^wss:\/\//, "");
  const leave = async () => {
    setRemoving(true);
    setError("");
    try {
      await agents.leave(agent.key);
      setConfirming(false);
      onRemoved();
    } catch (reason) {
      setError(message(reason));
      setRemoving(false);
    }
  };
  return (
    <>
      {trigger(() => setConfirming(true))}
      <Dialog
        size="compact"
        open={confirming}
        initialFocus={cancel}
        onOpenChange={setConfirming}
        title={t(txt.removeTitle, { name: agent.name, place })}
        description={t(txt.removeBody)}
        preventClose={removing}
        actions={
          <>
            <Button
              ref={cancel}
              onClick={() => setConfirming(false)}
              disabled={removing}
            >
              {t(txt.cancel)}
            </Button>
            <Button
              variant="destructive"
              loading={removing}
              onClick={() => void leave()}
            >
              {t(txt.remove)}
            </Button>
          </>
        }
      >
        {error ? (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {error}
          </p>
        ) : null}
      </Dialog>
    </>
  );
}

/** Checks again, for an imported agent, that it is not archived in its
 * community, which import could not confirm. */
export function AgentArchiveRetry({
  agents,
  agent,
}: {
  agents: Pick<Agents, "unarchive">;
  agent: Agent;
}) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState("");
  if (!agent.archiveUnchecked && !result) return null;
  const retry = async () => {
    setChecking(true);
    setResult("");
    try {
      setResult((await agents.unarchive(agent.key)) ?? "");
    } catch (reason) {
      setResult(t(txt.archiveCheckFailed, { reason: message(reason) }));
    } finally {
      setChecking(false);
    }
  };
  return (
    <PreferenceRow
      title={t(txt.archiveState)}
      subtitle={result || t(txt.archiveUnchecked)}
      trailing={
        agent.archiveUnchecked ? (
          <Button
            size="compact"
            loading={checking}
            onClick={() => void retry()}
          >
            {t(txt.retry)}
          </Button>
        ) : undefined
      }
    />
  );
}
