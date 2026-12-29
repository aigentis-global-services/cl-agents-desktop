import { useState, type Ref } from "react";
import { Field } from "../../shared/design-system/ui/Field";
import { Input } from "../../shared/design-system/ui/Input";
import { AvatarEditor } from "../profiles/AvatarEditor";
import { profilePictureError } from "../profiles/avatar-upload";
import type { PersonalProfile } from "./service";
import type { VerifiedProfile } from "../relay/verified-profile";
import { PROFILE_ABOUT_MAX_LENGTH } from "./service";
import { Textarea } from "../../shared/design-system/ui/Textarea";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    displayName: {
      id: "onboarding.profileFields.displayName",
      defaultMessage: "Display name",
    },
    verified: {
      id: "onboarding.profileFields.verified",
      defaultMessage:
        "{checked, select, true {Name verified by {issuer}} other {Cached verification from {issuer}}}{hasUser, select, true { · @{username}} other {}}",
    },
    about: {
      id: "onboarding.profileFields.about",
      defaultMessage: "Profile description (optional)",
    },
    count: {
      id: "onboarding.profileFields.count",
      defaultMessage: "{count} of {max} characters",
    },
    tooLong: {
      id: "onboarding.profileFields.tooLong",
      defaultMessage:
        "Shorten the description to {max} characters before saving.",
    },
  }),
);

export function profilesEqual(left: PersonalProfile, right: PersonalProfile) {
  return (
    left.name === right.name &&
    left.picture === right.picture &&
    (left.about ?? "") === (right.about ?? "")
  );
}

export function canSaveProfile(profile: PersonalProfile) {
  return (
    !!profile.name.trim() &&
    !profilePictureError(profile.picture) &&
    (profile.about?.length ?? 0) <= PROFILE_ABOUT_MAX_LENGTH
  );
}

export function ProfileFields({
  profile,
  onChange,
  disabled = false,
  community,
  onBusyChange,
  showAvatar = true,
  showAbout = true,
  emptyAvatarStyle,
  autoFocus = false,
  nameRef,
  verifiedName,
}: {
  profile: PersonalProfile;
  onChange(profile: PersonalProfile): void;
  disabled?: boolean;
  community?: string | undefined;
  onBusyChange?(busy: boolean): void;
  showAvatar?: boolean;
  showAbout?: boolean;
  emptyAvatarStyle?: "dotted-circle";
  /** Focuses the display name on mount, for pages whose only task is this form. */
  autoFocus?: boolean;
  nameRef?: Ref<HTMLInputElement>;
  /** A relay-verified name replaces the editable display name. */
  verifiedName?:
    | {
        name: string;
        username?: string;
        issuerLabel: string;
        status: VerifiedProfile["status"];
      }
    | undefined;
}) {
  const intl = activeIntl();
  // A simplified form must still let people repair an invalid saved description.
  const [repairAbout] = useState(
    () => (profile.about?.length ?? 0) > PROFILE_ABOUT_MAX_LENGTH,
  );
  return (
    <div className="grid gap-4">
      {showAvatar && (
        <AvatarEditor
          personal
          emptyStyle={emptyAvatarStyle}
          value={profile.picture}
          name={profile.name}
          community={community}
          disabled={disabled}
          onBusyChange={onBusyChange}
          onChange={(picture) => onChange({ ...profile, picture })}
        />
      )}
      <Field
        label={intl.formatMessage(messages.displayName)}
        description={
          verifiedName
            ? intl.formatMessage(messages.verified, {
                checked: String(verifiedName.status === "checked"),
                issuer: verifiedName.issuerLabel,
                hasUser: String(
                  !!verifiedName.username &&
                    verifiedName.username !== verifiedName.name,
                ),
                username: verifiedName.username ?? "",
              })
            : undefined
        }
      >
        <Input
          ref={nameRef}
          autoComplete="nickname"
          spellCheck={false}
          autoFocus={autoFocus}
          required
          disabled={disabled}
          readOnly={!!verifiedName}
          value={verifiedName?.name ?? profile.name}
          maxLength={100}
          onChange={(event) =>
            onChange({ ...profile, name: event.target.value })
          }
        />
      </Field>
      {(showAbout || repairAbout) && (
        <Field
          label={intl.formatMessage(messages.about)}
          description={intl.formatMessage(messages.count, {
            count: String(profile.about?.length ?? 0),
            max: String(PROFILE_ABOUT_MAX_LENGTH),
          })}
          error={
            (profile.about?.length ?? 0) > PROFILE_ABOUT_MAX_LENGTH
              ? intl.formatMessage(messages.tooLong, {
                  max: String(PROFILE_ABOUT_MAX_LENGTH),
                })
              : undefined
          }
        >
          <Textarea
            rows={3}
            disabled={disabled}
            value={profile.about ?? ""}
            onChange={(event) =>
              onChange({ ...profile, about: event.target.value })
            }
          />
        </Field>
      )}
    </div>
  );
}
