import { OnboardingBack } from "./OnboardingBack";
import { richMessage } from "./rich-message";
import { useId, useRef, useState } from "react";
import { npubEncode } from "nostr-tools/nip19";
import { useFileDrop } from "../messages/use-file-drop";
import { Button } from "../../shared/design-system/ui/Button";
import { Field } from "../../shared/design-system/ui/Field";
import { EyeIcon, EyeSlashIcon } from "../../shared/design-system/icons";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { InputGroup } from "../../shared/design-system/ui/InputGroup";
import { Input } from "../../shared/design-system/ui/Input";
import styles from "./IdentitySetup.module.css";
import { classifyKeyImport, readKeyFile } from "./key-import";
import { OnboardingScreen } from "./OnboardingScreen";
import { SetupProgress } from "./SetupProgress";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    readFail: {
      id: "onboarding.keyImport.readFail",
      defaultMessage: "Couldn’t read that file.",
    },
    importFail: {
      id: "onboarding.keyImport.importFail",
      defaultMessage: "Couldn’t import this key.",
    },
    mismatch: {
      id: "onboarding.keyImport.mismatch",
      defaultMessage:
        "That isn’t the key linked to this account. It expects {key} (the key on your other device).",
    },
    encrypted: {
      id: "onboarding.keyImport.encrypted",
      defaultMessage:
        "Password-protected backups aren’t supported here yet. Paste the nsec1 key itself.",
    },
    invalid: {
      id: "onboarding.keyImport.invalid",
      defaultMessage:
        "That doesn’t look like a valid nsec. Paste an nsec1 key.",
    },
    importing: {
      id: "onboarding.keyImport.importing",
      defaultMessage: "Importing your key…",
    },
    title: {
      id: "onboarding.keyImport.title",
      defaultMessage: "Enter your private key",
    },
    intro: {
      id: "onboarding.keyImport.intro",
      defaultMessage:
        "Paste your private key to sign in to Colmenis. You can also select or drop a text file with your key.",
    },
    sync: {
      id: "onboarding.keyImport.sync",
      defaultMessage:
        "Colmenis will automatically sync this key with your Builderlab account{kept, select, kept { unless you chose to manage it yourself} other {}}. Block can use that copy to restore your identity, including anywhere else you use it.",
    },
    label: {
      id: "onboarding.keyImport.label",
      defaultMessage: "Private key (nsec)",
    },
    publicIdentity: {
      id: "onboarding.keyImport.publicIdentity",
      defaultMessage: "Public identity: {npub}",
    },
    hide: {
      id: "onboarding.keyImport.hide",
      defaultMessage: "Hide private key",
    },
    reveal: {
      id: "onboarding.keyImport.reveal",
      defaultMessage: "Reveal private key",
    },
    browse: { id: "onboarding.keyImport.browse", defaultMessage: "Browse" },
    drop: {
      id: "onboarding.keyImport.drop",
      defaultMessage: "Drop to use this file.",
    },
    lost: { id: "onboarding.keyImport.lost", defaultMessage: "I lost my key" },
    file: { id: "onboarding.keyImport.file", defaultMessage: "Key file" },
    submit: {
      id: "onboarding.keyImport.submit",
      defaultMessage: "Continue with this key",
    },
  }),
);

/** The key format shown as a hint; a protocol identifier, not text. */
const NSEC_PLACEHOLDER = "nsec1…";

/**
 * Pause for a key the user already has: paste or type an `nsec1…` key, or
 * drop or choose a small text file holding one. Valid input previews the
 * npub; Continue hands the nsec to native import. The key exists only in this
 * component's state and is never logged or stored, so leaving the page
 * discards it. While import runs the form gives way to the progress page on
 * the same screen but stays mounted, so a native refusal returns to it with
 * the typed key kept.
 * With `expectedPubkey`, only that key continues: any other valid nsec is
 * refused under the field.
 */
