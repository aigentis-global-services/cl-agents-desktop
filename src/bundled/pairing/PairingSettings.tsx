import { useActiveLocale } from "../../i18n/locale";
import { isTauri } from "@tauri-apps/api/core";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CheckIcon as Check,
  CircleNotchIcon as LoaderCircle,
} from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { Input } from "../../shared/design-system/ui/Input";
import type { CommunityReader } from "../../features/communities/service";
export type PairingSettingsProps = {
  communities: CommunityReader;
  active(): boolean;
};
import {
  communityDestination,
  relayOrigin,
} from "../../features/communities/destination";
import {
  createPairingClient,
  nativePairing,
  pairingAvailable,
  type PairingNative,
} from "../../features/pairing/client";
import { writeClipboardText } from "../../shared/clipboard";
import { QrCode } from "../../shared/QrCode";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    pairingMismatch: {
      id: "pairing.mismatch",
      defaultMessage:
        "Your saved Colmenis account doesn’t match this account. Open the matching account before pairing.",
    },
    pairingBadAddress: {
      id: "pairing.badAddress",
      defaultMessage: "Enter your community’s https:// or wss:// address.",
    },
    pairingVerificationInstructions: {
      id: "pairing.verificationInstructions",
      defaultMessage:
        "If your phone asks for a code, enter these digits and finish confirming on your phone. If it shows a code, check that the digits match. Then choose Codes match here to send your Colmenis identity.",
    },
    pairingStepScan: { id: "pairing.stepScan", defaultMessage: "Scan QR code" },
    pairingStepScanDetail: {
      id: "pairing.stepScanDetail",
      defaultMessage:
        "Open Colmenis on your phone and choose Add community to scan the code shown here.",
    },
    pairingStepVerify: {
      id: "pairing.stepVerify",
      defaultMessage: "Verify the code on your phone",
    },
    pairingPaired: { id: "pairing.paired", defaultMessage: "Paired" },
    pairingPairYourApp: {
      id: "pairing.pairYourApp",
      defaultMessage: "Pair your mobile app",
    },
    pairingSentDetail: {
      id: "pairing.sentDetail",
      defaultMessage:
        "Your account was sent. Check that it’s signed in on your phone.",
    },
    pairingConnectDetail: {
      id: "pairing.connectDetail",
      defaultMessage: "Your mobile app will connect after you verify the code.",
    },
    pairingTitle: { id: "pairing.title", defaultMessage: "Pair mobile" },
    pairingIntro: {
      id: "pairing.intro",
      defaultMessage:
        "Connect the Colmenis mobile app to this community. Pairing is secured with end-to-end encryption and a verification code.",
    },
    pairingCopyFailed: {
      id: "pairing.copyFailed",
      defaultMessage: "Couldn’t copy the pairing code.",
    },
    pairingCopiedCode: {
      id: "pairing.copiedCode",
      defaultMessage: "Pairing code copied.",
    },
    pairingVerificationAnnounce: {
      id: "pairing.verificationAnnounce",
      defaultMessage: "Verification code {digits}. {instructions}",
    },
    pairingPhonePaired: {
      id: "pairing.phonePaired",
      defaultMessage: "Your phone is paired.",
    },
    pairingDevBroker: {
      id: "pairing.devBroker",
      defaultMessage:
        "Pairing uses this app’s native identity and is unavailable with the development broker. Restart with COLMENIS_DEV_VIEWER empty to use native sign-in.",
    },
    pairingOpenDesktop: {
      id: "pairing.openDesktop",
      defaultMessage: "Open the Colmenis desktop app to pair your phone.",
    },
    pairingOpening: {
      id: "pairing.opening",
      defaultMessage: "Opening your account…",
    },
    pairingUseExisting: {
      id: "pairing.useExisting",
      defaultMessage: "Use existing Colmenis account",
    },
    pairingCommunityAddress: {
      id: "pairing.communityAddress",
      defaultMessage: "Community address",
    },
    pairingTryAgain: { id: "pairing.tryAgain", defaultMessage: "Try again" },
    pairingCreating: {
      id: "pairing.creating",
      defaultMessage: "Creating pairing code…",
    },
    pairingQrAlt: {
      id: "pairing.qrAlt",
      defaultMessage: "Scan this QR code with Colmenis on your phone",
    },
    pairingVerifyHeading: {
      id: "pairing.verifyHeading",
      defaultMessage: "Verify the code on your phone",
    },
    pairingPairingCode: {
      id: "pairing.pairingCode",
      defaultMessage: "Pairing code",
    },
    pairingCodesMatch: {
      id: "pairing.codesMatch",
      defaultMessage: "Codes match",
    },
    pairingCancel: { id: "pairing.cancel", defaultMessage: "Cancel" },
    pairingCancelling: {
      id: "pairing.cancelling",
      defaultMessage: "Cancelling pairing…",
    },
    pairingCancelled: {
      id: "pairing.cancelled",
      defaultMessage: "Pairing was canceled.",
    },
    pairingFinishing: {
      id: "pairing.finishing",
      defaultMessage: "Finishing pairing on your phone…",
    },
    pairingCheckPhone: {
      id: "pairing.checkPhone",
      defaultMessage: "Check your phone",
    },
    pairingUncertain: {
      id: "pairing.uncertain",
      defaultMessage:
        "The account was sent, but your phone hasn’t confirmed. It may already be paired.",
    },
    pairingStartNew: {
      id: "pairing.startNew",
      defaultMessage: "Start a new pairing",
    },
    pairingPhonePairedTitle: {
      id: "pairing.phonePairedTitle",
      defaultMessage: "Phone paired",
    },
    pairingPairAnother: {
      id: "pairing.pairAnother",
      defaultMessage: "Pair another phone",
    },
    pairingCopyCode: {
      id: "pairing.copyCode",
      defaultMessage: "Copy pairing code",
    },
    pairingCopyRetry: {
      id: "pairing.copyRetry",
      defaultMessage: "Couldn’t copy. Try again",
    },
    pairingCopied: { id: "pairing.copied", defaultMessage: "Copied" },
    pairingStepsLabel: {
      id: "pairing.stepsLabel",
      defaultMessage: "Pairing steps",
    },
    pairingStepComplete: {
      id: "pairing.stepComplete",
      defaultMessage: ", complete",
    },
  }),
);

