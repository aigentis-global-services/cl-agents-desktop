import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { CircleNotchIcon } from "../../../shared/design-system/icons";
import { Button } from "../../../shared/design-system/ui/Button";
import type { BuilderlabSession } from "../session";

const messages = defineMessages({
  cancel: {
    id: "builderlabAgents.signIn.cancel",
    defaultMessage: "Cancel sign-in",
  },
  retry: { id: "builderlabAgents.signIn.retry", defaultMessage: "Retry" },
  editTitle: {
    id: "builderlabAgents.signIn.editTitle",
    defaultMessage: "Sign in to edit settings",
  },
  label: {
    id: "builderlabAgents.signIn.label",
    defaultMessage: "Sign in to Builderlab",
  },
  signIn: { id: "builderlabAgents.signIn.signIn", defaultMessage: "Sign in" },
  checking: {
    id: "builderlabAgents.signIn.checking",
    defaultMessage: "Checking your Builderlab sign-in…",
  },
});

/** The same compact account action beside Harness in creation and editing. */
export function SignInAction({
  session,
  disabled = false,
  automatic = false,
  retry,
  render,
}: {
  session: BuilderlabSession;
  disabled?: boolean;
  automatic?: boolean;
  retry?: { waiting: boolean; cancel(): void } | undefined;
  render?: (action: ReactNode, feedback: ReactNode) => ReactNode;
}) {
  const intl = activeIntl();
  const login = useSyncExternalStore(session.subscribe, session.snapshot);
  const attempted = useRef(false);
  useEffect(() => {
    if (!automatic || attempted.current || login.checking) return;
    attempted.current = true;
    if (login.status === "signed-out" && !login.error) void session.signIn();
  }, [automatic, session, login.status, login.checking, login.error]);
  const pending = login.status === "pending";
  const signedIn = login.status === "signed-in";
  const busy = pending || !!retry?.waiting;
  const cancellable = busy && !login.checking;
  const action = signedIn ? null : (
    <Button
      size="sm"
      variant="subtle"
      shape={busy ? "icon" : "capsule"}
      disabled={(disabled && !cancellable) || !!login.checking}
      focusableWhenDisabled={!!login.checking}
      loading={!!login.checking}
      aria-busy={busy}
      title={
        cancellable
          ? intl.formatMessage(messages.cancel)
          : retry
            ? intl.formatMessage(messages.retry)
            : intl.formatMessage(messages.editTitle)
      }
      aria-label={
        cancellable
          ? intl.formatMessage(messages.cancel)
          : retry
            ? intl.formatMessage(messages.retry)
            : intl.formatMessage(messages.label)
      }
      onClick={() => {
        if (pending && cancellable) session.cancel();
        else if (retry?.waiting) retry.cancel();
        else if (!pending) void session.signIn();
      }}
    >
      {busy ? (
        <CircleNotchIcon size={18} className="motion-safe:animate-spin" />
      ) : retry ? (
        intl.formatMessage(messages.retry)
      ) : (
        intl.formatMessage(messages.signIn)
      )}
    </Button>
  );
  const feedback =
    !signedIn && (login.checking || login.error) ? (
      <>
        {login.checking && (
          <p
            role="status"
            className="m-0 basis-full text-right text-body-sm text-secondary"
          >
            {intl.formatMessage(messages.checking)}
          </p>
        )}
        {login.error && (
          <p
            role="alert"
            className="m-0 basis-full text-right text-body-sm text-danger"
          >
            {login.error}
          </p>
        )}
      </>
    ) : null;
  return render ? (
    render(action, feedback)
  ) : (
    <>
      {action}
      {feedback}
    </>
  );
}
