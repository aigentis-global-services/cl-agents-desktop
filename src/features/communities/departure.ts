import { requestLeave, type LeaveOutcome } from "./api";
import type { PurgeFailure } from "./device-state";
import type { Communities, Membership } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    removed: {
      id: "onboarding.departure.removed",
      defaultMessage:
        "{name} was removed from this device. Your membership wasn’t changed. You can add it again later.{residue, select, true { Some saved data couldn’t be cleared.} other {}}",
    },
    absent: {
      id: "onboarding.departure.absent",
      defaultMessage:
        "You were no longer a member of {name}, so it was removed from this device.{residue, select, true { Some saved data couldn’t be cleared.} other {}}",
    },
    banned: {
      id: "onboarding.departure.banned",
      defaultMessage:
        "You’re currently banned from {name}, so the leave was refused. It was removed from this device and can be added again by its URL if access is restored.{residue, select, true { Some saved data couldn’t be cleared.} other {}}",
    },
    left: {
      id: "onboarding.departure.left",
      defaultMessage:
        "Left {name}.{residue, select, true { Some saved data couldn’t be cleared.} other {}}",
    },
    removeFailed: {
      id: "onboarding.departure.removeFailed",
      defaultMessage:
        "Couldn’t remove {name} from this device{hasReason, select, true { ({reason})} other {}}. Try again.",
    },
    cleanupAbsent: {
      id: "onboarding.departure.cleanupAbsent",
      defaultMessage:
        "The relay no longer had a membership for {name}, but this device couldn’t finish removing it{hasReason, select, true { ({reason})} other {}}. Try again.",
    },
    cleanupBanned: {
      id: "onboarding.departure.cleanupBanned",
      defaultMessage:
        "The leave was refused because you’re currently banned from {name}, and this device couldn’t finish removing it{hasReason, select, true { ({reason})} other {}}. Try again.",
    },
    cleanupLeft: {
      id: "onboarding.departure.cleanupLeft",
      defaultMessage:
        "Left {name}, but this device couldn’t finish cleaning up{hasReason, select, true { ({reason})} other {}}. Leave it again to finish.",
    },
    ownerLeave: {
      id: "onboarding.departure.ownerLeave",
      defaultMessage: "The relay owner can’t leave {name}.",
    },
    leaveFailed: {
      id: "onboarding.departure.leaveFailed",
      defaultMessage:
        "Couldn’t leave {name}. Check your connection and try again.",
    },
  }),
);

export class CommunityDepartureError extends Error {
  constructor(
    readonly phase: "relay" | "device",
    readonly reason: unknown,
    readonly outcome?: LeaveOutcome,
  ) {
    super(reason instanceof Error ? reason.message : String(reason), {
      cause: reason,
    });
  }
}

export type DeviceRemovalResult = Readonly<{
  membership: Membership;
  wasSelected: boolean;
  residue: readonly PurgeFailure[];
}>;
export type CommunityLeaveResult = DeviceRemovalResult &
  Readonly<{ outcome: LeaveOutcome }>;

async function forgetCommunityOnDevice(
  communities: Communities,
  membership: Membership,
  purge: boolean,
): Promise<DeviceRemovalResult> {
  const wasSelected = communities.snapshot().selected === membership.id;
  const residue = await communities.leave(membership.id, { purge });
  return { membership, wasSelected, residue };
}

export async function removeCommunityFromDevice(
  communities: Communities,
  membership: Membership,
): Promise<DeviceRemovalResult> {
  try {
    return await forgetCommunityOnDevice(communities, membership, true);
  } catch (error) {
    throw new CommunityDepartureError("device", error);
  }
}

/** Publishes first. Local cleanup starts only after the relay has settled the
 * membership, reported it absent, or denied the viewer as banned. */
export async function leaveCommunity(
  communities: Communities,
  membership: Membership,
): Promise<CommunityLeaveResult> {
  const viewer = communities.snapshot().viewer;
  let outcome: LeaveOutcome;
  try {
    outcome = await requestLeave(membership.id);
  } catch (error) {
    throw new CommunityDepartureError("relay", error);
  }
  try {
    if (communities.snapshot().viewer !== viewer)
      throw new Error("Account changed before device cleanup");
    return {
      ...(await forgetCommunityOnDevice(
        communities,
        membership,
        // A banned viewer remains a relay member and may regain access later.
        outcome !== "access-revoked",
      )),
      outcome,
    };
  } catch (error) {
    throw new CommunityDepartureError("device", error, outcome);
  }
}

