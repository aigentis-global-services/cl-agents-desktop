import { formatList } from "../../i18n/format";
import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { FederatedIdentity, SessionSnapshot } from "./service";
import type { Membership } from "../communities/service";
import { communityDestination } from "../communities/destination";
import { serverName, useSignInCommunities } from "./community-servers";
import { Button } from "../../shared/design-system/ui/Button";
import { ToastNotice } from "../../shared/design-system/ui/Toast";
import type { CommunityRefusal } from "../relay/http-admission";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    timedOut: {
      id: "auth.signIn.timedOut",
      defaultMessage: "Sign-in timed out. Try again.",
    },
    storageBusy: {
      id: "auth.signIn.storageBusy",
      defaultMessage:
        "Secure storage is busy. Close another Colmenis instance and try again.",
    },
    storageCorrupt: {
      id: "auth.signIn.storageCorrupt",
      defaultMessage:
        "Colmenis can’t read its saved sign-in for this server, and signing in again may not replace it. If this keeps happening, contact support.",
    },
    storageAccess: {
      id: "auth.signIn.storageAccess",
      defaultMessage:
        "Sign-in could not access secure storage. Check your system’s credential permissions and try again.",
    },
    accessDenied: {
      id: "auth.signIn.accessDenied",
      defaultMessage:
        "Your account doesn’t have access. Contact your administrator.",
    },
    canceled: {
      id: "auth.signIn.canceled",
      defaultMessage: "Sign-in was canceled. Sign in when you’re ready.",
    },
    linkUnavailable: {
      id: "auth.signIn.linkUnavailable",
      defaultMessage: "Couldn’t copy the sign-in link. Try again.",
    },
    expired: {
      id: "auth.signIn.expired",
      defaultMessage: "Your sign-in has expired. Sign in again to continue.",
    },
    unfinished: {
      id: "auth.signIn.unfinished",
      defaultMessage: "Sign-in did not finish. Try again.",
    },
    clockHint: {
      id: "auth.signIn.clockHint",
      defaultMessage:
        "Your computer’s clock looks about {minutes, plural, one {# minute} other {# minutes}} off, which can cause this. Check your date and time settings.",
    },
    mismatch: {
      id: "auth.signIn.mismatch",
      defaultMessage:
        "This account is linked to a different Colmenis identity. Keep this key until you have reviewed the identity link.",
    },
    noAccess: {
      id: "auth.signIn.noAccess",
      defaultMessage:
        "Your account does not have access to this community. Contact its administrator.",
    },
    clockSkew: {
      id: "auth.signIn.clockSkew",
      defaultMessage:
        "Your computer’s date and time look wrong. Check them in System Settings, then try again.",
    },
    issuerRefused: {
      id: "auth.signIn.issuerRefused",
      defaultMessage:
        "Colmenis couldn’t confirm your organization sign-in for this community. {asksAgain, select, true {Try again.} other {Restart Colmenis to try again.}} If it keeps happening, contact your administrator.",
    },
    requires: {
      id: "auth.signIn.requires",
      defaultMessage: "This community requires {server} sign-in.",
    },
    unavailable: {
      id: "auth.signIn.unavailable",
      defaultMessage: "Sign-in unavailable",
    },
    cancelSignIn: {
      id: "auth.signIn.cancelSignIn",
      defaultMessage: "Cancel sign-in",
    },
    signInWith: {
      id: "auth.signIn.signInWith",
      defaultMessage: "Sign in with {server}",
    },
    alsoUses: {
      id: "auth.signIn.alsoUses",
      defaultMessage:
        "{names} also {count, plural, one {uses} other {use}} this account. Switching may change your access there.",
    },
    yourOrgAccount: {
      id: "auth.signIn.yourOrgAccount",
      defaultMessage: "your organization account",
    },
    linkedElsewhere: {
      id: "auth.signIn.linkedElsewhere",
      defaultMessage:
        "Your {server} account (signed in as {account}) is linked to a different Colmenis identity. Keep this key until you have reviewed the link at {host}, or switch to another {server} account.",
    },
    notAccepted: {
      id: "auth.signIn.notAccepted",
      defaultMessage:
        "This community didn’t accept your {server} account (signed in as {account}).",
    },
    switchAccount: {
      id: "auth.signIn.switchAccount",
      defaultMessage: "Switch account",
    },
    notNow: { id: "auth.signIn.notNow", defaultMessage: "Not now" },
    switchFailed: {
      id: "auth.signIn.switchFailed",
      defaultMessage: "Couldn’t switch your {server} account. {reason}",
    },
    signIn: { id: "auth.signIn.signIn", defaultMessage: "Sign in" },
    retry: { id: "auth.signIn.retry", defaultMessage: "Try again" },
    switching: {
      id: "auth.signIn.switching",
      defaultMessage: "Switching your {server} account…",
    },
    noAccessTitle: {
      id: "auth.signIn.noAccessTitle",
      defaultMessage: "You don’t have access to this community",
    },
    signInTitle: {
      id: "auth.signIn.signInTitle",
      defaultMessage: "Sign in to open this community",
    },
    checkAgain: { id: "auth.signIn.checkAgain", defaultMessage: "Check again" },
    unsupportedTitle: {
      id: "auth.signIn.unsupportedTitle",
      defaultMessage:
        "This community needs a sign-in Colmenis doesn’t support yet",
    },
    unsupportedHint: {
      id: "auth.signIn.unsupportedHint",
      defaultMessage:
        "Ask the community’s admin which Colmenis version or server to use.",
    },
    addYou: {
      id: "auth.signIn.addYou",
      defaultMessage: "Ask the community’s admin to add you.",
    },
    signInAgain: {
      id: "auth.signIn.signInAgain",
      defaultMessage: "Sign in again",
    },
    needsSignIn: {
      id: "auth.signIn.needsSignIn",
      defaultMessage: "This community needs your {server} sign-in.",
    },
    didntAccept: {
      id: "auth.signIn.didntAccept",
      defaultMessage:
        "This community didn’t accept {hasEmail, select, true {{email}} other {your {server} account}}.",
    },
  }),
);

