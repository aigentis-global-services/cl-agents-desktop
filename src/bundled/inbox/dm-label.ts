import { formatPublicKey } from "../../shared/identity/public-key";
import {
  dmNamedParticipants,
  sortParticipantNames,
} from "../../features/identity-names/participant-order";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    notes: { id: "inbox.notesToSelf", defaultMessage: "Notes to self" },
    unknown: { id: "inbox.unknownPerson", defaultMessage: "Unknown person" },
  }),
);

/** One label recipe for Activity rows and details; callers own profile reads. */
export function dmLabel(
  participants: readonly string[] | undefined,
  profiles: ReadonlyMap<
    string,
    { name?: string | undefined; isAgent?: true | undefined }
  >,
  resolve: (
    key: string,
    fallback: string,
    candidates?: readonly string[],
  ) => string,
  missing = activeIntl().formatMessage(messages.notes),
) {
  if (!participants) return missing;
  if (!participants.length) return activeIntl().formatMessage(messages.notes);
  // Sort every name before bounding, so the shown three match other surfaces.
  const names = sortParticipantNames(
    dmNamedParticipants(participants, profiles).map((key) =>
      resolve(
        key,
        profiles.get(key)?.name ??
          formatPublicKey(key) ??
          activeIntl().formatMessage(messages.unknown),
        participants,
      ),
    ),
  );
  return (
    names.slice(0, 3).join(", ") +
    (names.length > 3 ? ` +${names.length - 3}` : "")
  );
}