export type DepartureIntent = "leave" | "remove";
export type Departure =
  | (DeviceRemovalResult & Readonly<{ intent: "remove" }>)
  | (CommunityLeaveResult & Readonly<{ intent: "leave" }>);

/** Runs the chosen departure. Removal never contacts the relay, so it stays
 * available for a community whose relay can no longer be reached. */
export async function departCommunity(
  communities: Communities,
  membership: Membership,
  intent: DepartureIntent,
): Promise<Departure> {
  return intent === "remove"
    ? { intent, ...(await removeCommunityFromDevice(communities, membership)) }
    : { intent, ...(await leaveCommunity(communities, membership)) };
}

/** The notice for a finished departure and its toast tone. Removal only
 * follows a leave its relay never settled, which may still have applied, so
 * the notice cannot claim the membership is unchanged. */
export function departedText(
  name: string,
  departure: Departure,
): [string, "success" | "info"] {
  const residue = departure.residue.length > 0;
  if (departure.intent === "remove") {
    const removed = `${name} was removed from this device. Its relay didn’t confirm the leave, so you may still be a member.`;
    return [
      residue ? `${removed} Some saved data couldn’t be cleared.` : removed,
      "success",
    ];
  }
  return [
    leftCommunityText(name, departure.outcome, residue),
    departure.outcome === "left" ? "success" : "info",
  ];
}

/** Once the relay accepts a leave, a device persistence failure has different
 * recovery copy from a request it never settled. */
export function departureFailureText(
  name: string,
  intent: DepartureIntent,
  error: unknown,
) {
  const departure =
    error instanceof CommunityDepartureError ? error : undefined;
  if (intent === "remove")
    return deviceRemovalFailureText(name, departure?.reason ?? error);
  return departure?.phase === "device"
    ? leaveCleanupFailureText(name, departure.reason, departure.outcome)
    : leaveCommunityFailureText(name, departure?.reason ?? error);
}

export function removedFromDeviceText(name: string, residue: boolean) {
  return activeIntl().formatMessage(messages.removed, {
    name,
    residue: String(residue),
  });
}

/** What the relay settled, plus whether any saved data outlived the purge. */
export function leftCommunityText(
  name: string,
  outcome: LeaveOutcome,
  residue: boolean,
) {
  return activeIntl().formatMessage(
    outcome === "already-absent"
      ? messages.absent
      : outcome === "access-revoked"
        ? messages.banned
        : messages.left,
    { name, residue: String(residue) },
  );
}

export function deviceRemovalFailureText(name: string, error: unknown) {
  const reason =
    wordsOf(error instanceof Error ? error.cause : undefined) || wordsOf(error);
  return activeIntl().formatMessage(messages.removeFailed, {
    name,
    hasReason: String(!!reason),
    reason: reason.replace(/\.$/, ""),
  });
}

/** The relay has answered; only the device record failed before it changed. */
export function leaveCleanupFailureText(
  name: string,
  error: unknown,
  outcome: LeaveOutcome = "left",
) {
  const reason = (
    wordsOf(error instanceof Error ? error.cause : undefined) || wordsOf(error)
  ).replace(/\.$/, "");
  return activeIntl().formatMessage(
    outcome === "already-absent"
      ? messages.cleanupAbsent
      : outcome === "access-revoked"
        ? messages.cleanupBanned
        : messages.cleanupLeft,
    { name, hasReason: String(!!reason), reason },
  );
}

const OWNER_REFUSAL = "invalid: relay owner cannot leave";

/** A leave the relay never settled, other than refusing its owner: the
 * membership may stand, but the device can still forget the community. */
export function leaveUnsettled(error: unknown) {
  return (
    error instanceof CommunityDepartureError &&
    error.phase === "relay" &&
    error.message !== OWNER_REFUSAL
  );
}

export function leaveCommunityFailureText(name: string, error: unknown) {
  const reason = error instanceof Error ? error.message : "";
  const intl = activeIntl();
  if (reason === OWNER_REFUSAL)
    return intl.formatMessage(messages.ownerLeave, { name });
  return intl.formatMessage(messages.leaveFailed, { name });
}

const wordsOf = (error: unknown) =>
  error instanceof Error
    ? error.message
    : typeof error === "string"
      ? error
      : "";
