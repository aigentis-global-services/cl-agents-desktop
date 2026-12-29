import { decode } from "nostr-tools/nip19";
import { Button } from "../../shared/design-system/ui/Button";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { CaretRightIcon } from "../../shared/design-system/icons";
import { abbreviatedPublicKey } from "../../shared/identity/public-key";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    savedKey: {
      id: "onboarding.welcomeBack.savedKey",
      defaultMessage: "Saved key",
    },
    welcomeBack: {
      id: "onboarding.welcomeBack.title",
      defaultMessage: "Welcome back",
    },
    continueKey: {
      id: "onboarding.welcomeBack.continueKey",
      defaultMessage: "Continue with this key",
    },
    profile: {
      id: "onboarding.welcomeBack.profile",
      defaultMessage: "Continue with your Colmenis profile.",
    },
    found: {
      id: "onboarding.welcomeBack.found",
      defaultMessage: "We found the key to your account.",
    },
    restoreHint: {
      id: "onboarding.welcomeBack.restoreHint",
      defaultMessage:
        "Your account’s key isn’t on this device. Try restoring it from a backup, or enter its private key.",
    },
    importHint: {
      id: "onboarding.welcomeBack.importHint",
      defaultMessage:
        "Your account’s key isn’t on this device. Enter its private key to continue.",
    },
    signedIn: {
      id: "onboarding.welcomeBack.signedIn",
      defaultMessage: "Signed in as {email}",
    },
    continueWith: {
      id: "onboarding.welcomeBack.continueWith",
      defaultMessage: "Continue with {name}, {label}",
    },
    keyLabel: {
      id: "onboarding.welcomeBack.keyLabel",
      defaultMessage: "{title}, {label}",
    },
    enter: {
      id: "onboarding.welcomeBack.enter",
      defaultMessage: "Enter your private key",
    },
    switch: {
      id: "onboarding.welcomeBack.switch",
      defaultMessage: "Use a different account",
    },
  }),
);

/** Select the linked identity before entering its existing recovery flow. */
export function WelcomeBack({
  npub,
  email,
  profile,
  onDevice,
  onRestore,
  onImport,
  onSwitchAccount,
}: {
  npub: string;
  email?: string | undefined;
  /** The linked key is the one saved on this device. */
  onDevice: boolean;
  profile?: { name: string; picture: string } | undefined;
  onRestore?: (() => void) | undefined;
  onImport: () => void;
  onSwitchAccount: () => void;
}) {
  const intl = activeIntl();
  const name = profile?.name.trim();
  const title = name || intl.formatMessage(messages.savedKey);
  const decoded = decode(npub);
  const label =
    decoded.type === "npub" ? abbreviatedPublicKey(decoded.data) : npub;
  return (
    <>
      <div>
        <h1
          id="welcome-title"
          tabIndex={-1}
          className="text-heading text-standard"
        >
          {intl.formatMessage(
            name ? messages.welcomeBack : messages.continueKey,
          )}
        </h1>
        <p className="mt-2 text-body text-subtle">
          {onDevice
            ? name
              ? intl.formatMessage(messages.profile)
              : intl.formatMessage(messages.found)
            : onRestore
              ? intl.formatMessage(messages.restoreHint)
              : intl.formatMessage(messages.importHint)}
        </p>
        {email && (
          <p className="mt-2 break-words text-body-sm text-subtle">
            {intl.formatMessage(messages.signedIn, { email })}
          </p>
        )}
      </div>
      <div className="grid auto-rows-fr gap-2">
        <Button
          shape="control"
          size="row"
          aria-label={
            name
              ? intl.formatMessage(messages.continueWith, { name, label })
              : intl.formatMessage(messages.keyLabel, { title, label })
          }
          data-return-focus={onRestore ? "restore" : "import"}
          onClick={onRestore ?? onImport}
        >
          <span className="flex w-full items-center gap-3 text-left">
            {(name || profile?.picture) && (
              <Avatar
                alt=""
                src={profile?.picture}
                fallback={name || ""}
                fallbackSurface="panel"
                size="large"
              />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label">{title}</span>
              <span
                className="block whitespace-nowrap text-body-sm text-subtle"
                title={npub}
              >
                {label}
              </span>
            </span>
            <CaretRightIcon size={20} aria-hidden="true" />
          </span>
        </Button>
        {onRestore && !onDevice && (
          // A backup may not hold the key: entering it needn't wait on a restore.
          <Button
            shape="control"
            size="row"
            data-return-focus="import"
            onClick={onImport}
          >
            <span className="flex w-full items-center gap-3 text-left">
              <span className="min-w-0 flex-1 text-label">
                {intl.formatMessage(messages.enter)}
              </span>
              <CaretRightIcon size={20} aria-hidden="true" />
            </span>
          </Button>
        )}
        <Button shape="control" size="row" onClick={onSwitchAccount}>
          <span className="flex w-full items-center gap-3 text-left">
            <span className="min-w-0 flex-1 text-label">
              {intl.formatMessage(messages.switch)}
            </span>
            <CaretRightIcon size={20} aria-hidden="true" />
          </span>
        </Button>
      </div>
    </>
  );
}
