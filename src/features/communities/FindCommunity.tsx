import { useEffect, useEffectEvent, useRef, useState } from "react";
import { CircleNotchIcon } from "../../shared/design-system/icons/index";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { Button } from "../../shared/design-system/ui/Button";
import { Checkbox } from "../../shared/design-system/ui/Checkbox";
import { LoadingRegion } from "../../shared/design-system/ui/LoadingRegion";
import {
  FindCommunityError,
  findCommunity,
  nativeRelayFetch,
  type FindFailure,
  type FoundCommunity,
  type RelayFetch,
} from "./find-community";

import { richMessage } from "../identity/rich-message";
import { ACCOUNT_CONSENT } from "./account-consent";
import { consentAsked } from "./join-policy";
import { communityName } from "./community-name";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    unreachable: {
      id: "onboarding.find.unreachable",
      defaultMessage:
        "Could not reach the relay. Check your connection and try again.",
    },
    notColmenis: {
      id: "onboarding.find.notColmenis",
      defaultMessage: "This address isn’t a Colmenis community.",
    },
    noCommunity: {
      id: "onboarding.find.noCommunity",
      defaultMessage: "No community is set up at this address.",
    },
    joiningTitle: {
      id: "onboarding.find.joiningTitle",
      defaultMessage: "Joining community",
    },
    findingTitle: {
      id: "onboarding.find.findingTitle",
      defaultMessage: "Finding community",
    },
    joiningHost: {
      id: "onboarding.find.joiningHost",
      defaultMessage: "Joining {host}…",
    },
    lookingUp: {
      id: "onboarding.find.lookingUp",
      defaultMessage: "Looking up {host}…",
    },
    cancel: { id: "onboarding.find.cancel", defaultMessage: "Cancel" },
    notFound: {
      id: "onboarding.find.notFound",
      defaultMessage: "Couldn’t find community",
    },
    retry: { id: "onboarding.find.retry", defaultMessage: "Retry" },
    joinTitle: {
      id: "onboarding.find.joinTitle",
      defaultMessage: "Join Community",
    },
    adult: {
      id: "onboarding.find.adult",
      defaultMessage: "I confirm that I am at least 18 years old.",
    },
    agree: {
      id: "onboarding.find.agree",
      defaultMessage:
        "{which, select, both {I agree to this community’s {terms} and {privacy}.} terms {I agree to this community’s {terms}.} other {I agree to this community’s {privacy}.}}",
    },
    terms: { id: "onboarding.find.terms", defaultMessage: "Terms of Service" },
    privacy: {
      id: "onboarding.find.privacy",
      defaultMessage: "Privacy Notice",
    },
    joining: { id: "onboarding.find.joining", defaultMessage: "Joining…" },
    join: { id: "onboarding.find.join", defaultMessage: "Join" },
  }),
);

type State =
  | { status: "finding" }
  | { status: "found"; found: FoundCommunity; consentGiven: boolean }
  | { status: "failed"; failure: FindFailure };

/** What the user ticked on Join Community; an invite claim attests `adult`. */
export type JoinConsent = Readonly<{ adult: boolean; agreed: boolean }>;

/** Classified copy; raw transport errors are never shown. */
const failureOf = (
  failure: FindFailure,
): { message: string; retry: boolean } => {
  const intl = activeIntl();
  switch (failure) {
    case "unreachable":
      return { message: intl.formatMessage(messages.unreachable), retry: true };
    case "not-colmenis":
      return {
        message: intl.formatMessage(messages.notColmenis),
        retry: false,
      };
    case "no-community":
      return {
        message: intl.formatMessage(messages.noCommunity),
        retry: false,
      };
  }
};

/**
 * Looks up a community at a canonical secure origin before any identity or
 * session exists. Owns nothing beyond the lookup: the caller either takes the
 * found community or decides what Join does. While `onJoin` is pending the page
 * holds still; what its failure means is the caller's to show.
 */
