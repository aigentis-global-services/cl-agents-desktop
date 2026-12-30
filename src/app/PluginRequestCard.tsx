import { useActiveLocale } from "../i18n/locale";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ChannelMessage } from "../features/relay/contracts";
import type { PluginManager } from "../plugins/manager";
import type { PluginRequest } from "../plugins/requests";
import { Button } from "../shared/design-system/ui/Button";
import { RequestReview, requestVerb } from "./AgentPluginRequests";
import styles from "./PluginRequestCard.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    pluginsRequestCardDoneInstall: {
      id: "plugins.requestCard.doneInstall",
      defaultMessage: "Installed",
    },
    pluginsRequestCardDoneUpdate: {
      id: "plugins.requestCard.doneUpdate",
      defaultMessage: "Updated",
    },
    pluginsRequestCardDoneEnable: {
      id: "plugins.requestCard.doneEnable",
      defaultMessage: "Enabled",
    },
    pluginsRequestCardDoneRemove: {
      id: "plugins.requestCard.doneRemove",
      defaultMessage: "Deleted",
    },
    pluginsRequestCardRegion: {
      id: "plugins.requestCard.region",
      defaultMessage: "Plugin request",
    },
    pluginsRequestCardUnavailable: {
      id: "plugins.requestCard.unavailable",
      defaultMessage: "No longer available on this device.",
    },
    pluginsRequestCardRegionNamed: {
      id: "plugins.requestCard.regionNamed",
      defaultMessage: "Plugin request: {name}",
    },
    pluginsRequestCardTitleVerb: {
      id: "plugins.requestCard.titleVerb",
      defaultMessage: "{verb} {name}",
    },
    pluginsRequestCardDetail: {
      id: "plugins.requestCard.detail",
      defaultMessage: "{requester}: {reason}",
    },
    pluginsRequestCardDecline: {
      id: "plugins.requestCard.decline",
      defaultMessage: "Decline {name}",
    },
    pluginsRequestCardReview: {
      id: "plugins.requestCard.review",
      defaultMessage: "Review {name}",
    },
    pluginsRequestCardDeclineButton: {
      id: "plugins.requestCard.declineButton",
      defaultMessage: "Decline",
    },
    pluginsRequestCardReviewButton: {
      id: "plugins.requestCard.reviewButton",
      defaultMessage: "Review",
    },
    pluginsRequestCardDeclined: {
      id: "plugins.requestCard.declined",
      defaultMessage: "Declined",
    },
  }),
);

type Authorize = NonNullable<
  Parameters<typeof RequestReview>[0]["authorizeGit"]
>;
const doneText = (action: PluginRequest["action"]): string => {
  const intl = activeIntl();
  switch (action) {
    case "install":
      return intl.formatMessage(messages.pluginsRequestCardDoneInstall);
    case "update":
      return intl.formatMessage(messages.pluginsRequestCardDoneUpdate);
    case "enable":
      return intl.formatMessage(messages.pluginsRequestCardDoneEnable);
    case "remove":
      return intl.formatMessage(messages.pluginsRequestCardDoneRemove);
  }
};

/** An agent's plugin request, in the conversation it asked from. The owner
 * reviews it here when this device holds the request; elsewhere, or after the
 * app restarts, the message is all that is left of it. */
export function PluginRequestCard({
  message,
  plugins,
  authorizeGit,
  holdReview,
}: {
  message: ChannelMessage;
  plugins: PluginManager;
  authorizeGit?: Authorize | undefined;
  holdReview?: (() => () => void) | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const { requests } = plugins;
  const id = message.pluginRequest?.id ?? "";
  const waiting = useSyncExternalStore(requests.subscribe, () =>
    requests.pending().find((item) => item.id === id),
  );
  const decided = useSyncExternalStore(requests.subscribe, () =>
    requests.decided(id),
  );
  const { configuration, busy } = useSyncExternalStore(
    plugins.subscribe,
    plugins.snapshot,
  );
  // Held, not looked up, so settling the request never remounts the review.
  const [reviewing, setReviewing] = useState<PluginRequest>();
  const trigger = useRef<HTMLElement | null>(null);
  const outcome = useRef<HTMLSpanElement>(null);
  const declining = useRef(false);
  // Settling removes the button that had focus; the outcome replaces it.
  useEffect(() => {
    const opener = trigger.current;
    const lost =
      !!opener &&
      !opener.isConnected &&
      document.activeElement === document.body;
    if (!declining.current && !lost) return;
    declining.current = false;
    trigger.current = null;
    outcome.current?.focus();
  });
  // Anyone can write the tag; only the agent that asked can claim the request.
  const request = [waiting, decided].find(
    (item) => item?.requester.pubkey === message.authorId,
  );
  if (!request)
    return (
      <section
        aria-label={intl.formatMessage(messages.pluginsRequestCardRegion)}
        className={styles.card}
      >
        <div className={styles.details}>
          <span className={styles.reason}>{message.content}</span>
          <span className="text-secondary">
            {intl.formatMessage(messages.pluginsRequestCardUnavailable)}
          </span>
        </div>
      </section>
    );
  const name = request.pluginName;
  return (
    <>
      <section
        aria-label={intl.formatMessage(messages.pluginsRequestCardRegionNamed, {
          name,
        })}
        className={styles.card}
      >
        <div className={styles.details}>
          <strong>
            {intl.formatMessage(messages.pluginsRequestCardTitleVerb, {
              verb: requestVerb(request.action),
              name,
            })}
          </strong>
          <span className={`${styles.reason} text-secondary`}>
            {intl.formatMessage(messages.pluginsRequestCardDetail, {
              requester: request.requester.name,
              reason: request.reason,
            })}
          </span>
        </div>
        <div className={styles.actions}>
          {waiting ? (
            <>
              <Button
                size="sm"
                variant="subtle"
                aria-label={intl.formatMessage(
                  messages.pluginsRequestCardDecline,
                  { name },
                )}
                onClick={() => {
                  declining.current = true;
                  requests.settle(waiting.id, "declined");
                }}
              >
                {intl.formatMessage(messages.pluginsRequestCardDeclineButton)}
              </Button>
              <Button
                size="sm"
                variant="prominent"
                disabled={busy || configuration.status !== "ready"}
                aria-label={intl.formatMessage(
                  messages.pluginsRequestCardReview,
                  { name },
                )}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  setReviewing(waiting);
                }}
              >
                {intl.formatMessage(messages.pluginsRequestCardReviewButton)}
              </Button>
            </>
          ) : (
            <span
              ref={outcome}
              tabIndex={-1}
              role="status"
              className="text-secondary"
            >
              {decided?.state === "approved"
                ? doneText(request.action)
                : intl.formatMessage(messages.pluginsRequestCardDeclined)}
            </span>
          )}
        </div>
      </section>
      {reviewing && configuration.status === "ready" && (
        <RequestReview
          plugins={plugins}
          catalog={configuration.catalog}
          busy={busy}
          request={reviewing}
          authorizeGit={authorizeGit}
          holdReview={holdReview}
          returnFocus={() => outcome.current ?? trigger.current}
          onClose={() => setReviewing(undefined)}
        />
      )}
    </>
  );
}
