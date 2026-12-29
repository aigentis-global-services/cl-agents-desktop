import { WarningCircleIcon } from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import type { OwnedCommunity } from "./builderlab-account";
import { WireframePanel } from "./Wireframe";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: { id: "onboarding.keyLost.title", defaultMessage: "Lost your key?" },
    recover: {
      id: "onboarding.keyLost.recover",
      defaultMessage:
        "Check another device where you’re signed in to Colmenis, or look for a backup. Without a copy or a usable backup, we can’t recover your key.",
    },
    startOver: {
      id: "onboarding.keyLost.startOver",
      defaultMessage:
        "Starting over replaces the key linked to your Builderlab account. Your profile, messages, and community access won’t carry over. Your old content won’t be deleted. The new key will be backed up to your Builderlab account automatically. Block can use that copy to restore this key, including anywhere else you use it.",
    },
    owned: {
      id: "onboarding.keyLost.owned",
      defaultMessage: "Communities you own",
    },
    loadFailed: {
      id: "onboarding.keyLost.loadFailed",
      defaultMessage:
        "We couldn’t load your owned communities. Other communities may be affected.",
    },
    others: {
      id: "onboarding.keyLost.others",
      defaultMessage: "Other communities you’ve joined aren’t listed.",
    },
    noRelink: {
      id: "onboarding.keyLost.noRelink",
      defaultMessage: "Your old key can’t be linked again",
    },
    noRelinkDetail: {
      id: "onboarding.keyLost.noRelinkDetail",
      defaultMessage: "Starting over permanently unlinks your old key.",
    },
    back: { id: "onboarding.keyLost.back", defaultMessage: "Go back" },
    start: {
      id: "onboarding.keyLost.start",
      defaultMessage: "Start over with a new key",
    },
  }),
);

/** Recovery guidance and consequences before replacing a linked key.
 * The replacement is automatically backed up after linking. */
export function KeyLost({
  owned,
  onBack,
  onStartOver,
}: {
  /** The communities the old key owns; `undefined` when the list could not be loaded. */
  owned: readonly OwnedCommunity[] | undefined;
  onBack: () => void;
  onStartOver: () => void;
}) {
  const intl = activeIntl();
  return (
    <>
      <div>
        <h1
          id="welcome-title"
          tabIndex={-1}
          className="text-heading text-standard"
        >
          {intl.formatMessage(messages.title)}
        </h1>
        <p className="mt-2 text-body text-subtle">
          {intl.formatMessage(messages.recover)}
        </p>
        <p className="mt-2 text-body text-subtle">
          {intl.formatMessage(messages.startOver)}
        </p>
      </div>
      {(owned === undefined || owned.length > 0) && (
        <WireframePanel>
          <h2 className="m-0 text-body text-subtle">
            {intl.formatMessage(messages.owned)}
          </h2>
          {owned === undefined ? (
            <p className="m-0 text-body text-standard">
              {intl.formatMessage(messages.loadFailed)}
            </p>
          ) : (
            <ul
              aria-label={intl.formatMessage(messages.owned)}
              className="m-0 flex list-none flex-col gap-1 p-0"
            >
              {owned.map(({ host, url }) => (
                <li key={url} className="truncate text-label text-standard">
                  {host}
                </li>
              ))}
            </ul>
          )}
          <p className="m-0 text-body-sm text-subtle">
            {intl.formatMessage(messages.others)}
          </p>
        </WireframePanel>
      )}
      {/* kgoose revokes an unlinked key: binding it again answers 409. */}
      <InlineHeader
        icon={<WarningCircleIcon size={16} aria-hidden="true" />}
        title={intl.formatMessage(messages.noRelink)}
        subtitle={intl.formatMessage(messages.noRelinkDetail)}
      />
      {/* Footer order: secondary first, primary last. */}
      <div data-onboarding-actions="">
        <Button size="lg" onClick={onBack}>
          {intl.formatMessage(messages.back)}
        </Button>
        <Button size="lg" variant="destructive" onClick={onStartOver}>
          {intl.formatMessage(messages.start)}
        </Button>
      </div>
    </>
  );
}
