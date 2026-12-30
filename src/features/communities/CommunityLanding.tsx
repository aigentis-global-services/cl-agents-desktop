import { useState, useSyncExternalStore } from "react";
import { Button } from "../../shared/design-system/ui/Button";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import { OnboardingScreen } from "../identity/OnboardingScreen";
import type { SettingsCards } from "../settings/service";
import { CommunityDialog, type JoinReports } from "./CommunityDialog";
import type { FederatedIdentity } from "../federated-identity/service";
import {
  type InviteLink,
  parsePastedInvite,
  pastedInviteError,
} from "./invite-link";
import type { JoinRequest } from "./invite-intent";
import type { Communities } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: {
      id: "onboarding.landing.title",
      defaultMessage: "Join a community",
    },
    paste: {
      id: "onboarding.landing.paste",
      defaultMessage: "Paste an invite link or community URL.",
    },
    label: {
      id: "onboarding.landing.label",
      defaultMessage: "Invite link or community URL",
    },
    join: { id: "onboarding.landing.join", defaultMessage: "Join" },
    create: {
      id: "onboarding.landing.create",
      defaultMessage: "Create a community",
    },
  }),
);

/** The address format shown as a hint; a protocol identifier, not text. */
const URL_PLACEHOLDER = "https://";

/** First run with no community: joining replaces the empty shell. */
export function CommunityLanding({
  communities,
  federatedIdentity,
  invite,
  onInviteClose,
  joinReports,
  settingsCards,
  onJoined,
  onCreate,
}: {
  communities: Communities;
  federatedIdentity?: FederatedIdentity | undefined;
  invite?: (JoinRequest & { requestId: string }) | undefined;
  onInviteClose(requestId: string): void;
  /** The open join dialog's reports to the app: writes and the typed address. */
  joinReports?: JoinReports | undefined;
  settingsCards: Pick<SettingsCards, "subscribe" | "has">;
  onJoined(id: string): void;
  onCreate(): void;
}) {
  const intl = activeIntl();
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState<InviteLink>();
  const hostedAvailable = useSyncExternalStore(settingsCards.subscribe, () =>
    settingsCards.has("block.builderlab/login"),
  );
  const opened = invite ?? joining;
  if (opened)
    return (
      <CommunityDialog
        key={invite ? invite.requestId : `${opened.community} ${opened.code}`}
        communities={communities}
        federatedIdentity={federatedIdentity}
        mode="join"
        onboarding
        {...joinReports}
        submittedDestination={!invite || invite.submitted === true}
        invite={opened}
        onJoined={onJoined}
        close={() => {
          setJoining(undefined);
          if (invite) onInviteClose(invite.requestId);
        }}
      />
    );
  return (
    <OnboardingScreen
      labelledBy="community-landing-title"
      intro={
        <>
          <h1 id="community-landing-title" className="text-heading">
            {intl.formatMessage(messages.title)}
          </h1>
          <form
            className="mt-4 grid w-full max-w-md gap-4 text-left"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              const parsed = parsePastedInvite(link);
              if (parsed) setJoining(parsed);
              else
                setError(
                  pastedInviteError(link, intl.formatMessage(messages.paste)),
                );
            }}
          >
            <Field label={intl.formatMessage(messages.label)} error={error}>
              <Input
                autoFocus
                value={link}
                spellCheck={false}
                autoComplete="off"
                placeholder={URL_PLACEHOLDER}
                onChange={(event) => {
                  setLink(event.target.value);
                  setError("");
                }}
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              variant="prominent"
              disabled={!link.trim()}
            >
              {intl.formatMessage(messages.join)}
            </Button>
          </form>
        </>
      }
    >
      {hostedAvailable && (
        <Button size="lg" variant="subtle" onClick={onCreate}>
          {intl.formatMessage(messages.create)}
        </Button>
      )}
    </OnboardingScreen>
  );
}
