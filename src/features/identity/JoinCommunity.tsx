import { Avatar } from "../../shared/design-system/ui/Avatar";
import { Button } from "../../shared/design-system/ui/Button";
import type { OwnedCommunity } from "./builderlab-account";
import { CommunityUrlField } from "./CommunityUrlField";
import { OnboardingScreen } from "./OnboardingScreen";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: {
      id: "onboarding.join.title",
      defaultMessage: "Connect to a community",
    },
    intro: {
      id: "onboarding.join.intro",
      defaultMessage: "Communities are where you work with people and agents.",
    },
    introWithCreate: {
      id: "onboarding.join.introWithCreate",
      defaultMessage:
        "Communities are where you work with people and agents. Join an existing one or create your own.",
    },
    owned: {
      id: "onboarding.join.owned",
      defaultMessage: "Communities you own",
    },
    connectTo: {
      id: "onboarding.join.connectTo",
      defaultMessage: "Connect to {host}",
    },
    connect: { id: "onboarding.join.connect", defaultMessage: "Connect" },
    create: {
      id: "onboarding.join.create",
      defaultMessage: "Or create a community",
    },
  }),
);

/**
 * First-run landing after setup. The community URL is the live action; a
 * linked account's owned communities are offered as rows that take the same
 * path with their address, and, with `onCreate`, Or create a community sits under Continue.
 */
export function JoinCommunity({
  url,
  onUrlChange,
  onFind,
  owned = [],
  onCreate,
}: {
  url: string;
  onUrlChange: (url: string) => void;
  /** Receives the canonical secure origin, and an invite link's code when one was pasted. */
  onFind: (origin: string, code?: string) => void;
  owned?: readonly OwnedCommunity[] | undefined;
  /** Offers Create a community, where the account may create one. */
  onCreate?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  // The in-app Connect to a community landing's layout (CommunityLanding).
  return (
    <OnboardingScreen
      labelledBy="welcome-title"
      intro={
        <>
          <h1
            id="welcome-title"
            tabIndex={-1}
            className="text-heading text-standard"
          >
            {intl.formatMessage(messages.title)}
          </h1>
          <p className="m-0 text-body text-subtle">
            {intl.formatMessage(
              onCreate ? messages.introWithCreate : messages.intro,
            )}
          </p>
          <div className="mt-10 mb-6 grid w-full max-w-md gap-10 text-left">
            {owned.length > 0 && (
              // min-w-0 keeps a long hostname truncating rather than widening the grid.
              <div className="flex min-w-0 flex-col gap-2">
                <h2 className="m-0 text-body text-subtle">
                  {intl.formatMessage(messages.owned)}
                </h2>
                <ul
                  aria-label={intl.formatMessage(messages.owned)}
                  className="m-0 flex list-none flex-col gap-3 p-0"
                >
                  {owned.map(({ host, url: origin }) => (
                    <li key={origin} className="flex items-center gap-3">
                      <Avatar alt="" fallback={host} />
                      <p className="m-0 min-w-0 flex-1 truncate text-label text-standard">
                        {host}
                      </p>
                      <Button
                        aria-label={intl.formatMessage(messages.connectTo, {
                          host,
                        })}
                        onClick={() => onFind(origin)}
                      >
                        {intl.formatMessage(messages.connect)}
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid gap-3">
              <CommunityUrlField
                url={url}
                onUrlChange={onUrlChange}
                onSubmit={onFind}
                stacked
              />
              {onCreate && (
                <Button
                  size="lg"
                  variant="ghost"
                  data-return-focus="create"
                  onClick={onCreate}
                >
                  {intl.formatMessage(messages.create)}
                </Button>
              )}
            </div>
          </div>
        </>
      }
    >
      {null}
    </OnboardingScreen>
  );
}