export function KeyImport({
  expectedPubkey,
  automaticBackup = false,
  onBack,
  onLost,
  onImport,
}: {
  /** The hex key linked to the signed-in account, when the lane has one. */
  expectedPubkey?: string | undefined;
  /** `kept`: the account holds the key's backup, so a saved opt-out stands. */
  automaticBackup?: boolean | "kept";
  onBack: () => void;
  onLost?: (() => void) | undefined;
  /** Rejects with the native refusal, shown under the field. */
  onImport: (nsec: string) => Promise<void>;
}) {
  const intl = activeIntl();
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  const form = useRef<HTMLFormElement>(null);
  const formId = useId();
  const picker = useRef<HTMLInputElement>(null);
  const input = classifyKeyImport(text);
  const expected =
    expectedPubkey === undefined ? undefined : npubEncode(expectedPubkey);
  const mismatch =
    input.kind === "nsec" && expected !== undefined && input.npub !== expected;
  const ready = input.kind === "nsec" && !mismatch;
  const change = (next: string) => {
    setText(next);
    setFailure(undefined);
  };
  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      change(await readKeyFile(file));
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : intl.formatMessage(messages.readFail),
      );
    }
  };
  // The whole form is the drop target; the hook rebinds when the form returns.
  const dragging = useFileDrop(form, !busy, (files) => void fromFile(files[0]));
  const submit = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try {
      await onImport(input.nsec);
    } catch (error) {
      setFailure(
        error instanceof Error
          ? error.message
          : intl.formatMessage(messages.importFail),
      );
    } finally {
      setBusy(false);
    }
  };
  const message =
    failure ??
    (mismatch
      ? richMessage(intl, messages.mismatch, {
          key: (
            <code className="select-text break-all font-mono text-mono">
              {expected}
            </code>
          ),
        })
      : input.kind === "encrypted"
        ? intl.formatMessage(messages.encrypted)
        : input.kind === "invalid"
          ? intl.formatMessage(messages.invalid)
          : undefined);
  return (
    <OnboardingScreen
      labelledBy="welcome-title"
      intro={
        busy ? (
          <div className={`${styles.importContent} items-center`}>
            <SetupProgress label={intl.formatMessage(messages.importing)} />
          </div>
        ) : (
          <>
            {/* The onboarding import layout: the actions below submit through `form`. */}
            <form
              ref={form}
              id={formId}
              className={styles.importContent}
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <h1
                id="welcome-title"
                tabIndex={-1}
                className="text-heading text-standard"
              >
                {intl.formatMessage(messages.title)}
              </h1>
              <p className="text-body text-subtle">
                {intl.formatMessage(messages.intro)}
              </p>
              {automaticBackup && (
                <p className="text-body-sm text-subtle">
                  {intl.formatMessage(messages.sync, {
                    kept: automaticBackup === "kept" ? "kept" : "other",
                  })}
                </p>
              )}
              <div className={styles.importForm}>
                <Field
                  label={intl.formatMessage(messages.label)}
                  error={message}
                  description={
                    input.kind === "nsec" &&
                    richMessage(intl, messages.publicIdentity, {
                      npub: (
                        <code className="select-text break-all font-mono text-mono">
                          {input.npub}
                        </code>
                      ),
                    })
                  }
                >
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <InputGroup
                        trailing={
                          <IconButton
                            type="button"
                            aria-label={intl.formatMessage(
                              revealed ? messages.hide : messages.reveal,
                            )}
                            icon={revealed ? <EyeSlashIcon /> : <EyeIcon />}
                            onClick={() => setRevealed(!revealed)}
                          />
                        }
                      >
                        <Input
                          type={revealed ? "text" : "password"}
                          autoComplete="off"
                          autoCorrect="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          placeholder={NSEC_PLACEHOLDER}
                          value={text}
                          onValueChange={change}
                          autoFocus
                        />
                      </InputGroup>
                    </div>
                    <div className="shrink-0">
                      <Button
                        type="button"
                        size="md"
                        onClick={() => picker.current?.click()}
                      >
                        {intl.formatMessage(messages.browse)}
                      </Button>
                    </div>
                  </div>
                </Field>
                {dragging && (
                  <p className="m-0 text-body-sm text-subtle">
                    {intl.formatMessage(messages.drop)}
                  </p>
                )}
              </div>
              {onLost && (
                <div className="flex justify-start">
                  <Button variant="link" onClick={onLost}>
                    {intl.formatMessage(messages.lost)}
                  </Button>
                </div>
              )}
            </form>
            {/* Outside the form, so the key is its only field and Enter submits. */}
            <input
              ref={picker}
              type="file"
              className="sr-only"
              tabIndex={-1}
              aria-label={intl.formatMessage(messages.file)}
              accept=".txt,.key,text/plain"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                void fromFile(file);
              }}
            />
          </>
        )
      }
    >
      {!busy && (
        <>
          <Button
            type="submit"
            form={formId}
            size="lg"
            variant="prominent"
            disabled={!ready}
          >
            {intl.formatMessage(messages.submit)}
          </Button>
          <OnboardingBack type="button" onClick={onBack} />
        </>
      )}
    </OnboardingScreen>
  );
}
