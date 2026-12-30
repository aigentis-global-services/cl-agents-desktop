import { useEffect, useRef, useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import type { Recovery } from "./builderlab-account";
import { OnboardingBack } from "./OnboardingBack";
import { OnboardingScreen } from "./OnboardingScreen";
import { recoveryOff } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    backupOff: {
      id: "onboarding.keyRestore.backupOff",
      defaultMessage:
        "Backup restoration isn’t available for this account. Enter your private key to continue.",
    },
    partial: {
      id: "onboarding.keyRestore.partial",
      defaultMessage:
        "We couldn’t check all your backups. Try again, or enter your private key if you have a copy.",
    },
    noBackup: {
      id: "onboarding.keyRestore.noBackup",
      defaultMessage:
        "We couldn’t find a key backup in this Builderlab account. If you have a copy of your private key, you can enter it instead.",
    },
    noMatch: {
      id: "onboarding.keyRestore.noMatch",
      defaultMessage:
        "We found backups, but none contains the key linked to your account. Enter your private key to continue.",
    },
    error: {
      id: "onboarding.keyRestore.error",
      defaultMessage: "{error} Or enter your private key if you have a copy.",
    },
    restoring: {
      id: "onboarding.keyRestore.restoring",
      defaultMessage: "Restoring your key…",
    },
    canceling: {
      id: "onboarding.keyRestore.canceling",
      defaultMessage: "Canceling recovery…",
    },
    failedTitle: {
      id: "onboarding.keyRestore.failedTitle",
      defaultMessage: "Couldn’t restore your key",
    },
    title: {
      id: "onboarding.keyRestore.title",
      defaultMessage: "Restore your key",
    },
    signedIn: {
      id: "onboarding.keyRestore.signedIn",
      defaultMessage: "Signed in as {email}",
    },
    browser: {
      id: "onboarding.keyRestore.browser",
      defaultMessage: "Complete sign-in in your browser if prompted.",
    },
    enter: {
      id: "onboarding.keyRestore.enter",
      defaultMessage: "Enter my private key",
    },
    lost: { id: "onboarding.keyRestore.lost", defaultMessage: "I lost my key" },
    retry: { id: "onboarding.keyRestore.retry", defaultMessage: "Try again" },
    cancel: { id: "onboarding.keyRestore.cancel", defaultMessage: "Cancel" },
    back: { id: "onboarding.keyRestore.back", defaultMessage: "Back" },
  }),
);

/** First-run recovery only installs the key linked to the current account. */
export function KeyRestore({
  recovery,
  expectedPubkey,
  email,
  onBack,
  onLost,
  onImport,
  onInstalled,
}: {
  recovery: Recovery;
  expectedPubkey: string;
  email?: string | undefined;
  onBack: () => void;
  onLost?: (() => void) | undefined;
  onImport: () => void;
  onInstalled: () => void;
}) {
  const intl = activeIntl();
  const state = useSyncExternalStore(recovery.subscribe, recovery.snapshot);
  const candidate =
    state?.status === "choosing"
      ? state.candidates.find((item) => item.pubkey === expectedPubkey)
      : undefined;
  const installedHandle = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!candidate || installedHandle.current === candidate.handle) return;
    installedHandle.current = candidate.handle;
    void recovery.installRecovery(candidate.handle).then(onInstalled);
  }, [candidate, recovery, onInstalled]);
  const leave = async (then: () => void) => {
    if (await recovery.cancelRecovery()) then();
  };
  const retry = async () => {
    if (!(await recovery.cancelRecovery())) return;
    installedHandle.current = undefined;
    await recovery.beginRecovery();
  };
  const saving = !!candidate || state?.status === "saving";
  const canceling = state?.status === "canceling";
  const failed =
    state?.status === "error" || (state?.status === "choosing" && !candidate);
  const partial = state?.status === "choosing" && state.failedCount > 0;
  const off = recoveryOff(state);
  const canRetry = !off && (state?.status === "error" || partial);
  const description = off
    ? intl.formatMessage(messages.backupOff)
    : partial
      ? intl.formatMessage(messages.partial)
      : state?.status === "choosing" && !candidate
        ? state.candidates.length === 0
          ? intl.formatMessage(messages.noBackup)
          : intl.formatMessage(messages.noMatch)
        : state?.status === "error"
          ? // Native names the cause: canceled, timed out, offline or a retry.
            intl.formatMessage(messages.error, { error: state.error })
          : saving
            ? intl.formatMessage(messages.restoring)
            : canceling
              ? intl.formatMessage(messages.canceling)
              : intl.formatMessage(messages.restoring);
  return (
    <OnboardingScreen
      labelledBy="welcome-title"
      intro={
        <>
          <h1
            id="welcome-title"
            tabIndex={-1}
            className="text-heading text-standard"
          >
            {intl.formatMessage(failed ? messages.failedTitle : messages.title)}
          </h1>
          {email && (
            <p className="break-words text-body-sm text-subtle">
              {intl.formatMessage(messages.signedIn, { email })}
            </p>
          )}
          <p
            role={failed ? "alert" : "status"}
            className="mt-2 text-body text-subtle"
          >
            {description}
          </p>
          {state?.status === "waiting" && (
            <p className="text-body-sm text-subtle">
              {intl.formatMessage(messages.browser)}
            </p>
          )}
        </>
      }
    >
      {failed && (
        <>
          <Button
            size="lg"
            variant="prominent"
            onClick={() => void leave(onImport)}
          >
            {intl.formatMessage(messages.enter)}
          </Button>
          {onLost && (
            <Button size="lg" onClick={() => void leave(onLost)}>
              {intl.formatMessage(messages.lost)}
            </Button>
          )}
          {canRetry && (
            <Button size="lg" variant="ghost" onClick={() => void retry()}>
              {intl.formatMessage(messages.retry)}
            </Button>
          )}
        </>
      )}
      <div data-onboarding-actions="">
        <OnboardingBack
          aria-label={intl.formatMessage(
            !failed && !saving ? messages.cancel : messages.back,
          )}
          disabled={saving || canceling}
          onClick={() => void leave(onBack)}
        />
      </div>
    </OnboardingScreen>
  );
}