/** Native's rejection when the browser step outlasts its wait (`oauth_callback::TIMED_OUT`). */
export const SIGN_IN_TIMED_OUT = "Sign-in timed out. Try again.";

/** The timeout text in the UI language. */
const timedOutMessage = () => activeIntl().formatMessage(messages.timedOut);

/** Whether `error` is the sign-in timeout, native's English text or the UI's. */
export const isSignInTimedOut = (error: string | undefined) =>
  error === SIGN_IN_TIMED_OUT || error === timedOutMessage();

export function recoveryMessage(code: string) {
  const intl = activeIntl();
  if (code === "sign-in-timed-out") return timedOutMessage();
  if (code === "storage-busy") return intl.formatMessage(messages.storageBusy);
  // A record native can't decode, or (on Linux) duplicate keyring items: no
  // sign-in can compare and replace it. Sign out of Colmenis deletes a damaged
  // record without reading it, but not duplicates, so it isn't offered here.
  if (code === "storage-corrupt")
    return intl.formatMessage(messages.storageCorrupt);
  if (code.startsWith("storage-"))
    return intl.formatMessage(messages.storageAccess);
  if (code === "access-denied")
    return intl.formatMessage(messages.accessDenied);
  if (code === "sign-in-canceled") return intl.formatMessage(messages.canceled);
  if (code === "sign-in-link-unavailable")
    return intl.formatMessage(messages.linkUnavailable);
  if (code === "reauthentication-required")
    return intl.formatMessage(messages.expired);
  return intl.formatMessage(messages.unfinished);
}

/** Issuer refusals native keeps for the session revision (`refused()` in
 * assertion.rs). An automatic retry repeats them; a person's Try again
 * (`askAgain`), a sign-in that installs a new session, or a restart asks the
 * issuer again. */
const ISSUER_REFUSALS = new Set([
  "adapter-refused",
  "grant-refused",
  "invalid-assertion",
  "invalid-proof",
  "invalid-response",
  "response-too-large",
]);

const SIGN_IN_REQUIRED =
  /Federated sign-in is required|reauthentication-required|Federated authorization (changed|expired)/;