export function PairingSettings({
  communities,
  active,
  native = nativePairing,
  available = pairingAvailable(),
}: PairingSettingsProps & { native?: PairingNative; available?: boolean }) {
  useActiveLocale();
  const intl = activeIntl();
  const client = useSyncExternalStore(
    communities.subscribe,
    communities.snapshot,
  );
  const pairing = useMemo(() => createPairingClient(native), [native]);
  const state = useSyncExternalStore(pairing.subscribe, pairing.snapshot);
  const [account, setAccount] = useState<string>();
  const [manualOrigin, setManualOrigin] = useState<string>();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState<{ uri: string; failed: boolean }>();
  const [relay, setRelay] = useState(() =>
    client.selected ? communityDestination(client.selected).url : "",
  );
  const lifetime = useRef(0);
  useEffect(() => {
    lifetime.current++;
    return () => {
      lifetime.current++;
      void pairing.cancel(true);
    };
  }, [pairing]);
  // Changing accounts/communities invalidates the pairing being displayed.
  useEffect(() => {
    lifetime.current++;
    setReading(false);
    setManualOrigin(undefined);
    setAccount(client.viewer);
    setRelay(client.selected ? communityDestination(client.selected).url : "");
    return () => {
      void pairing.cancel(true);
    };
  }, [client.viewer, client.selected, pairing]);
  const busy = [
    "connecting",
    "qr",
    "code",
    "transferring",
    "cancelling",
  ].includes(state.phase);
  async function prepare() {
    const attempt = lifetime.current;
    setError(undefined);
    setReading(true);
    try {
      const viewer = await native.account();
      if (attempt !== lifetime.current) return;
      if (client.viewer && viewer !== client.viewer)
        throw new Error(intl.formatMessage(messages.pairingMismatch));
      setAccount(viewer);
    } catch (error) {
      if (attempt === lifetime.current) setError(String(error));
    } finally {
      if (attempt === lifetime.current) setReading(false);
    }
  }
  async function copy(uri: string) {
    try {
      await writeClipboardText(uri);
      setCopied({ uri, failed: false });
    } catch {
      setCopied({ uri, failed: true });
    }
  }
  function start() {
    setError(undefined);
    try {
      if (!account || !active()) return;
      const origin = relayOrigin(relay);
      if (!client.selected) setManualOrigin(origin);
      void pairing.start(account, origin);
    } catch {
      setError(intl.formatMessage(messages.pairingBadAddress));
    }
  }
  useEffect(() => {
    if (
      !available ||
      !account ||
      (!client.selected && !manualOrigin) ||
      !active() ||
      (client.viewer && account !== client.viewer) ||
      (client.selected &&
        relay !== communityDestination(client.selected).url) ||
      !["idle", "expired"].includes(state.phase)
    )
      return;
    const origin = client.selected ? relayOrigin(relay) : manualOrigin;
    if (origin) void pairing.start(account, origin);
  }, [
    available,
    account,
    client.viewer,
    client.selected,
    manualOrigin,
    active,
    relay,
    state.phase,
    pairing,
  ]);
  const scanned = ["code", "transferring", "complete", "uncertain"].includes(
    state.phase,
  );
  const confirmed = ["transferring", "complete"].includes(state.phase);
  const done = state.phase === "complete";
  const verificationInstructions = intl.formatMessage(
    messages.pairingVerificationInstructions,
  );
  const steps = [
    {
      id: "scan",
      title: intl.formatMessage(messages.pairingStepScan),
      detail: intl.formatMessage(messages.pairingStepScanDetail),
      complete: scanned,
    },
    {
      id: "verify",
      title: intl.formatMessage(messages.pairingStepVerify),
      detail: verificationInstructions,
      complete: confirmed,
    },
    {
      id: "finish",
      title: done
        ? intl.formatMessage(messages.pairingPaired)
        : intl.formatMessage(messages.pairingPairYourApp),
      detail: done
        ? intl.formatMessage(messages.pairingSentDetail)
        : intl.formatMessage(messages.pairingConnectDetail),
      complete: done,
    },
  ];
  return (
    <section aria-labelledby="pair-mobile-title" className="min-w-0">
      <h2 id="pair-mobile-title" className="mt-0 mb-2 text-label">
        {intl.formatMessage(messages.pairingTitle)}
      </h2>
      <p className="mt-0 mb-6 text-body-sm text-muted">
        {intl.formatMessage(messages.pairingIntro)}
      </p>
      <div className="w-full [container-type:inline-size]">
        <p aria-live="polite" className="sr-only">
          {state.phase === "qr" && copied?.uri === state.uri
            ? copied.failed
              ? intl.formatMessage(messages.pairingCopyFailed)
              : intl.formatMessage(messages.pairingCopiedCode)
            : state.phase === "code"
              ? intl.formatMessage(messages.pairingVerificationAnnounce, {
                  digits: state.code.split("").join(" "),
                  instructions: verificationInstructions,
                })
              : done
                ? intl.formatMessage(messages.pairingPhonePaired)
                : ""}
        </p>
        <div className="flex flex-col items-stretch gap-6 p-6 [@container(min-width:46rem)]:flex-row [@container(min-width:46rem)]:gap-6 [@container(min-width:46rem)]:p-12">
          <div className="flex w-64 max-w-full shrink-0 flex-col gap-3 self-center [@container(min-width:46rem)]:self-start">
            <div className="flex h-64 w-full flex-col items-center justify-center gap-4 overflow-auto text-center">
              {!available ? (
                <p role="status" className="text-body-sm text-muted">
                  {isTauri()
                    ? intl.formatMessage(messages.pairingDevBroker)
                    : intl.formatMessage(messages.pairingOpenDesktop)}
                </p>
              ) : (
                <>
                  {!busy &&
                    !done &&
                    state.phase !== "uncertain" &&
                    (!account ? (
                      <Button disabled={reading} onClick={() => void prepare()}>
                        {reading
                          ? intl.formatMessage(messages.pairingOpening)
                          : intl.formatMessage(messages.pairingUseExisting)}
                      </Button>
                    ) : (
                      <>
                        {!client.selected && (
                          <div className="flex w-full flex-col gap-2 text-left">
                            <label
                              htmlFor="pair-community"
                              className="text-label-sm"
                            >
                              {intl.formatMessage(
                                messages.pairingCommunityAddress,
                              )}
                            </label>
                            <Input
                              id="pair-community"
                              value={relay}
                              placeholder="https://your-community.example"
                              onChange={(e) => setRelay(e.target.value)}
                              onBlur={() => {
                                if (relay.trim()) start();
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && relay.trim()) start();
                              }}
                              autoComplete="off"
                              spellCheck={false}
                            />
                          </div>
                        )}
                        {["error", "cancelled"].includes(state.phase) && (
                          <Button variant="prominent" onClick={start}>
                            {intl.formatMessage(messages.pairingTryAgain)}
                          </Button>
                        )}
                      </>
                    ))}
                  {state.phase === "connecting" && (
                    <div
                      role="status"
                      className="flex flex-col items-center gap-3 text-body-sm text-muted"
                    >
                      <LoaderCircle
                        aria-hidden="true"
                        size={24}
                        className="motion-safe:animate-spin"
                      />
                      {intl.formatMessage(messages.pairingCreating)}
                    </div>
                  )}
                  {state.phase === "qr" && (
                    <QrCode
                      svg={state.svg}
                      alt={intl.formatMessage(messages.pairingQrAlt)}
                    />
                  )}
                  {state.phase === "code" && (
                    <div className="flex min-h-64 w-full flex-col justify-between gap-6">
                      <h3 className="m-0 text-label">
                        {intl.formatMessage(messages.pairingVerifyHeading)}
                      </h3>
                      <fieldset className="m-0 w-full whitespace-nowrap rounded-xl border border-shell-edge bg-surface px-4 py-4">
                        <legend className="sr-only">
                          {intl.formatMessage(messages.pairingPairingCode)}
                        </legend>
                        <span className="sr-only">
                          {state.code.split("").join(" ")}
                        </span>
                        <span
                          aria-hidden="true"
                          className="font-mono text-title font-semibold tracking-widest"
                        >
                          {state.code.slice(0, 3)} {state.code.slice(3)}
                        </span>
                      </fieldset>
                      <div className="flex flex-col gap-2">
                        <Button
                          variant="prominent"
                          onClick={() => void pairing.confirm()}
                        >
                          {intl.formatMessage(messages.pairingCodesMatch)}
                        </Button>
                        <Button onClick={() => void pairing.deny()}>
                          {intl.formatMessage(messages.pairingCancel)}
                        </Button>
                      </div>
                    </div>
                  )}
                  {state.phase === "cancelling" && (
                    <p role="status" className="text-body-sm text-muted">
                      {intl.formatMessage(messages.pairingCancelling)}
                    </p>
                  )}
                  {state.phase === "cancelled" && (
                    <p role="status" className="text-body-sm text-muted">
                      {intl.formatMessage(messages.pairingCancelled)}
                    </p>
                  )}
                  {state.phase === "transferring" && (
                    <div
                      role="status"
                      className="flex flex-col items-center gap-3 text-body-sm text-muted"
                    >
                      <LoaderCircle
                        aria-hidden="true"
                        size={24}
                        className="motion-safe:animate-spin"
                      />
                      {intl.formatMessage(messages.pairingFinishing)}
                    </div>
                  )}
                  {state.phase === "uncertain" && (
                    <div
                      role="status"
                      className="flex flex-col items-center gap-3"
                    >
                      <h3 className="m-0 text-label">
                        {intl.formatMessage(messages.pairingCheckPhone)}
                      </h3>
                      <p className="m-0 text-body-sm text-muted">
                        {intl.formatMessage(messages.pairingUncertain)}
                      </p>
                      <Button onClick={start}>
                        {intl.formatMessage(messages.pairingStartNew)}
                      </Button>
                    </div>
                  )}
                  {done && (
                    <div
                      role="status"
                      className="flex flex-col items-center gap-3"
                    >
                      <Check
                        aria-hidden="true"
                        size={40}
                        className="text-success"
                      />
                      <h3 className="m-0 text-label">
                        {intl.formatMessage(messages.pairingPhonePairedTitle)}
                      </h3>
                      <Button onClick={start}>
                        {intl.formatMessage(messages.pairingPairAnother)}
                      </Button>
                    </div>
                  )}
                  {(error || state.phase === "error") && (
                    <div className="flex flex-col items-center gap-3">
                      <p role="alert" className="m-0 text-body-sm text-danger">
                        {error ??
                          (state.phase === "error" ? state.message : "")}
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
            {available && (
              // Reserve the slot in every phase so the steps never shift.
              <div className="flex min-h-10 flex-col">
                {state.phase === "qr" && (
                  <Button onClick={() => void copy(state.uri)}>
                    {copied?.uri !== state.uri
                      ? intl.formatMessage(messages.pairingCopyCode)
                      : copied.failed
                        ? intl.formatMessage(messages.pairingCopyRetry)
                        : intl.formatMessage(messages.pairingCopied)}
                  </Button>
                )}
              </div>
            )}
          </div>
          <ol
            aria-label={intl.formatMessage(messages.pairingStepsLabel)}
            className="m-0 grid w-full min-w-0 flex-1 auto-rows-fr list-none self-center gap-3 p-0"
          >
            {steps.map((step, index) => (
              <li
                key={step.id}
                className="flex min-h-24 min-w-0 items-start gap-4"
              >
                <span
                  aria-hidden="true"
                  className={`flex size-12 shrink-0 items-center justify-center rounded-full text-label ${step.complete ? "bg-affordance-success text-success" : "bg-affordance-subtle text-primary"}`}
                >
                  {step.complete ? <Check size={24} /> : index + 1}
                </span>
                <div className="min-w-0">
                  <p className="m-0 text-label">
                    {step.title}
                    <span className="sr-only">
                      {step.complete
                        ? intl.formatMessage(messages.pairingStepComplete)
                        : ""}
                    </span>
                  </p>
                  <p className="mt-1 mb-0 text-body-sm text-muted">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
