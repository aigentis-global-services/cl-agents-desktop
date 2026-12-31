// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import type { AdminCommunity } from "../admin/communities";
import { ChannelLinksView } from "./ChannelLinksView";
import { createChannelLinksClient } from "./client";
import { linkRow, linkSession, type Routes } from "./testing";

afterEach(cleanup);

const host: AdminCommunity = {
  id: "host-1",
  name: "Ventas",
  host: "acme-ventas.relay.example",
  role: "admin",
};
const partner: AdminCommunity = {
  id: "partner-1",
  name: "Soporte",
  host: "globex-soporte.relay.example",
  role: "admin",
};

function mount(routes: Routes, community = host) {
  const fake = linkSession(routes);
  const user = userEvent.setup();
  render(
    <ChannelLinksView
      client={createChannelLinksClient(fake.session)}
      communities={[community]}
      community={community}
      channelsOf={() => [{ id: "c9", name: "proyecto" }]}
    />,
  );
  const sent = (route: string) =>
    fake.calls
      .filter((call) => call.route === `channel-links/${route}`)
      .map((call) => call.body);
  return { user, sent };
}

const listed = (...links: unknown[]) => ({
  "channel-links/list": { body: { links } },
});

it("lists a link with its status, reason and guest cap", async () => {
  mount(
    listed(
      linkRow({
        status: "suspended",
        status_reason: "partner_organization_inactive",
        guest_count: 500,
        guest_cap_reached: true,
        approved_by_partner_at: "2026-12-31T11:00:00Z",
      }),
    ),
  );
  const row = await screen.findByRole("listitem", { name: "#clientes-clave" });
  expect(row).toHaveTextContent("Suspended");
  expect(row).toHaveTextContent("The partner organization isn’t active.");
  expect(row).toHaveTextContent("500 of 500 guests");
  expect(row).toHaveTextContent("Guest limit reached");
});

it("approves another organization's link only after the records acknowledgement", async () => {
  const h = mount(
    {
      ...listed(linkRow()),
      "channel-links/approve": { body: { link: linkRow() } },
    },
    partner,
  );
  await h.user.click(
    await screen.findByRole("button", { name: "Approve link" }),
  );
  const dialog = await screen.findByRole("alertdialog");
  const approve = within(dialog).getByRole("button", { name: "Approve link" });
  expect(approve).toBeDisabled();
  await h.user.click(within(dialog).getByRole("checkbox"));
  await h.user.click(approve);
  await waitFor(() =>
    expect(h.sent("approve")).toEqual([
      { link_id: "l1", content_ownership_acknowledged: true },
    ]),
  );
});

it("warns before community knowledge is shared, and turns it off at once", async () => {
  const h = mount({
    ...listed(linkRow({ status: "active" })),
    "channel-links/update": { body: { link: linkRow() } },
  });
  await h.user.click(await screen.findByRole("switch"));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("read passages");
  expect(h.sent("update")).toEqual([]);
  await h.user.click(
    within(dialog).getByRole("button", { name: "Allow community knowledge" }),
  );
  await waitFor(() =>
    expect(h.sent("update")).toEqual([
      { link_id: "l1", allow_community_knowledge: true },
    ]),
  );
});

it("cancels a pending request after confirming", async () => {
  const h = mount({
    ...listed(linkRow()),
    "channel-links/revoke": { body: { revoked: true, link: linkRow() } },
  });
  await h.user.click(
    await screen.findByRole("button", { name: "Cancel request" }),
  );
  await h.user.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Cancel request",
    }),
  );
  await waitFor(() => expect(h.sent("revoke")).toEqual([{ link_id: "l1" }]));
});

it("asks a partner community by its address to join a channel", async () => {
  const h = mount({
    ...listed(),
    "channel-links/request": { status: 201, body: { link: linkRow() } },
  });
  await h.user.click(
    await screen.findByRole("button", { name: "Request a link" }),
  );
  const dialog = await screen.findByRole("dialog");
  await h.user.click(within(dialog).getByRole("combobox", { name: "Channel" }));
  await h.user.click(await screen.findByRole("option", { name: "#proyecto" }));
  await h.user.type(
    within(dialog).getByRole("textbox", { name: "Partner community address" }),
    "wss://Globex-Soporte.relay.example/",
  );
  await h.user.click(
    within(dialog).getByRole("button", { name: "Send request" }),
  );
  await waitFor(() =>
    expect(h.sent("request")).toEqual([
      expect.objectContaining({
        host_community_id: "host-1",
        channel_id: "c9",
        partner_community_host: "globex-soporte.relay.example",
      }),
    ]),
  );
});
