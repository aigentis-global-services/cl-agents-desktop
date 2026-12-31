import { expect, it } from "vitest";
import { ChannelLinkError, createChannelLinksClient } from "./client";
import { linkRow, linkSession } from "./testing";

const signal = () => new AbortController().signal;

it("reads a community's links across pages and skips rows it cannot name", async () => {
  const fake = linkSession({
    "channel-links/list": (body) =>
      body.cursor
        ? { body: { links: [linkRow({ link_id: "l2", status: "frozen" })] } }
        : {
            body: {
              links: [linkRow(), { link_id: "no-sides" }],
              next_cursor: "more",
            },
          },
  });
  const links = await createChannelLinksClient(fake.session).list(
    "host-1",
    signal(),
  );
  expect(links.map((link) => [link.id, link.status])).toEqual([
    ["l1", "pending"],
    ["l2", "unknown"],
  ]);
  expect(links[0]?.host.organizationName).toBe("Acme");
  expect(fake.calls.map((call) => call.body)).toEqual([
    { community_id: "host-1", limit: 100 },
    { community_id: "host-1", limit: 100, cursor: "more" },
  ]);
});

it("answers that channel links are off when the routes are not served", async () => {
  const off = createChannelLinksClient(linkSession({}).session);
  expect(await off.mine(signal())).toBeUndefined();
  const on = createChannelLinksClient(
    linkSession({ "channel-links/mine": { body: { channels: [] } } }).session,
  );
  expect(await on.mine(signal())).toEqual([]);
});

it("sends the contract's request shapes", async () => {
  const fake = linkSession({
    "channel-links/request": { status: 201, body: { link: linkRow() } },
    "channel-links/approve": { body: { link: linkRow() } },
    "channel-links/update": { body: { link: linkRow() } },
    "channel-links/revoke": { body: { revoked: true, link: linkRow() } },
  });
  const client = createChannelLinksClient(fake.session);
  await client.request(
    {
      hostCommunityId: "host-1",
      channelId: "c1",
      partnerCommunityHost: "globex-soporte.relay.example",
      allowCommunityKnowledge: false,
      idempotencyKey: "key",
    },
    signal(),
  );
  await client.approve("l1", true, signal());
  await client.approve("l1", false, signal());
  await client.setCommunityKnowledge("l1", true, signal());
  await client.revoke("l1", signal());
  expect(fake.calls).toEqual([
    {
      route: "channel-links/request",
      body: {
        host_community_id: "host-1",
        channel_id: "c1",
        partner_community_host: "globex-soporte.relay.example",
        idempotency_key: "key",
      },
    },
    {
      route: "channel-links/approve",
      body: { link_id: "l1", content_ownership_acknowledged: true },
    },
    { route: "channel-links/approve", body: { link_id: "l1" } },
    {
      route: "channel-links/update",
      body: { link_id: "l1", allow_community_knowledge: true },
    },
    { route: "channel-links/revoke", body: { link_id: "l1" } },
  ]);
});

it("words a refusal by its code and reason", async () => {
  const fake = linkSession({
    "channel-links/request": {
      status: 409,
      body: {
        error: {
          code: "limit_reached",
          reason: "links_per_channel",
          limit: 5,
          message: "server text",
        },
      },
    },
  });
  const failure = await createChannelLinksClient(fake.session)
    .request(
      {
        hostCommunityId: "h",
        channelId: "c",
        partnerCommunityHost: "p.example",
        allowCommunityKnowledge: false,
        idempotencyKey: "k",
      },
      signal(),
    )
    .catch((error: unknown) => error);
  expect(failure).toBeInstanceOf(ChannelLinkError);
  expect((failure as ChannelLinkError).message).toBe(
    "The channel already has the maximum of 5 links.",
  );
});
