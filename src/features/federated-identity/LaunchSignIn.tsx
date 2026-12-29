import { formatDate } from "../../i18n/format";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "../../shared/design-system/ui/Button";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import { writeClipboardText } from "../../shared/clipboard";
import {
  launchVisible,
  setLaunchReady,
  subscribeLaunch,
} from "../../app/launch";
import { OnboardingScreen } from "../identity/OnboardingScreen";
import styles from "../identity/IdentitySetup.module.css";
import { recoveryMessage } from "./CommunitySignIn";
import type { FederatedIdentity, SessionSnapshot } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    endsTitle: {
      id: "auth.launch.endsTitle",
      defaultMessage: "Your {name} sign-in ends {ends}",
    },
    orgFallback: {
      id: "auth.launch.orgFallback",
      defaultMessage: "organization",
    },
    finishBrowser: {
      id: "auth.launch.finishBrowser",
      defaultMessage: "Finish signing in in your browser.",
    },
    signInAgainKeep: {
      id: "auth.launch.signInAgainKeep",
      defaultMessage: "Sign in again to keep Colmenis open.",
    },
    cancel: { id: "auth.launch.cancel", defaultMessage: "Cancel" },
    signInAgain: {
      id: "auth.launch.signInAgain",
      defaultMessage: "Sign in again",
    },
    yourOrg: { id: "auth.launch.yourOrg", defaultMessage: "your organization" },
    communitiesOf: {
      id: "auth.launch.communitiesOf",
      defaultMessage:
        "{hasOrg, select, true {{organization}’s communities} other {your organization’s communities}}",
    },
    titleSigningIn: {
      id: "auth.launch.titleSigningIn",
      defaultMessage: "Signing you in to {name}",
    },
    titleStored: {
      id: "auth.launch.titleStored",
      defaultMessage: "Couldn’t open your saved sign-in",
    },
    titleUnreachable: {
      id: "auth.launch.titleUnreachable",
      defaultMessage: "Couldn’t reach {name} sign-in",
    },
    titleEnded: {
      id: "auth.launch.titleEnded",
      defaultMessage: "Sign in to {name} again",
    },
    title: { id: "auth.launch.title", defaultMessage: "Sign in to {name}" },
    descChecking: {
      id: "auth.launch.descChecking",
      defaultMessage: "Checking your sign-in…",
    },
    descSigningIn: {
      id: "auth.launch.descSigningIn",
      defaultMessage:
        "Finish signing in in your browser. Colmenis opens as soon as you’re done.",
    },
    descUnreachable: {
      id: "auth.launch.descUnreachable",
      defaultMessage: "Check your connection, then try again.",
    },
    descEnded: {
      id: "auth.launch.descEnded",
      defaultMessage:
        "Your sign-in has ended. Sign in again to keep using {communities}.",
    },
    descDefault: {
      id: "auth.launch.descDefault",
      defaultMessage:
        "Colmenis uses your {hasOrg, select, true {{organization} } other {}}account to open {communities}.",
    },
    linkCopied: {
      id: "auth.launch.linkCopied",
      defaultMessage: "Sign-in link copied. Paste it into your browser.",
    },
    waiting: {
      id: "auth.launch.waiting",
      defaultMessage: "Waiting for you to finish signing in.",
    },
    openAgain: {
      id: "auth.launch.openAgain",
      defaultMessage: "Open the sign-in page again",
    },
    copyLink: {
      id: "auth.launch.copyLink",
      defaultMessage: "Copy sign-in link",
    },
    retry: { id: "auth.launch.retry", defaultMessage: "Try again" },
    signInWith: {
      id: "auth.launch.signInWith",
      defaultMessage: "Sign in with {organization}",
    },
    signIn: { id: "auth.launch.signIn", defaultMessage: "Sign in" },
    notNow: { id: "auth.launch.notNow", defaultMessage: "Not now" },
  }),
);

/** Failures that mean this desktop has no native session owner at all. */
const NO_HOST = new Set(["desktop-required", "native-unavailable"]);