/** Whether `CommunitySignIn` explains this refusal with its own message. */
function explains(state: SessionSnapshot, error: string | undefined) {
  const refusal = error || state.failure || "";
  return (
    refusal === "clock-skew" ||
    /binding[-_]mismatch|authorization[-_]denied/.test(refusal) ||
    ISSUER_REFUSALS.has(refusal) ||
    (!!error &&
      SIGN_IN_REQUIRED.test(error) &&
      !!state.authority &&
      state.status !== "signed-in")
  );
}

const noSubscribe = () => () => {};
const noSnapshot = () => undefined;

/** True once `CommunitySignIn` has explained `error`, so the caller does
 * not also show the raw error. It stays true until `error` clears: a sign-in
 * that resolves the refusal publishes signed-in before its retry clears the
 * error, and the raw error must not mount as an alert in between. */
export function useExplainedRefusal(
  identity: FederatedIdentity | undefined,
  error: string | undefined,
) {
  const state = useSyncExternalStore(
    identity?.subscribe ?? noSubscribe,
    identity?.snapshot ?? noSnapshot,
    identity?.snapshot ?? noSnapshot,
  );
  const explained = useRef<string | undefined>(undefined);
  if (!error) explained.current = undefined;
  else if (state && explains(state, error)) explained.current = error;
  return !!error && explained.current === error;
}

/** Refusals the sign-in server may answer differently when asked again, for
 * example once an administrator fixes access or the identity link. */
export function issuerMayAnswerAgain(error: string | undefined) {
  return (
    !!error &&
    (ISSUER_REFUSALS.has(error) ||
      error === "clock-skew" ||
      /authorization[-_]denied|binding[-_]mismatch/.test(error))
  );
}

/** Explicit recovery from native protected-community admission; never automatic login. */
export function CommunitySignIn({
  identity,
  error,
  retry,
  relay,
  memberships = [],
  asksAgain = false,
}: {
  identity?: FederatedIdentity | undefined;
  error?: string | undefined;
  retry: () => void;
  /** The caller shows its own Try again that asks the issuer again
   * (`askAgain`), so an issuer refusal needn't wait for a restart. */
  asksAgain?: boolean | undefined;
  /** The refusing community, so a switch names the others it affects. */
  relay?: string | undefined;
  memberships?: readonly Membership[] | undefined;
}) {
  if (!identity) return null;
  return (
    <Action
      identity={identity}
      error={error}
      retry={retry}
      relay={relay}
      memberships={memberships}
      asksAgain={asksAgain}
    />
  );
}
/** A refusal whose response suggested this computer's clock is off keeps
 * its own explanation; this line only adds the likely cause. */
