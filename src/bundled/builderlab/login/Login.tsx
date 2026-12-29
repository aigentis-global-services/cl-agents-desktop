import { useEffect, useRef, useSyncExternalStore } from "react";
import { ManagementFacts } from "../ManagementSection";
import { Header } from "../../../shared/design-system/ui/Header";
import { Button } from "../../../shared/design-system/ui/Button";
import { InfoIcon } from "../../../shared/design-system/icons";
import { brokerBuilderlab } from "../dev-session";
import { nativeBuilderlab, type BuilderlabSession } from "../session";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    keptDev: {
      id: "auth.login.keptDev",
      defaultMessage:
        "Your sign-in stays on the development server through app reloads, until you sign out or the session expires.",
    },
    keptKeychain: {
      id: "auth.login.keptKeychain",
      defaultMessage:
        "Colmenis keeps your sign-in in your system keychain until you sign out.",
    },
    connectIntro: {
      id: "auth.login.connectIntro",
      defaultMessage: "Connect your Builderlab account. {kept}",
    },
    unavailable: {
      id: "auth.login.unavailable",
      defaultMessage:
        "Open the Colmenis desktop app to sign in with Builderlab.",
    },
    uses: {
      id: "auth.login.uses",
      defaultMessage: "Uses your {provider} sign-in.",
    },
    manage: { id: "auth.login.manage", defaultMessage: "Manage account" },
    manageInIdentity: {
      id: "auth.login.manageInIdentity",
      defaultMessage: "Manage account in Identity",
    },
    checking: { id: "auth.login.checking", defaultMessage: "Checking sign-in" },
    cancel: { id: "auth.login.cancel", defaultMessage: "Cancel sign-in" },
    signOut: { id: "auth.login.signOut", defaultMessage: "Sign out" },
    signIn: {
      id: "auth.login.signIn",
      defaultMessage: "Sign in with {provider}",
    },
    signedInNote: {
      id: "auth.login.signedInNote",
      defaultMessage: "Signed in to Builderlab.",
    },
    finish: {
      id: "auth.login.finish",
      defaultMessage:
        "Finish sign-in in your browser, then return to Colmenis.",
    },
    email: { id: "auth.login.email", defaultMessage: "Email" },
    checkingBuilderlab: {
      id: "auth.login.checkingBuilderlab",
      defaultMessage: "Checking your Builderlab sign-in…",
    },
    signedInAs: {
      id: "auth.login.signedInAs",
      defaultMessage: "Signed in as {email}.",
    },
    secure: {
      id: "auth.login.secure",
      defaultMessage: "Sign in securely in your browser.",
    },
  }),
);

/** The service name; a brand, not translated. */
const PRODUCT_NAME = "Builderlab";

const kept = () =>
  activeIntl().formatMessage(
    brokerBuilderlab() ? messages.keptDev : messages.keptKeychain,
  );

