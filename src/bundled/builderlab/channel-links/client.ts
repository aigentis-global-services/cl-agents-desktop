import type { HostResponse } from "../../../features/host/service";
import { errorMessage } from "../../../i18n/errors";
import { activeIntl } from "../../../i18n/intl";
import type { BuilderlabSession, Credential } from "../session";

/** The most links a channel and a community may hold, and guests a link may
 * grant (linked channels ADR D133). The server enforces them. */
export const LINKS_PER_CHANNEL = 5;
export const LINKS_PER_COMMUNITY = 20;
export const GUESTS_PER_LINK = 500;

export type LinkStatus =
  | "pending"
  | "active"
  | "suspended"
  | "revoked"
  | "expired"
  | "unknown";

export type LinkSide = Readonly<{
  communityId: string;
  communityName: string;
  communityHost: string;
  organizationName: string;
}>;

export type ChannelLink = Readonly<{
  id: string;
  status: LinkStatus;
  statusReason: string | undefined;
  crossOrganization: boolean;
  host: LinkSide;
  channelId: string;
  channelName: string | undefined;
  partner: LinkSide;
  allowCommunityKnowledge: boolean;
  guestCount: number;
  guestCapReached: boolean;
  hostApproved: boolean;
  partnerApproved: boolean;
}>;

/** A channel of another community the person takes part in through a link. */
export type SharedLinkChannel = Readonly<{
  linkId: string;
  hostCommunityId: string;
  hostCommunityName: string;
  communityHost: string;
  relayUrl: string;
  hostOrganizationName: string;
  channelId: string;
  channelName: string;
}>;

export type LinkParticipant = Readonly<{
  pubkey: string;
  organizationName: string;
}>;

const STATUSES = new Set<LinkStatus>([
  "pending",
  "active",
  "suspended",
  "revoked",
  "expired",
]);

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;
const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

function parseSide(value: unknown): LinkSide | undefined {
  const side = record(value);
  const communityId = text(side?.community_id);
  const communityHost = text(side?.community_host);
  if (!side || !communityId || !communityHost) return undefined;
  return {
    communityId,
    communityHost,
    communityName: text(side.community_name) ?? communityHost,
    organizationName: text(side.organization_name) ?? communityHost,
  };
}

function parseLink(value: unknown): ChannelLink | undefined {
  const row = record(value);
  const id = text(row?.link_id);
  const channelId = text(row?.channel_id);
  const host = parseSide(row?.host);
  const partner = parseSide(row?.partner);
  if (!row || !id || !channelId || !host || !partner) return undefined;
  const status = row.status as LinkStatus;
  return {
    id,
    status: STATUSES.has(status) ? status : "unknown",
    statusReason: text(row.status_reason),
    crossOrganization: row.cross_organization === true,
    host,
    channelId,
    channelName: text(row.channel_name),
    partner,
    allowCommunityKnowledge: row.allow_community_knowledge === true,
    guestCount: typeof row.guest_count === "number" ? row.guest_count : 0,
    guestCapReached: row.guest_cap_reached === true,
    hostApproved: !!text(row.approved_by_host_at),
    partnerApproved: !!text(row.approved_by_partner_at),
  };
}

function parseShared(value: unknown): SharedLinkChannel | undefined {
  const row = record(value);
  const linkId = text(row?.link_id);
  const hostCommunityId = text(row?.host_community_id);
  const communityHost = text(row?.community_host);
  const channelId = text(row?.channel_id);
  if (!row || !linkId || !hostCommunityId || !communityHost || !channelId)
    return undefined;
  return {
    linkId,
    hostCommunityId,
    hostCommunityName: text(row.host_community_name) ?? communityHost,
    communityHost,
    relayUrl: text(row.relay_url) ?? `wss://${communityHost}`,
    hostOrganizationName: text(row.host_organization_name) ?? communityHost,
    channelId,
    channelName: text(row.channel_name) ?? channelId.slice(0, 8),
  };
}

const rows = <T>(
  value: unknown,
  parse: (row: unknown) => T | undefined,
): T[] =>
  Array.isArray(value)
    ? value.flatMap((row) => {
        const parsed = parse(row);
        return parsed ? [parsed] : [];
      })
    : [];

/** A refusal or failure of a channel-link route, worded for the person. */
export class ChannelLinkError extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
    readonly code: string | undefined,
  ) {
    super(message);
  }
}

function refusal(status: number, body: string): ChannelLinkError {
  let error: Record<string, unknown> | undefined;
  try {
    error = record(JSON.parse(body)?.error);
  } catch {
    // Worded from the status.
  }
  const code = text(error?.code);
  const reason = text(error?.reason);
  const message = text(error?.message);
  const limit = error?.limit;
  return new ChannelLinkError(
    errorMessage(activeIntl(), {
      ...(code ? { code } : {}),
      ...(reason ? { reason } : {}),
      ...(message ? { message } : {}),
      ...(typeof limit === "number" ? { limit } : {}),
    }),
    status,
    code,
  );
}