function ClockHint({
  state,
  error,
}: {
  state: SessionSnapshot;
  error?: string | undefined;
}) {
  const offset = state.clockOffset;
  const refusal = error || state.failure || "";
  if (!offset || !refusal || refusal === "clock-skew") return null;
  const minutes = Math.max(1, Math.round(Math.abs(offset) / 60));
  return (
    <p className="text-body-sm text-danger">
      {activeIntl().formatMessage(messages.clockHint, { minutes })}
    </p>
  );
}
function Action(props: {
  identity: FederatedIdentity;
  error?: string | undefined;
  retry: () => void;
  relay?: string | undefined;
  memberships: readonly Membership[];
  asksAgain: boolean;
}) {
  const state = useSyncExternalStore(
    props.identity.subscribe,
    props.identity.snapshot,
    props.identity.snapshot,
  );
  return (
    <>
      <Explanation {...props} />
      <ClockHint state={state} error={props.error} />
    </>
  );
}
function Explanation({
  identity,
  error,
  retry,
  relay,
  memberships,
  asksAgain,
}: {
  identity: FederatedIdentity;
  error?: string | undefined;
  retry: () => void;
  relay?: string | undefined;
  memberships: readonly Membership[];
  asksAgain: boolean;
}) {
  const state = useSyncExternalStore(
    identity.subscribe,
    identity.snapshot,
    identity.snapshot,
  );
  // A switch outlives the signed-in state that offered it: sign-out ends
  // that state, so its progress and recovery are kept here.
  const [switching, setSwitching] = useState<Switching | null>(null);
  if (switching)
    return (
      <SwitchProgress
        identity={identity}
        state={state}
        switching={switching}
        onChange={setSwitching}
        retry={retry}
      />
    );
  if (!explains(state, error)) return null;
  const intl = activeIntl();
  const refusal = error || state.failure || "";
  const mismatch = /binding[-_]mismatch/.test(refusal);
  if (mismatch || /authorization[-_]denied/.test(refusal)) {
    // Without a server session to switch, only the refusal can be explained.
    if (state.status !== "signed-in" || !state.authority)
      return (
        <p role="alert" className="text-body-sm text-danger">
          {mismatch
            ? intl.formatMessage(messages.mismatch)
            : intl.formatMessage(messages.noAccess)}
        </p>
      );
    return (
      <SwitchAccount
        state={state}
        authority={state.authority}
        mismatch={mismatch}
        affects={
          <SwitchAffects
            identity={identity}
            authority={state.authority}
            relay={relay}
            memberships={memberships}
          />
        }
        onSwitch={(authority) =>
          setSwitching(
            runSwitch(identity, authority, "sign-out", setSwitching, retry),
          )
        }
      />
    );
  }
  if (refusal === "clock-skew")
    return (
      <p role="alert" className="text-body-sm text-danger">
        {intl.formatMessage(messages.clockSkew)}
      </p>
    );
  if (ISSUER_REFUSALS.has(refusal))
    return (
      <p role="alert" className="text-body-sm text-danger">
        {intl.formatMessage(messages.issuerRefused, {
          asksAgain: String(asksAgain),
        })}
      </p>
    );
  // What remains is a sign-in the community requires.
  if (!state.authority) return null;
  return (
    <>
      <p className="text-body-sm">
        {intl.formatMessage(messages.requires, {
          server: serverName(state.authority),
        })}
      </p>
      <SignInButton identity={identity} state={state} retry={retry} />
    </>
  );
}

/** Sign in (or cancel one in progress), then retry what was refused. Its
 * own failure, or the session's, shows beneath it. */
function SignInButton({
  identity,
  state,
  retry,
}: {
  identity: FederatedIdentity;
  state: SessionSnapshot;
  retry: () => void;
}) {
  const intl = activeIntl();
  const [failure, setFailure] = useState("");
  if (!state.authority) return null;
  const server = serverName(state.authority);
  return (
    <>
      <Button
        onClick={() => {
          setFailure("");
          const operation =
            state.status === "signing-in"
              ? identity.cancelSignIn()
              : identity.signIn().then((next) => {
                  if (next.status === "signed-in") retry();
                });
          void operation.catch((error: unknown) =>
            setFailure(
              error instanceof Error
                ? error.message
                : intl.formatMessage(messages.unavailable),
            ),
          );
        }}
      >
        {state.status === "signing-in"
          ? intl.formatMessage(messages.cancelSignIn)
          : intl.formatMessage(messages.signInWith, { server })}
      </Button>
      {(failure || state.failure) && (
        <p role="alert" className="text-body-sm text-danger">
          {recoveryMessage(failure || state.failure || "")}
        </p>
      )}
    </>
  );
}

/** The other joined communities that rely on this server's account, which
 * a switch may change access to. Signing in again needs no such line: the
 * refused session is already dead, for them too. */
function SwitchAffects({
  identity,
  authority,
  relay,
  memberships,
}: {
  identity: FederatedIdentity;
  authority: Authority;
  relay: string | undefined;
  memberships: readonly Membership[];
}) {
  const self = relay && communityDestination(relay).url;
  const others = useSignInCommunities(
    identity,
    authority.communityHosts,
    memberships.filter(
      (membership) => communityDestination(membership.id).url !== self,
    ),
  );
  if (others.length === 0) return null;
  const names = formatList(others);
  return (
    <p className="text-body-sm">
      {activeIntl().formatMessage(messages.alsoUses, {
        names,
        count: others.length,
      })}
    </p>
  );
}

