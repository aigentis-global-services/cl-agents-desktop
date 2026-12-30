import { useEffect, useRef, useState } from "react";
import { npubEncode } from "nostr-tools/nip19";
import { prepareRemoteAgentAuthorization } from "../features/host/service";
import { writeClipboardText } from "../shared/clipboard";
import { Button } from "../shared/design-system/ui/Button";
import { AlertDialog } from "../shared/design-system/ui/AlertDialog";
import { Field } from "../shared/design-system/ui/Field";
import { InlineHeader } from "../shared/design-system/ui/Header";
import { Input } from "../shared/design-system/ui/Input";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Textarea } from "../shared/design-system/ui/Textarea";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    invalidKey: {
      id: "app.externalIdentity.invalidKey",
      defaultMessage:
        "Enter the application's 64-character hexadecimal public key, different from your own key.",
    },
    changed: {
      id: "app.externalIdentity.changed",
      defaultMessage:
        "Your Colmenis identity changed. Reopen Security settings before authorizing.",
    },
    failed: {
      id: "app.externalIdentity.failed",
      defaultMessage: "Couldn’t authorize this identity.",
    },
    copied: {
      id: "app.externalIdentity.copied",
      defaultMessage: "Ownership proof copied.",
    },
    copyFailed: {
      id: "app.externalIdentity.copyFailed",
      defaultMessage:
        "Couldn’t copy. Select the ownership proof and copy it manually.",
    },
    title: {
      id: "app.externalIdentity.title",
      defaultMessage: "Authorize external identity",
    },
    subtitle: {
      id: "app.externalIdentity.subtitle",
      defaultMessage:
        "Use this for an application that keeps its own agent key. Only authorize a public key you recognize. This ownership proof has no time or event-kind limits.",
    },
    keyLabel: {
      id: "app.externalIdentity.keyLabel",
      defaultMessage: "Application public key (hex)",
    },
    keyHint: {
      id: "app.externalIdentity.keyHint",
      defaultMessage:
        "Copy this public key from the application’s identity settings.",
    },
    authorizing: {
      id: "app.externalIdentity.authorizing",
      defaultMessage: "Authorizing…",
    },
    authorize: {
      id: "app.externalIdentity.authorize",
      defaultMessage: "Authorize identity",
    },
    proofLabel: {
      id: "app.externalIdentity.proofLabel",
      defaultMessage: "Ownership proof",
    },
    proofHint: {
      id: "app.externalIdentity.proofHint",
      defaultMessage:
        "Paste this signed proof into the application’s owner attestation field. It is bound to the public key above.",
    },
    copyProof: {
      id: "app.externalIdentity.copyProof",
      defaultMessage: "Copy ownership proof",
    },
    confirmTitle: {
      id: "app.externalIdentity.confirmTitle",
      defaultMessage: "Authorize this identity?",
    },
    confirmDescription: {
      id: "app.externalIdentity.confirmDescription",
      defaultMessage:
        "The holder of this key can act as your agent, including directing your Colmenis coding agents to run commands as you. This permission has no time or event-kind limits.",
    },
    cancel: { id: "app.externalIdentity.cancel", defaultMessage: "Cancel" },
    authorizeKey: {
      id: "app.externalIdentity.authorizeKey",
      defaultMessage: "Authorize this key",
    },
    npub: {
      id: "app.externalIdentity.npub",
      defaultMessage: "Application identity (npub)",
    },
  }),
);

/** Mounted with the viewer as its key, so a different owner gets a fresh form. */
export function ExternalIdentityAuthorization({ viewer }: { viewer: string }) {
  const intl = activeIntl();
  const [publicKey, setPublicKey] = useState("");
  const [proof, setProof] = useState("");
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState<{
    proof: string;
    message: string;
  } | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const copyAttempt = useRef(0);
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);

  function requestApproval() {
    if (operation.current) return;
    setProof("");
    setCopyStatus(null);
    const agent = publicKey.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(agent) || agent === viewer) {
      setError(intl.formatMessage(messages.invalidKey));
      return;
    }
    setError("");
    setConfirmKey(agent);
  }

  async function authorize(agent: string) {
    if (operation.current) return;
    const attempt = new AbortController();
    operation.current = attempt;
    setConfirmKey(null);
    setPending(true);
    setError("");
    try {
      const tag = await prepareRemoteAgentAuthorization(agent, attempt.signal);
      if (attempt.signal.aborted) return;
      if (tag[1] !== viewer)
        throw new Error(intl.formatMessage(messages.changed));
      setProof(JSON.stringify(tag));
    } catch (failure) {
      if (!attempt.signal.aborted)
        setError(
          failure instanceof Error
            ? failure.message
            : intl.formatMessage(messages.failed),
        );
    } finally {
      if (!attempt.signal.aborted) {
        operation.current = null;
        setPending(false);
      }
    }
  }

  async function copy() {
    const attempt = ++copyAttempt.current;
    try {
      await writeClipboardText(proof);
      if (attempt === copyAttempt.current)
        setCopyStatus({ proof, message: intl.formatMessage(messages.copied) });
    } catch {
      if (attempt === copyAttempt.current)
        setCopyStatus({
          proof,
          message: intl.formatMessage(messages.copyFailed),
        });
    }
  }

  return (
    <div className="mt-8">
      <InlineHeader
        title={intl.formatMessage(messages.title)}
        subtitle={intl.formatMessage(messages.subtitle)}
      />
      <SettingsGroup layout="form">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            requestApproval();
          }}
        >
          <Field
            label={intl.formatMessage(messages.keyLabel)}
            description={intl.formatMessage(messages.keyHint)}
            error={error}
          >
            <Input
              value={publicKey}
              readOnly={pending || confirmKey !== null}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onValueChange={(value) => {
                setPublicKey(value);
                setProof("");
                setError("");
                setCopyStatus(null);
              }}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              variant="prominent"
              loading={pending}
              disabled={!publicKey.trim()}
            >
              {intl.formatMessage(
                pending ? messages.authorizing : messages.authorize,
              )}
            </Button>
          </div>
          {proof && (
            <>
              <Field
                label={intl.formatMessage(messages.proofLabel)}
                description={intl.formatMessage(messages.proofHint)}
              >
                <Textarea variant="code" readOnly value={proof} rows={4} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => void copy()}>
                  {intl.formatMessage(messages.copyProof)}
                </Button>
              </div>
            </>
          )}
          {copyStatus?.proof === proof && (
            <p role="status" className="text-body-sm text-muted">
              {copyStatus.message}
            </p>
          )}
        </form>
      </SettingsGroup>
      {confirmKey && (
        <AlertDialog
          title={intl.formatMessage(messages.confirmTitle)}
          description={intl.formatMessage(messages.confirmDescription)}
          initialFocus={cancelButton}
          onClose={() => setConfirmKey(null)}
          actions={
            <>
              <Button ref={cancelButton} onClick={() => setConfirmKey(null)}>
                {intl.formatMessage(messages.cancel)}
              </Button>
              <Button
                variant="prominent"
                onClick={() => void authorize(confirmKey)}
              >
                {intl.formatMessage(messages.authorizeKey)}
              </Button>
            </>
          }
        >
          <Field label={intl.formatMessage(messages.npub)}>
            <Textarea
              variant="code"
              readOnly
              value={npubEncode(confirmKey)}
              rows={2}
            />
          </Field>
        </AlertDialog>
      )}
    </div>
  );
}
