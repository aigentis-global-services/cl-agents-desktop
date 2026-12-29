import { useEffect, useState } from "react";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { Checkbox } from "../../shared/design-system/ui/Checkbox";
import { Input } from "../../shared/design-system/ui/Input";
import { PrivateKey } from "./PrivateKey";
import type { Identity } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    phrase: {
      id: "onboarding.signOut.phrase",
      defaultMessage: "erase all my data",
    },
    checkFailed: {
      id: "onboarding.signOut.checkFailed",
      defaultMessage: "Couldn’t check whether erasing is available",
    },
    title: {
      id: "onboarding.signOut.title",
      defaultMessage: "Remove your key from this device?",
    },
    description: {
      id: "onboarding.signOut.description",
      defaultMessage:
        "Your private key is how you sign in to Colmenis. This removes it from this device’s secure storage and signs you out of your organization, Builderlab and hosted communities. Account backups and copies saved elsewhere stay. Save a copy so you can sign back in.",
    },
    cancel: { id: "onboarding.signOut.cancel", defaultMessage: "Cancel" },
    removeErase: {
      id: "onboarding.signOut.removeErase",
      defaultMessage: "Remove and erase data",
    },
    remove: {
      id: "onboarding.signOut.remove",
      defaultMessage: "Remove from device",
    },
    haveKey: {
      id: "onboarding.signOut.haveKey",
      defaultMessage: "I have my key",
    },
    eraseAll: {
      id: "onboarding.signOut.eraseAll",
      defaultMessage:
        "Also erase everything else Colmenis stores on this device",
    },
    removeAgents: {
      id: "onboarding.signOut.removeAgents",
      defaultMessage: "Also remove my agents",
    },
    typePhrase: {
      id: "onboarding.signOut.typePhrase",
      defaultMessage: "Type “{phrase}” to confirm",
    },
    eraseNote: {
      id: "onboarding.signOut.eraseNote",
      defaultMessage:
        "Erasing clears this app’s data, local storage, caches and plugin storage on this device only. It can’t reach your clipboard, keys you exported, or relay data; your npub and its history stay on the relays.{removeAgents, select, true {} other { Kept agents keep their names, types and keys; their settings on this device are erased.}}",
    },
    keepNote: {
      id: "onboarding.signOut.keepNote",
      defaultMessage:
        "Your settings, agents and other Colmenis data stay on this device. Sign back in with this key and they’ll be here. Agents start only for this key.",
    },
  }),
);

/** The English phrase; the dialog asks for the one in the UI language, and this one is accepted too. */
export const WIPE_PHRASE = "erase all my data";

/** The phrase the dialog asks the person to type. */
const wipePhrase = () => activeIntl().formatMessage(messages.phrase);

/** Confirm only after the key was revealed or copied and the user says they have it. */
export function signOutReady(state: {
  touched: boolean;
  haveKey: boolean;
  wipe: boolean;
  phrase: string;
}) {
  return (
    state.touched &&
    state.haveKey &&
    (!state.wipe ||
      state.phrase.trim() === WIPE_PHRASE ||
      state.phrase.trim() === wipePhrase())
  );
}

/** Native refusals carry `{ message }`; anything else is a plain error. */
export function signOutFailure(reason: unknown) {
  if (
    typeof reason === "object" &&
    reason !== null &&
    "message" in reason &&
    typeof reason.message === "string"
  )
    return reason.message;
  return String(reason);
}

export function SignOutDialog({
  identity,
  onClose,
}: {
  identity: Identity;
  onClose(): void;
}) {
  const intl = activeIntl();
  const [touched, setTouched] = useState(false);
  const [haveKey, setHaveKey] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [removeAgents, setRemoveAgents] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // Asked of the native side, which enforces it; wipe stays off until it answers.
  const [wipeRefusal, setWipeRefusal] = useState<string | null>();
  useEffect(() => {
    let current = true;
    identity
      .wipeRefusal()
      .catch(() => activeIntl().formatMessage(messages.checkFailed))
      .then((reason) => {
        if (current) setWipeRefusal(reason ?? null);
      });
    return () => {
      current = false;
    };
  }, [identity]);
  const ready = signOutReady({ touched, haveKey, wipe, phrase });
  async function confirm() {
    setPending(true);
    setError("");
    try {
      await identity.signOut({ wipe, removeAgents: wipe && removeAgents });
    } catch (reason) {
      setError(signOutFailure(reason));
      setPending(false);
    }
  }
  return (
    <AlertDialog
      title={intl.formatMessage(messages.title)}
      description={intl.formatMessage(messages.description)}
      onClose={onClose}
      pending={pending}
      actions={
        <>
          <Button type="button" disabled={pending} onClick={onClose}>
            {intl.formatMessage(messages.cancel)}
          </Button>
          <Button
            type="button"
            disabled={!ready || pending}
            onClick={() => void confirm()}
          >
            {intl.formatMessage(wipe ? messages.removeErase : messages.remove)}
          </Button>
        </>
      }
    >
      <PrivateKey identity={identity} onInteraction={() => setTouched(true)} />
      <div className="mt-6 flex flex-col gap-3">
        <Checkbox
          label={intl.formatMessage(messages.haveKey)}
          checked={haveKey}
          disabled={!touched || pending}
          onCheckedChange={setHaveKey}
        />
        <Checkbox
          label={intl.formatMessage(messages.eraseAll)}
          checked={wipe}
          disabled={pending || wipeRefusal !== null}
          onCheckedChange={(checked) => {
            setWipe(checked);
            if (!checked) {
              setRemoveAgents(false);
              setPhrase("");
            }
          }}
        />
        {wipeRefusal && (
          <p className="text-body-sm text-muted">{wipeRefusal}.</p>
        )}
        {wipe && (
          <>
            <Checkbox
              label={intl.formatMessage(messages.removeAgents)}
              checked={removeAgents}
              disabled={pending}
              onCheckedChange={setRemoveAgents}
            />
            <label className="block text-label-sm" htmlFor="sign-out-phrase">
              {intl.formatMessage(messages.typePhrase, {
                phrase: wipePhrase(),
              })}
            </label>
            <Input
              id="sign-out-phrase"
              autoComplete="off"
              value={phrase}
              disabled={pending}
              onChange={(event) => setPhrase(event.currentTarget.value)}
            />
            <p className="text-body-sm text-muted">
              {intl.formatMessage(messages.eraseNote, {
                removeAgents: String(removeAgents),
              })}
            </p>
          </>
        )}
        {!wipe && (
          <p className="text-body-sm text-muted">
            {intl.formatMessage(messages.keepNote)}
          </p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </AlertDialog>
  );
}