/** A community refused the signed-in account: sign out of its server only
 * and sign in again, then retry. Other servers' sessions are untouched. */
function SwitchAccount({
  state,
  authority,
  mismatch,
  affects,
  onSwitch,
}: {
  state: SessionSnapshot;
  authority: Authority;
  mismatch: boolean;
  affects: ReactNode;
  onSwitch: (authority: Authority) => void;
}) {
  const intl = activeIntl();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const server = serverName(authority);
  const account = state.email ?? intl.formatMessage(messages.yourOrgAccount);
  return (
    <>
      <p role="alert" className="text-body-sm text-danger">
        {mismatch
          ? intl.formatMessage(messages.linkedElsewhere, {
              server,
              account,
              host: new URL(authority.identityOrigin).host,
            })
          : intl.formatMessage(messages.notAccepted, { server, account })}
      </p>
      {affects}
      <Button onClick={() => onSwitch(authority)}>
        {intl.formatMessage(messages.switchAccount)}
      </Button>
      {/* Closes the prompt; the session and the refusal stay as they are. */}
      <Button onClick={() => setDismissed(true)}>
        {intl.formatMessage(messages.notNow)}
      </Button>
    </>
  );
}

type Authority = NonNullable<SessionSnapshot["authority"]>;
/** A switch on one server: the step it is on, and whether that step
 * finished without succeeding (with its recovery code, possibly empty). */
type Switching = Readonly<{
  authority: Authority;
  step: "sign-out" | "sign-in";
  failed: boolean;
  failure: string;
}>;

const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : activeIntl().formatMessage(messages.unavailable);

/** Runs the switch from `step`: signs out of this server only, then in
 * again. Sign-in starts only after a sign-out native finished, so a retry
 * never renews the old account; only a signed-in result retries admission.
 * Any other outcome, thrown or not, fails the step it happened in. */
function runSwitch(
  identity: FederatedIdentity,
  authority: Authority,
  step: Switching["step"],
  report: (next: Switching | null) => void,
  retry: () => void,
): Switching {
  const fail = (at: Switching["step"], failure: string) =>
    report({ authority, step: at, failed: true, failure });
  const signIn = () => {
    report({ authority, step: "sign-in", failed: false, failure: "" });
    void identity
      .signIn()
      .then((next) => {
        // Native ends a canceled sign-in signed out with no failure code.
        if (next.status !== "signed-in")
          return fail(
            "sign-in",
            next.failure ??
              (next.status === "signed-out" ? "sign-in-canceled" : ""),
          );
        report(null);
        retry();
      })
      .catch((error: unknown) => fail("sign-in", message(error)));
  };
  if (step === "sign-in") signIn();
  else
    void identity
      .signOut()
      .then((after) => {
        if (after.status === "unavailable" || after.status === "signed-in")
          return fail("sign-out", after.failure ?? "");
        signIn();
      })
      .catch((error: unknown) => fail("sign-out", message(error)));
  return { authority, step, failed: false, failure: "" };
}

function SwitchProgress({
  identity,
  state,
  switching: { authority, step, failed, failure },
  onChange,
  retry,
}: {
  identity: FederatedIdentity;
  state: SessionSnapshot;
  switching: Switching;
  onChange: (next: Switching | null) => void;
  retry: () => void;
}) {
  const intl = activeIntl();
  const server = serverName(authority);
  if (failed) {
    // Canceling is not a failure: the account is signed out, so offer Sign in.
    const canceled = failure === "sign-in-canceled";
    return (
      <>
        {canceled ? (
          <p role="status" className="text-body-sm">
            {recoveryMessage(failure)}
          </p>
        ) : (
          <p role="alert" className="text-body-sm text-danger">
            {intl.formatMessage(messages.switchFailed, {
              server,
              reason: recoveryMessage(failure),
            })}
          </p>
        )}
        <Button
          onClick={() =>
            onChange(runSwitch(identity, authority, step, onChange, retry))
          }
        >
          {intl.formatMessage(canceled ? messages.signIn : messages.retry)}
        </Button>
      </>
    );
  }
  return (
    <>
      <p role="status" className="text-body-sm">
        {intl.formatMessage(messages.switching, { server })}
      </p>
      {state.status === "signing-in" && (
        <Button
          onClick={() =>
            void identity.cancelSignIn().catch((error: unknown) =>
              onChange({
                authority,
                step,
                failed: true,
                failure: message(error),
              }),
            )
          }
        >
          {intl.formatMessage(messages.cancelSignIn)}
        </Button>
      )}
    </>
  );
}

