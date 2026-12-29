import { OnboardingBack } from "./OnboardingBack";
import { useState } from "react";
import { npubEncode } from "nostr-tools/nip19";
import { publicKeyLabels } from "../../shared/identity/public-key";
import { Button } from "../../shared/design-system/ui/Button";
import { Field } from "../../shared/design-system/ui/Field";
import { Radio, RadioGroup } from "../../shared/design-system/ui/RadioGroup";
import { type Identity, type RecoveryState, recoveryOff } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    section: {
      id: "onboarding.restore.section",
      defaultMessage: "Restore from backup",
    },
    waiting: {
      id: "onboarding.restore.waiting",
      defaultMessage: "Sign in in your browser to find your backups…",
    },
    saving: {
      id: "onboarding.restore.saving",
      defaultMessage: "Saving your identity securely…",
    },
    canceling: {
      id: "onboarding.restore.canceling",
      defaultMessage: "Canceling recovery…",
    },
    someFailedNoMatch: {
      id: "onboarding.restore.someFailedNoMatch",
      defaultMessage:
        "Some of your backups couldn’t be recovered, and the ones that were don’t hold the key linked to this account.",
    },
    noMatch: {
      id: "onboarding.restore.noMatch",
      defaultMessage:
        "None of your backups holds the key linked to this account, so nothing was restored.",
    },
    allFailed: {
      id: "onboarding.restore.allFailed",
      defaultMessage: "Your backups couldn’t be recovered. Try again.",
    },
    none: {
      id: "onboarding.restore.none",
      defaultMessage: "No backups were found for this account.",
    },
    choose: {
      id: "onboarding.restore.choose",
      defaultMessage: "Choose the Colmenis identity to restore on this device.",
    },
    notInBackups: {
      id: "onboarding.restore.notInBackups",
      defaultMessage:
        "Your current identity isn’t in these backups. You can choose a previous identity.",
    },
    unchanged: {
      id: "onboarding.restore.unchanged",
      defaultMessage: "This won’t change the identity linked to your account.",
    },
    someFailed: {
      id: "onboarding.restore.someFailed",
      defaultMessage: "Some backups couldn’t be recovered.",
    },
    identity: {
      id: "onboarding.restore.identity",
      defaultMessage: "Identity to restore",
    },
    current: {
      id: "onboarding.restore.current",
      defaultMessage: "Current identity",
    },
    previous: {
      id: "onboarding.restore.previous",
      defaultMessage: "Previous identity",
    },
    cancel: { id: "onboarding.restore.cancel", defaultMessage: "Cancel" },
    back: { id: "onboarding.restore.back", defaultMessage: "Back" },
    restore: {
      id: "onboarding.restore.restore",
      defaultMessage: "Restore this identity",
    },
    enter: {
      id: "onboarding.restore.enter",
      defaultMessage: "Enter your private key",
    },
    retry: {
      id: "onboarding.restore.retry",
      defaultMessage: "Try recovery again",
    },
  }),
);

/**
 * Recovered backups to restore one from. With `expectedPubkey`, only that key
 * is offered: when no backup holds it, nothing can be restored, and `onImport`
 * offers Enter your private key instead. Try recovery again is offered only
 * where a retry may help, which includes a backup that failed to come back:
 * it may hold the key.
 */
