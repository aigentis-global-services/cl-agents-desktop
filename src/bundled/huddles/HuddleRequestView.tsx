import { ProfileBackdrop } from "../../features/profiles/ProfileBackdrop";
import { PhoneIcon, PhoneEndIcon } from "../../shared/design-system/icons";
import { HuddleMinimizeIcon } from "./HuddleMinimizeIcon";
import type { useHuddleRequestFocus } from "./useHuddleRequestFocus";
import { HuddleAvatarMotion } from "./HuddleAvatarMotion";
import type { HuddleAction, HuddleView } from "../../features/huddle/window";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import styles from "./Huddles.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    incoming: {
      id: "huddles.incomingRequest",
      defaultMessage: "Incoming Huddle request",
    },
    minimize: {
      id: "huddles.minimizeRequest",
      defaultMessage: "Minimize Huddle request",
    },
    cancel: { id: "huddles.cancel", defaultMessage: "Cancel" },
    decline: { id: "huddles.decline", defaultMessage: "Decline" },
    someone: { id: "huddles.someone", defaultMessage: "Someone" },
    join: { id: "huddles.join", defaultMessage: "Join" },
    calling: { id: "huddles.isCalling", defaultMessage: "is calling" },
  }),
);

export function HuddleRequestView({
  view,
  act,
  error,
  focus,
}: {
  focus: ReturnType<typeof useHuddleRequestFocus>;
  view: HuddleView;
  act(action: HuddleAction): void;
  error?: string | undefined;
}) {
  const caller = view.participants[0];
  return (
    <main
      ref={focus.requestRef}
      className={`${styles.window} ${styles.requestWindow}`}
      aria-label={activeIntl().formatMessage(messages.incoming)}
    >
      <ProfileBackdrop src={caller?.picture} />
      <header className={styles.windowHeader}>
        <div className={styles.windowMinimize}>
          <IconButton
            size="large"
            shape="round"
            variant="ghost"
            aria-label={activeIntl().formatMessage(messages.minimize)}
            onClick={() => act("minimize")}
            icon={<HuddleMinimizeIcon />}
          />
        </div>
      </header>
      <div className={styles.requestBody}>
        {caller && (
          <div className={styles.requestAvatar}>
            <HuddleAvatarMotion participant={caller.key}>
              <Avatar
                size="fill"
                src={caller.picture}
                alt={caller.name}
                fallback={caller.name}
                fallbackContent={
                  <svg
                    className={styles.requestInitial}
                    viewBox="0 0 100 100"
                    aria-hidden="true"
                  >
                    <text
                      x="50"
                      y="50"
                      dy=".35em"
                      textAnchor="middle"
                      fontSize="40"
                      fill="currentColor"
                    >
                      {Array.from(caller.name.trim())[0]?.toUpperCase() || "?"}
                    </text>
                  </svg>
                }
              />
            </HuddleAvatarMotion>
          </div>
        )}
      </div>
      <footer className={styles.windowFooter}>
        {error && (
          <p role="alert" className="text-caption text-secondary">
            {error}
          </p>
        )}
        <div className={`${styles.windowControls} ${styles.requestActions}`}>
          <div className={styles.requestAction}>
            <IconButton
              size="large"
              shape="round"
              variant="glass"
              aria-label={
                view.phase === "connecting"
                  ? activeIntl().formatMessage(messages.cancel)
                  : activeIntl().formatMessage(messages.decline)
              }
              title={
                view.phase === "connecting"
                  ? activeIntl().formatMessage(messages.cancel)
                  : activeIntl().formatMessage(messages.decline)
              }
              ref={focus.cancel}
              onClick={() => act("decline")}
              icon={<PhoneEndIcon className="text-call-leave" />}
            />
          </div>
          <p className={`${styles.requestTitle} text-body-strong text-primary`}>
            <span
              className={styles.requestName}
              title={
                caller?.name ?? activeIntl().formatMessage(messages.someone)
              }
            >
              {caller?.name ?? activeIntl().formatMessage(messages.someone)}
            </span>{" "}
            <span>{activeIntl().formatMessage(messages.calling)}</span>
          </p>
          <div className={styles.requestAction}>
            <IconButton
              size="large"
              shape="round"
              variant="glass"
              aria-label={activeIntl().formatMessage(messages.join)}
              title={activeIntl().formatMessage(messages.join)}
              data-huddle-join=""
              disabled={view.phase === "connecting"}
              onClick={() => {
                focus.cancel.current?.focus({ preventScroll: true });
                act("join");
              }}
              icon={
                <PhoneIcon style={{ color: "var(--affordance-call-join)" }} />
              }
            />
          </div>
        </div>
      </footer>
    </main>
  );
}
