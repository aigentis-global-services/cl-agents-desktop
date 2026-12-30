import { useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BuilderlabLogoIcon } from "../../../shared/design-system/icons";
import { Button } from "../../../shared/design-system/ui/Button";
import type { BuilderlabSession } from "../session";
import { richMessage } from "../../../features/identity/rich-message";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    open: {
      id: "auth.identityRow.open",
      defaultMessage: "Open Builderlab settings",
    },
    title: {
      id: "auth.identityRow.title",
      defaultMessage:
        "Builderlab uses your {provider} sign-in. Manage remote agents and hosted communities in its settings.",
    },
    connected: {
      id: "auth.identityRow.connected",
      defaultMessage: "Connected to {logo} Builderlab",
    },
    connect: {
      id: "auth.identityRow.connect",
      defaultMessage: "Connect to {logo} Builderlab",
    },
    attention: {
      id: "auth.identityRow.attention",
      defaultMessage: "Needs attention",
    },
  }),
);

/** Observe the existing session; Identity never starts a second account read. */
export function BuilderlabIdentityRow({
  session,
  active,
  openSettings,
}: {
  session: BuilderlabSession;
  active(): boolean;
  openSettings(): void;
}) {
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const intl = activeIntl();
  const reducedMotion = useReducedMotion();
  if (state.status === "pending") return null;
  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      // Match duration-settle / easing-settle, as in the shared Accordion.
      transition={{
        duration: reducedMotion ? 0 : 0.22,
        ease: [0.645, 0.045, 0.355, 1],
      }}
    >
      <span className="inline-flex max-w-full flex-wrap items-center gap-2">
        <Button
          size="inline"
          variant="link"
          style={{ maxWidth: "100%" }}
          aria-label={intl.formatMessage(messages.open)}
          title={intl.formatMessage(messages.title, {
            provider: session.providerName ?? "Builderlab",
          })}
          onClick={() => {
            if (active()) openSettings();
          }}
        >
          <span className="whitespace-normal">
            {richMessage(
              intl,
              state.status === "signed-in"
                ? messages.connected
                : messages.connect,
              {
                logo: (
                  <BuilderlabLogoIcon
                    className="inline-block size-3 align-middle"
                    aria-hidden="true"
                  />
                ),
              },
            )}
          </span>
        </Button>
        {state.error && (
          <span role="status" className="text-caption text-subtle">
            {intl.formatMessage(messages.attention)}
          </span>
        )}
      </span>
    </motion.div>
  );
}