const noSubscription = () => () => {};
const noAccessTitle = () => activeIntl().formatMessage(messages.noAccessTitle);
const signInTitle = () => activeIntl().formatMessage(messages.signInTitle);
/** What a page that the refusal left empty says; its notice says what fixes it. */
export const communityRefusalTitle = (refusal?: CommunityRefusal) =>
  refusal === "sign-in" ? signInTitle() : noAccessTitle();

/** The one report of a community's refusal, in the toast stack on every page.
 * The relay's reason and this device's sign-in for the community decide what
 * it offers; Check again only where someone else (an admin) can fix it. */
export function CommunityRefusalNotice({
  refusal,
  identity,
  retry,
  relay,
  memberships = [],
}: {
  refusal: CommunityRefusal;
  /** The sign-in session of the refusing community's own server. */
  identity?: FederatedIdentity | undefined;
  retry: () => void;
  relay?: string | undefined;
  memberships?: readonly Membership[] | undefined;
}) {
  const state = useSyncExternalStore(
    identity?.subscribe ?? noSubscription,
    () => identity?.snapshot(),
    () => identity?.snapshot(),
  );
  // As in `Action`: sign-out ends the state that offered the switch.
  const [switching, setSwitching] = useState<Switching | null>(null);
  const authority = state?.authority;
  const intl = activeIntl();
  const checkAgain = (
    <Button onClick={retry}>{intl.formatMessage(messages.checkAgain)}</Button>
  );
  if (!identity || !state || !authority)
    return refusal === "sign-in" ? (
      <ToastNotice
        title={intl.formatMessage(messages.unsupportedTitle)}
        description={intl.formatMessage(messages.unsupportedHint)}
      />
    ) : (
      <ToastNotice
        title={noAccessTitle()}
        description={intl.formatMessage(messages.addYou)}
      >
        {checkAgain}
      </ToastNotice>
    );
  const server = serverName(authority);
  const signedIn = state.status === "signed-in";
  // A switch signs out first, so its progress and recovery come before the
  // signed-out answer.
  if (refusal === "access" && !signedIn && !switching)
    return (
      <ToastNotice
        title={noAccessTitle()}
        description={intl.formatMessage(messages.addYou)}
      >
        {checkAgain}
      </ToastNotice>
    );
  // Signing in again where Colmenis still holds the refused session, or as
  // another account, both sign out of this server first.
  const action = switching ? (
    <SwitchProgress
      identity={identity}
      state={state}
      switching={switching}
      onChange={setSwitching}
      retry={retry}
    />
  ) : refusal === "sign-in" && !signedIn ? (
    <SignInButton identity={identity} state={state} retry={retry} />
  ) : (
    <>
      {refusal === "access" && (
        <SwitchAffects
          identity={identity}
          authority={authority}
          relay={relay}
          memberships={memberships}
        />
      )}
      <Button
        onClick={() =>
          setSwitching(
            runSwitch(identity, authority, "sign-out", setSwitching, retry),
          )
        }
      >
        {intl.formatMessage(
          refusal === "sign-in" ? messages.signInAgain : messages.switchAccount,
        )}
      </Button>
      {refusal === "access" && checkAgain}
    </>
  );
  return refusal === "sign-in" ? (
    <ToastNotice
      title={signInTitle()}
      description={intl.formatMessage(messages.needsSignIn, { server })}
    >
      {action}
    </ToastNotice>
  ) : (
    <ToastNotice
      title={noAccessTitle()}
      description={intl.formatMessage(messages.didntAccept, {
        hasEmail: String(!!state.email),
        email: state.email ?? "",
        server,
      })}
    >
      {action}
    </ToastNotice>
  );
}