export function FindCommunity({
  url,
  onCancel,
  onFound,
  onJoin,
  autoJoin = false,
  consentGiven,
  request = nativeRelayFetch,
  titleId,
  onboarding = false,
}: {
  url: string;
  onCancel: () => void;
  request?: RelayFetch;
  titleId?: string;
  /** Uses the first-run page action layout; in-app dialogs keep their own. */
  onboarding?: boolean;
} & (
  | {
      /** Takes over a found community instead of showing Join Community; the lookup page stays until the caller moves on. */
      onFound: (found: FoundCommunity) => void;
      onJoin?: never;
      autoJoin?: never;
      consentGiven?: never;
    }
  | {
      onJoin: (
        found: FoundCommunity,
        consent: JoinConsent,
      ) => Promise<void> | void;
      /**
       * Joins a found community at once instead of showing Join Community,
       * unless its policy asks for consent. Join Community still follows a
       * join that returns without the caller moving on.
       */
      autoJoin?: boolean;
      /**
       * Whether a found community's consent was given already, by the
       * signed-in account (`accountConsents`): Join Community then asks
       * nothing, and Join attests it.
       */
      consentGiven?: (found: FoundCommunity) => boolean;
      onFound?: never;
    }
)) {
  const host = new URL(url).host;
  const [state, setState] = useState<State>({ status: "finding" });
  const [adult, setAdult] = useState(false);
  const [agreed, setAgreed] = useState(false);
  // How the pending `onJoin` began: from Join, or at once for `autoJoin`.
  const [joining, setJoining] = useState<"confirmed" | "auto">();
  const inFlight = useRef<AbortController>(null);
  const join = async (
    found: FoundCommunity,
    consent: JoinConsent,
    how: "confirmed" | "auto",
  ) => {
    setJoining(how);
    try {
      await onJoin?.(found, consent);
    } catch {
      // The caller shows what a failed join means; here it only ends the wait.
    } finally {
      setJoining(undefined);
    }
  };
  const settle = useEffectEvent((found: FoundCommunity) => {
    if (onFound) return onFound(found);
    const given = consentGiven?.(found) ?? false;
    setState({ status: "found", found, consentGiven: given });
    const asked = consentAsked(found.policy, given);
    if (autoJoin && !asked.age && !asked.agreement)
      void join(
        found,
        given ? ACCOUNT_CONSENT : { adult: false, agreed: false },
        "auto",
      );
  });
  useEffect(() => {
    if (state.status !== "finding") return;
    const controller = new AbortController();
    inFlight.current = controller;
    findCommunity(url, request, controller.signal).then(
      (found) => {
        if (!controller.signal.aborted) settle(found);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "failed",
          failure:
            error instanceof FindCommunityError ? error.failure : "unreachable",
        });
      },
    );
    return () => controller.abort();
  }, [url, request, state.status]);
  const intl = activeIntl();
  const cancel = () => {
    // Nothing from this lookup may land after leaving, even if we stay mounted.
    inFlight.current?.abort();
    onCancel();
  };
  const heading = (text: string) => (
    <h1 id={titleId} tabIndex={-1} className="text-heading text-standard">
      {text}
    </h1>
  );
  // An automatic join holds the lookup's page, as Join Community holds while joining.
  if (state.status === "finding" || joining === "auto")
    return (
      <>
        {heading(
          intl.formatMessage(
            joining ? messages.joiningTitle : messages.findingTitle,
          ),
        )}
        {/* An initial read: its status waits a second, the hostname and Cancel do not. */}
        <LoadingRegion
          pending
          label={intl.formatMessage(
            joining ? messages.joiningHost : messages.lookingUp,
            { host },
          )}
        >
          <div className="flex flex-col gap-6">
            <p className="m-0 font-mono text-body text-subtle">{host}</p>
            <div>
              <Button
                size={onboarding ? "lg" : "md"}
                onClick={cancel}
                disabled={Boolean(joining)}
              >
                {intl.formatMessage(messages.cancel)}
              </Button>
            </div>
          </div>
        </LoadingRegion>
      </>
    );
  // Action rows follow the design system's footer order: secondary first, primary last.
  if (state.status === "failed") {
    const { message, retry } = failureOf(state.failure);
    return (
      <>
        {heading(intl.formatMessage(messages.notFound))}
        <p role="alert" className="text-body text-danger">
          {message}
        </p>
        <div
          className="flex gap-3"
          data-onboarding-actions={onboarding ? "" : undefined}
        >
          <Button size={onboarding ? "lg" : "md"} onClick={cancel}>
            {intl.formatMessage(messages.cancel)}
          </Button>
          {retry && (
            <Button
              variant="prominent"
              size={onboarding ? "lg" : "md"}
              onClick={() => setState({ status: "finding" })}
            >
              {intl.formatMessage(messages.retry)}
            </Button>
          )}
        </div>
      </>
    );
  }
  const { found, consentGiven: given } = state;
  const name = communityName(found.name, found.host);
  const policy = found.policy;
  const { age: needsAge, agreement: needsAgreement } = consentAsked(
    policy,
    given,
  );
  const consented = (!needsAge || adult) && (!needsAgreement || agreed);
  return (
    <>
      {heading(intl.formatMessage(messages.joinTitle))}
      <div className="flex items-center gap-3 rounded-[var(--radius-row)] bg-surface-inset p-4">
        <Avatar
          alt=""
          fallback={name}
          fallbackSurface="panel"
          src={found.icon}
          shape="squircle"
          size="large"
        />
        <div className="min-w-0 flex-1">
          <p className="m-0 break-words text-body text-standard">{name}</p>
          <p className="m-0 break-all text-body text-subtle">{found.url}</p>
        </div>
      </div>
      {(needsAge || needsAgreement) && (
        <div className="flex flex-col gap-3">
          {needsAge && (
            <Checkbox
              checked={adult}
              onCheckedChange={setAdult}
              label={intl.formatMessage(messages.adult)}
            />
          )}
          {needsAgreement && (
            <Checkbox
              checked={agreed}
              onCheckedChange={setAgreed}
              label={richMessage(
                intl,
                messages.agree,
                {
                  terms: (
                    <PolicyLink url={url} document="terms">
                      {intl.formatMessage(messages.terms)}
                    </PolicyLink>
                  ),
                  privacy: (
                    <PolicyLink url={url} document="privacy">
                      {intl.formatMessage(messages.privacy)}
                    </PolicyLink>
                  ),
                },
                {
                  which:
                    policy?.terms_markdown && policy.privacy_markdown
                      ? "both"
                      : policy?.terms_markdown
                        ? "terms"
                        : "privacy",
                },
              )}
            />
          )}
        </div>
      )}
      {joining && (
        <p
          role="status"
          className="flex items-center gap-2 text-body text-subtle"
        >
          <CircleNotchIcon
            size={18}
            aria-hidden="true"
            className="motion-safe:animate-spin"
          />
          {intl.formatMessage(messages.joining)}
        </p>
      )}
      <div
        className="flex gap-3"
        data-onboarding-actions={onboarding ? "" : undefined}
      >
        <Button
          size={onboarding ? "lg" : "md"}
          onClick={cancel}
          disabled={Boolean(joining)}
        >
          {intl.formatMessage(messages.cancel)}
        </Button>
        <Button
          variant="prominent"
          size={onboarding ? "lg" : "md"}
          disabled={!consented || Boolean(joining)}
          onClick={() =>
            void join(
              found,
              given ? ACCOUNT_CONSENT : { adult, agreed },
              "confirmed",
            )
          }
        >
          {intl.formatMessage(messages.join)}
        </Button>
      </div>
    </>
  );
}

/** Relay-hosted document pages open outside the app, as in `CommunityDialog`. */
function PolicyLink({
  url,
  document,
  children,
}: {
  url: string;
  document: "terms" | "privacy";
  children: string;
}) {
  return (
    <a
      href={`${url}/api/join-policy/${document}`}
      target="_blank"
      rel="noreferrer"
    >
      {children}
    </a>
  );
}