function needsSignIn(state: SessionSnapshot) {
  return (
    state.status === "signed-out" ||
    state.status === "signing-in" ||
    state.status === "reauthentication-required" ||
    (state.status === "unavailable" && !NO_HOST.has(state.failure ?? ""))
  );
}

/**
 * Builds whose descriptor says `signIn: "at-launch"` sign in to the
 * organization before the app opens, and again whenever the session ends.
 * Other builds render `children` unchanged and sign in on demand.
 */
export function LaunchSignIn({
  identity,
  children,
}: {
  identity: FederatedIdentity;
  children: ReactNode;
}) {
  const state = useSyncExternalStore(
    identity.subscribe,
    identity.snapshot,
    identity.snapshot,
  );
  // Native sends the build's sign-in policy with its first state, and it
  // never changes during a run. Until then nothing renders: the launch mark
  // stays up, and the app mounts once, under the right policy.
  const unknown =
    identity.apiAvailable && state.status === "restoring" && !state.authority;
  const required =
    identity.apiAvailable && state.authority?.signIn === "at-launch";
  // "Not now" lasts until a session is established; a later end asks again.
  const [dismissed, setDismissed] = useState(false);
  // Once asked, the screen stays up while Try again checks the saved sign-in.
  const [asked, setAsked] = useState(false);
  if ((dismissed || asked) && state.status === "signed-in") {
    setDismissed(false);
    setAsked(false);
  }
  const showing =
    required &&
    !dismissed &&
    (needsSignIn(state) || (asked && state.status === "restoring"));
  if (showing && !asked) setAsked(true);
  // The app mounts once, after launch settles, and then stays mounted (covered
  // and inert) under a later sign-in, so drafts, scroll and navigation survive.
  const [opened, setOpened] = useState(false);
  const settled = !showing && state.status !== "restoring";
  if (required && !opened && settled) setOpened(true);

  // Start the browser sign-in only when this screen is why it opens: the
  // first settled state of the run, and a session ending. Never after a
  // cancel, a failure or a sign-out, which leave the choice to the person.
  // Until native reports the attempt, the screen already says it is signing in.
  const previous = useRef<SessionSnapshot["status"] | null>(null);
  const [starting, setStarting] = useState<SessionSnapshot["status"] | null>(
    null,
  );
  if (starting && state.status !== starting) setStarting(null);
  useLayoutEffect(() => {
    const from = previous.current;
    if (state.status === "restoring") return;
    previous.current = state.status;
    if (!required || dismissed) return;
    const launch =
      from === null &&
      (state.status === "signed-out" ||
        state.status === "reauthentication-required");
    const ended =
      from === "signed-in" && state.status === "reauthentication-required";
    if (!launch && !ended) return;
    setStarting(state.status);
    void identity
      .signIn()
      .catch(() => {})
      .finally(() => setStarting(null));
  }, [identity, required, dismissed, state.status]);

  // The launch mark covers the window until something is ready to show.
  useEffect(() => {
    if (showing && launchVisible()) setLaunchReady(true);
  }, [showing]);

  // Return focus to where it was in the app when a session ends mid-run,
  // including the app's portaled dialogs. Layout timing stops listening
  // before the sign-in screen takes focus.
  const focus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (showing) return;
    const remember = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) focus.current = event.target;
    };
    document.addEventListener("focusin", remember);
    return () => document.removeEventListener("focusin", remember);
  }, [showing]);
  useLayoutEffect(() => {
    if (!showing && focus.current?.isConnected) focus.current.focus();
  }, [showing]);

  if (unknown) return null;
  if (!required) return children;
  return (
    <>
      {showing &&
        (opened ? (
          // Mid-run, the app may have dialogs and menus open in portals.
          <TopLayer>
            <SignInScreen
              identity={identity}
              state={state}
              starting={!!starting}
              dismiss={() => setDismissed(true)}
            />
          </TopLayer>
        ) : (
          <SignInScreen
            identity={identity}
            state={state}
            starting={!!starting}
            dismiss={() => setDismissed(true)}
          />
        ))}
      {opened && (
        // Covered rather than `hidden`: display none would drop scroll offsets.
        <div
          className="contents"
          inert={showing}
          style={showing ? { visibility: "hidden" } : undefined}
        >
          {children}
        </div>
      )}
    </>
  );
}