export function RestoreIdentity({
  identity,
  recovery,
  expectedPubkey,
  onImport,
}: {
  identity: Pick<
    Identity,
    "beginRecovery" | "installRecovery" | "cancelRecovery"
  >;
  recovery: RecoveryState;
  /** The hex key linked to the signed-in account, when only it may be restored. */
  expectedPubkey?: string | undefined;
  /** No backup holds `expectedPubkey`: leave recovery for the import page. */
  onImport?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  const [selected, setSelected] = useState<{
    recovery: RecoveryState;
    handle: string;
  }>();
  const recovered = recovery.status === "choosing" ? recovery.candidates : [];
  const candidates =
    expectedPubkey === undefined
      ? recovered
      : recovered.filter((candidate) => candidate.pubkey === expectedPubkey);
  const labels = publicKeyLabels(
    candidates.map((candidate) => candidate.pubkey),
  );
  const current =
    recovery.status === "choosing"
      ? candidates.find(
          (candidate) => candidate.pubkey === recovery.currentPubkey,
        )
      : undefined;
  const handle =
    selected?.recovery === recovery ? selected.handle : current?.handle;
  const mismatched = recovered.length > 0 && candidates.length === 0;
  // A backup that failed to come back may hold the key: a retry may help.
  const failed = recovery.status === "choosing" && recovery.failedCount > 0;
  return (
    <section
      className="flex flex-1 flex-col gap-4"
      aria-label={intl.formatMessage(messages.section)}
    >
      {recovery.status === "waiting" ? (
        <p role="status">{intl.formatMessage(messages.waiting)}</p>
      ) : recovery.status === "saving" ? (
        <p role="status">{intl.formatMessage(messages.saving)}</p>
      ) : recovery.status === "canceling" ? (
        <p role="status">{intl.formatMessage(messages.canceling)}</p>
      ) : recovery.status === "error" ? (
        <p role="alert">{recovery.error}</p>
      ) : mismatched ? (
        <p role="alert">
          {failed
            ? intl.formatMessage(messages.someFailedNoMatch)
            : intl.formatMessage(messages.noMatch)}
        </p>
      ) : candidates.length === 0 ? (
        <p role={recovery.failedCount ? "alert" : "status"}>
          {recovery.failedCount
            ? intl.formatMessage(messages.allFailed)
            : intl.formatMessage(messages.none)}
        </p>
      ) : (
        <>
          <p>
            {current
              ? intl.formatMessage(messages.choose)
              : recovery.currentPubkey
                ? intl.formatMessage(messages.notInBackups)
                : intl.formatMessage(messages.choose)}
          </p>
          <p>{intl.formatMessage(messages.unchanged)}</p>
          {recovery.failedCount > 0 && (
            <p role="status">{intl.formatMessage(messages.someFailed)}</p>
          )}
          <Field
            label={intl.formatMessage(messages.identity)}
            nativeLabel={false}
          >
            <RadioGroup
              aria-label={intl.formatMessage(messages.identity)}
              value={handle ?? null}
              onValueChange={(value) =>
                value && setSelected({ recovery, handle: value })
              }
            >
              {candidates.map((candidate) => (
                <Radio
                  key={candidate.handle}
                  value={candidate.handle}
                  label={labels.get(candidate.pubkey)}
                  description={
                    <>
                      {candidate.pubkey === current?.pubkey
                        ? intl.formatMessage(messages.current)
                        : intl.formatMessage(messages.previous)}
                      <code className="block break-all text-mono">
                        {npubEncode(candidate.pubkey)}
                      </code>
                    </>
                  }
                />
              ))}
            </RadioGroup>
          </Field>
        </>
      )}
      <div data-onboarding-actions="">
        <OnboardingBack
          aria-label={intl.formatMessage(
            recovery.status === "waiting" ? messages.cancel : messages.back,
          )}
          disabled={
            recovery.status === "saving" || recovery.status === "canceling"
          }
          onClick={() => void identity.cancelRecovery()}
        />
        {recovery.status === "choosing" && candidates.length > 0 ? (
          <Button
            size="lg"
            variant="primary"
            disabled={!handle}
            onClick={() => handle && void identity.installRecovery(handle)}
          >
            {intl.formatMessage(messages.restore)}
          </Button>
        ) : mismatched && onImport ? (
          <>
            <Button
              size="lg"
              variant={failed ? "subtle" : "prominent"}
              onClick={onImport}
            >
              {intl.formatMessage(messages.enter)}
            </Button>
            {failed && (
              <Button
                size="lg"
                variant="prominent"
                onClick={() => void identity.beginRecovery()}
              >
                {intl.formatMessage(messages.retry)}
              </Button>
            )}
          </>
        ) : (recovery.status === "error" && !recoveryOff(recovery)) ||
          (recovery.status === "choosing" && recovered.length === 0) ? (
          <Button
            size="lg"
            variant="primary"
            onClick={() => void identity.beginRecovery()}
          >
            {intl.formatMessage(messages.retry)}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