export function Login({
  session,
  available,
  active,
  showHeading = true,
  cancelOnUnmount = true,
  unavailableReason,
  openIdentity,
  notice = false,
}: {
  session: BuilderlabSession;
  available: boolean;
  active(): boolean;
  showHeading?: boolean;
  /** Settings owns its pending login; shared app panels only observe it. */
  cancelOnUnmount?: boolean;
  unavailableReason?: string;
  /** Opens Identity, where the shared provider account is managed. */
  openIdentity?: (() => void) | undefined;
  /** A small Settings hint without account fields; actions keep their owner. */
  notice?: boolean;
}) {
  const intl = activeIntl();
  const reason = unavailableReason ?? intl.formatMessage(messages.unavailable);
  const state = useSyncExternalStore(
    session.subscribe,
    session.snapshot,
    session.snapshot,
  );
  useEffect(
    () => () => {
      if (cancelOnUnmount && session.snapshot().status === "pending")
        session.abandon();
    },
    [cancelOnUnmount, session],
  );
  // A successful FI retry replaces the focused sign-in button with the
  // Identity link; focus follows only if the button still had it.
  const action = useRef(false);
  const identityLink = useRef<HTMLButtonElement>(null);
  const showsIdentity = nativeBuilderlab() && state.status === "signed-in";
  const provider = session.providerName ?? "Builderlab";
  const actionBesideEmail =
    !showHeading && state.status === "signed-in" && !showsIdentity;
  useEffect(() => {
    if (!showsIdentity || !action.current) return;
    action.current = false;
    identityLink.current?.focus();
  }, [showsIdentity]);
  const intro =
    state.status === "signed-in"
      ? kept()
      : intl.formatMessage(messages.connectIntro, { kept: kept() });
  const accountAction = showsIdentity ? (
    // The native session is shared with community sign-in, so it
    // ends only where that sign-in is managed.
    <p className="m-0 flex flex-wrap items-baseline gap-2 text-body-sm text-secondary">
      <span>{intl.formatMessage(messages.uses, { provider })}</span>
      {openIdentity ? (
        <Button
          ref={identityLink}
          variant="link"
          size="text"
          onClick={() => {
            if (active()) openIdentity();
          }}
        >
          {intl.formatMessage(messages.manage)}
        </Button>
      ) : (
        intl.formatMessage(messages.manageInIdentity)
      )}
    </p>
  ) : (
    <Button
      variant={
        notice
          ? "link"
          : state.status === "signed-out"
            ? "prominent"
            : "outline"
      }
      size={notice ? "text" : "md"}
      loading={state.checking === true}
      ref={(node) => {
        if (!node) return;
        // React detaches the ref before removing the node.
        return () => {
          action.current = document.activeElement === node;
        };
      }}
      onClick={() => {
        if (!active()) return;
        if (state.status === "pending") session.cancel();
        else if (state.status === "signed-in") session.signOut();
        else void session.signIn();
      }}
    >
      {state.checking
        ? intl.formatMessage(messages.checking)
        : state.status === "pending"
          ? intl.formatMessage(messages.cancel)
          : state.status === "signed-in"
            ? intl.formatMessage(messages.signOut)
            : intl.formatMessage(messages.signIn, { provider })}
    </Button>
  );
  if (notice)
    return (
      <div className="flex flex-col items-start gap-2">
        <div
          role="note"
          className="flex items-center gap-2 text-body-sm text-secondary"
        >
          <InfoIcon size={16} className="shrink-0" aria-hidden="true" />
          {!available ? (
            <span role="status">{reason}</span>
          ) : showsIdentity ? (
            accountAction
          ) : (
            <span>
              {state.status === "signed-in" &&
                `${intl.formatMessage(messages.signedInNote)} `}
              {accountAction}
            </span>
          )}
        </div>
        {available && state.status === "pending" && !state.checking && (
          <p role="status" className="m-0 text-body-sm text-secondary">
            {intl.formatMessage(messages.finish)}
          </p>
        )}
        {available && state.error && (
          <p role="alert" className="m-0 text-body-sm text-danger">
            {state.error}
          </p>
        )}
      </div>
    );
  return (
    <div data-colmenis-ui="" className="flex flex-col items-start gap-4">
      {showHeading ? (
        <Header title={PRODUCT_NAME} subtitle={intro} />
      ) : state.status === "signed-in" ? (
        <ManagementFacts
          items={[
            {
              label: intl.formatMessage(messages.email),
              value: state.account?.email || "—",
              action:
                available && actionBesideEmail ? accountAction : undefined,
            },
          ]}
        />
      ) : null}
      {!available ? (
        <p role="status" className="text-body-sm text-secondary">
          {reason}
        </p>
      ) : (
        <>
          {(showHeading || state.status !== "signed-in") && (
            <p role="status" className="text-body-sm text-secondary">
              {state.checking
                ? intl.formatMessage(messages.checkingBuilderlab)
                : state.status === "pending"
                  ? intl.formatMessage(messages.finish)
                  : state.account
                    ? state.account.email
                      ? intl.formatMessage(messages.signedInAs, {
                          email: state.account.email,
                        })
                      : intl.formatMessage(messages.signedInNote)
                    : intl.formatMessage(messages.secure)}
            </p>
          )}
          {state.error && (
            <p role="alert" className="text-body-sm text-danger">
              {state.error}
            </p>
          )}
          {!actionBesideEmail && accountAction}
        </>
      )}
    </div>
  );
}