/**
 * In `at-launch` builds, warns while the organization session nears its end
 * and lets the person sign in again without leaving the app. If they don't,
 * LaunchSignIn takes over the window when it ends.
 */
export function SignInEnding({ identity }: { identity: FederatedIdentity }) {
  const state = useSyncExternalStore(
    identity.subscribe,
    identity.snapshot,
    identity.snapshot,
  );
  const intl = activeIntl();
  const [renewing, setRenewing] = useState(false);
  // Only this notice's own attempt, for the session it was made in; the
  // snapshot's failure can come from a community refusing access.
  const [attempt, setAttempt] = useState({ revision: "", failure: "" });
  const failure = attempt.revision === state.revision ? attempt.failure : "";
  if (
    !identity.apiAvailable ||
    state.authority?.signIn !== "at-launch" ||
    state.status !== "signed-in" ||
    !state.expiring ||
    !state.expiresAt
  )
    return null;
  const name =
    state.authority.organization ?? intl.formatMessage(messages.orgFallback);
  const ends = formatDate(new Date(state.expiresAt), {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <ToastNotice
      tone="warning"
      title={intl.formatMessage(messages.endsTitle, { name, ends })}
      description={
        renewing
          ? intl.formatMessage(messages.finishBrowser)
          : failure
            ? recoveryMessage(failure)
            : intl.formatMessage(messages.signInAgainKeep)
      }
    >
      {renewing ? (
        <Button size="sm" onClick={() => void identity.cancelSignIn()}>
          {intl.formatMessage(messages.cancel)}
        </Button>
      ) : (
        <Button
          size="sm"
          onClick={() => {
            const { revision } = state;
            setRenewing(true);
            setAttempt({ revision, failure: "" });
            void identity
              .signIn()
              .catch((error: unknown) =>
                setAttempt({
                  revision,
                  failure:
                    error instanceof Error ? error.message : "sign-in-failed",
                }),
              )
              .finally(() => setRenewing(false));
          }}
        >
          {intl.formatMessage(messages.signInAgain)}
        </Button>
      )}
    </ToastNotice>
  );
}

/**
 * A modal native dialog sits in the browser's top layer, above anything the
 * app has open, and makes the rest of the window inert until it closes. It
 * mounts beside the app root, so a modal the app already had open does not
 * hide it from assistive technology.
 */
function TopLayer({ children }: { children: ReactNode }) {
  // Content mounts once the dialog is open, so its autofocus can land.
  const [shown, setShown] = useState(false);
  const open = useCallback((dialog: HTMLDialogElement | null) => {
    if (!dialog) return;
    // The app's shortcuts listen on the window; keep them from acting behind.
    const contain = (event: KeyboardEvent) => event.stopPropagation();
    dialog.addEventListener("keydown", contain);
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    setShown(true);
    return () => dialog.removeEventListener("keydown", contain);
  }, []);
  return createPortal(
    <dialog
      ref={open}
      aria-labelledby="launch-sign-in-title"
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-auto border-0 bg-transparent p-0 backdrop:bg-transparent"
      // Escape can't dismiss it; the screen offers its own way out.
      onCancel={(event) => event.preventDefault()}
      onClose={(event) => event.currentTarget.showModal?.()}
    >
      {shown && children}
    </dialog>,
    document.body,
  );
}

function SignInScreen({
  identity,
  state,
  starting,
  dismiss,
}: {
  identity: FederatedIdentity;
  state: SessionSnapshot;
  starting: boolean;
  dismiss(): void;
}) {
  const intl = activeIntl();
  const [failure, setFailure] = useState("");
  const [copied, setCopied] = useState(false);
  // At launch the window is inert under the launch mark, where autofocus
  // can't land; focus the primary action once the mark leaves.
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => subscribeLaunch(() => primary.current?.focus()), []);
  const organization = state.authority?.organization ?? null;
  const name = organization ?? intl.formatMessage(messages.yourOrg);
  const communities = intl.formatMessage(messages.communitiesOf, {
    hasOrg: String(!!organization),
    organization: organization ?? "",
  });
  const signingIn = starting || state.status === "signing-in";
  const checking = !signingIn && state.status === "restoring";
  const unreachable = state.status === "unavailable";
  const ended = state.status === "reauthentication-required";
  const stored = unreachable && !!state.failure?.startsWith("storage-");
  // Code-only failures; the description already covers expiry and the network.
  const problem =
    failure ||
    (state.failure &&
    !signingIn &&
    !unreachable &&
    state.failure !== "reauthentication-required"
      ? state.failure
      : "");
  function run(operation: () => Promise<unknown>) {
    setFailure("");
    setCopied(false);
    void operation().catch((error: unknown) =>
      setFailure(error instanceof Error ? error.message : "sign-in-failed"),
    );
  }
  const title =
    signingIn || checking
      ? intl.formatMessage(messages.titleSigningIn, { name })
      : stored
        ? intl.formatMessage(messages.titleStored)
        : unreachable
          ? intl.formatMessage(messages.titleUnreachable, { name })
          : ended
            ? intl.formatMessage(messages.titleEnded, { name })
            : intl.formatMessage(messages.title, { name });
  const description = checking
    ? intl.formatMessage(messages.descChecking)
    : signingIn
      ? intl.formatMessage(messages.descSigningIn)
      : stored
        ? recoveryMessage(state.failure ?? "")
        : unreachable
          ? intl.formatMessage(messages.descUnreachable)
          : ended
            ? intl.formatMessage(messages.descEnded, { communities })
            : intl.formatMessage(messages.descDefault, {
                hasOrg: String(!!organization),
                organization: organization ?? "",
                communities,
              });
  return (
    <OnboardingScreen
      labelledBy="launch-sign-in-title"
      intro={
        <>
          <h1 id="launch-sign-in-title" className="text-heading">
            {title}
          </h1>
          <p className={styles.tagline}>{description}</p>
        </>
      }
    >
      {problem && (
        <p role="alert" className="text-body-sm text-danger">
          {recoveryMessage(problem)}
        </p>
      )}
      {copied && signingIn && (
        <p role="status" className="text-body-sm">
          {intl.formatMessage(messages.linkCopied)}
        </p>
      )}
      {signingIn ? (
        <>
          <p role="status" className="sr-only">
            {intl.formatMessage(messages.waiting)}
          </p>
          <Button
            ref={primary}
            // Reopening passes through signed out; keep focus on the way back.
            autoFocus
            size="lg"
            variant="subtle"
            onClick={() =>
              run(async () => {
                await identity.cancelSignIn();
                await identity.signIn();
              })
            }
          >
            {intl.formatMessage(messages.openAgain)}
          </Button>
          <Button
            size="lg"
            variant="ghost"
            onClick={() =>
              run(async () => {
                try {
                  const link = await identity.signInLink();
                  if (!link) throw new Error();
                  await writeClipboardText(link);
                } catch {
                  throw new Error("sign-in-link-unavailable");
                }
                setCopied(true);
              })
            }
          >
            {intl.formatMessage(messages.copyLink)}
          </Button>
          <Button
            size="lg"
            variant="ghost"
            onClick={() => run(() => identity.cancelSignIn())}
          >
            {intl.formatMessage(messages.cancel)}
          </Button>
        </>
      ) : (
        <>
          <Button
            ref={primary}
            autoFocus
            size="lg"
            variant="prominent"
            // No way out while it checks: the attempt may go on to open
            // the browser.
            loading={checking}
            onClick={() => run(() => identity.signIn())}
          >
            {unreachable || checking
              ? intl.formatMessage(messages.retry)
              : organization
                ? intl.formatMessage(messages.signInWith, { organization })
                : intl.formatMessage(messages.signIn)}
          </Button>
          {!checking && (
            <Button size="lg" variant="ghost" onClick={dismiss}>
              {intl.formatMessage(messages.notNow)}
            </Button>
          )}
        </>
      )}
    </OnboardingScreen>
  );
}