/**
 * The `channel-links` routes of the signed-in Builderlab account (server
 * contract §6 "Channel links"). The server serves them only with channel
 * links on: `mine` answers `undefined` otherwise, and no screen shows them.
 */
export function createChannelLinksClient(session: BuilderlabSession) {
  function check(credential: Credential, signal: AbortSignal) {
    signal.throwIfAborted();
    if (
      session.snapshot().status !== "signed-in" ||
      session.credential() !== credential
    )
      throw new DOMException("Builderlab session changed.", "AbortError");
  }
  async function send(
    route: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
  ): Promise<HostResponse> {
    signal.throwIfAborted();
    const credential = session.credential();
    let response: HostResponse;
    try {
      response = await session.request(credential, {
        path: `/v1/colmenis/channel-links/${route}`,
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
    } catch {
      check(credential, signal);
      throw new ChannelLinkError(
        errorMessage(activeIntl(), { code: "temporarily_unavailable" }),
        undefined,
        undefined,
      );
    }
    check(credential, signal);
    return response;
  }
  function read(response: HostResponse): Record<string, unknown> {
    if (response.status < 200 || response.status >= 300)
      throw refusal(response.status, response.body);
    try {
      const value = record(JSON.parse(response.body));
      if (value) return value;
    } catch {
      // Reported below.
    }
    throw new ChannelLinkError(
      errorMessage(activeIntl(), {}),
      response.status,
      undefined,
    );
  }
  const post = async (
    route: string,
    body: Record<string, unknown>,
    signal: AbortSignal,
  ) => read(await send(route, body, signal));

  return {
    /** The linked channels of other communities the person takes part in;
     * `undefined` where channel links are not served. */
    async mine(signal: AbortSignal): Promise<SharedLinkChannel[] | undefined> {
      const response = await send("mine", {}, signal);
      if (response.status === 404) return undefined;
      return rows(read(response).channels, parseShared);
    },
    /** Every link of a community, on both sides. */
    async list(
      communityId: string,
      signal: AbortSignal,
    ): Promise<ChannelLink[]> {
      const links: ChannelLink[] = [];
      let cursor: string | undefined;
      do {
        const value = await post(
          "list",
          {
            community_id: communityId,
            limit: 100,
            ...(cursor ? { cursor } : {}),
          },
          signal,
        );
        links.push(...rows(value.links, parseLink));
        cursor = text(value.next_cursor);
      } while (cursor);
      return links;
    },
    async request(
      input: {
        hostCommunityId: string;
        channelId: string;
        partnerCommunityHost: string;
        allowCommunityKnowledge: boolean;
        idempotencyKey: string;
      },
      signal: AbortSignal,
    ): Promise<void> {
      await post(
        "request",
        {
          host_community_id: input.hostCommunityId,
          channel_id: input.channelId,
          partner_community_host: input.partnerCommunityHost,
          ...(input.allowCommunityKnowledge
            ? { allow_community_knowledge: true }
            : {}),
          idempotency_key: input.idempotencyKey,
        },
        signal,
      );
    },
    async approve(
      linkId: string,
      contentOwnershipAcknowledged: boolean,
      signal: AbortSignal,
    ): Promise<void> {
      await post(
        "approve",
        {
          link_id: linkId,
          ...(contentOwnershipAcknowledged
            ? { content_ownership_acknowledged: true }
            : {}),
        },
        signal,
      );
    },
    async setCommunityKnowledge(
      linkId: string,
      allow: boolean,
      signal: AbortSignal,
    ): Promise<void> {
      await post(
        "update",
        { link_id: linkId, allow_community_knowledge: allow },
        signal,
      );
    },
    async revoke(linkId: string, signal: AbortSignal): Promise<void> {
      await post("revoke", { link_id: linkId }, signal);
    },
    /** The partner people's keys in a linked channel, with their
     * organizations, for the "External" badge. */
    async participants(
      communityId: string,
      channelId: string,
      signal: AbortSignal,
    ): Promise<LinkParticipant[]> {
      const value = await post(
        "participants",
        { community_id: communityId, channel_id: channelId },
        signal,
      );
      return rows(value.participants, (row) => {
        const entry = record(row);
        const pubkey = text(entry?.pubkey);
        const organizationName = text(entry?.organization_name);
        return pubkey && organizationName
          ? { pubkey, organizationName }
          : undefined;
      });
    },
  };
}
export type ChannelLinksClient = ReturnType<typeof createChannelLinksClient>;
