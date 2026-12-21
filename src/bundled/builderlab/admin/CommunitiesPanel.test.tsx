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
import { ToastProvider } from "../../../shared/design-system/ui/Toast";
import { AdminPanel } from "./AdminPanel";
import { communitiesSource, type AdminCommunity } from "./communities";
import { adminFixture } from "./testing";
import {
  AGENT_OPS,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
} from "./wire-fixtures";

afterEach(cleanup);

const general: AdminCommunity = {
  id: COMMUNITY_GENERAL,
  name: "General",
  host: "acme-general.relay.colmenis.ai",
  role: "admin",
};
const design: AdminCommunity = {
  id: COMMUNITY_DESIGN,
  name: "Design",
  host: "acme-design.relay.colmenis.ai",
  role: "admin",
};

function mount(communities: AdminCommunity[] | undefined = [general, design]) {
  const h = adminFixture();
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AdminPanel
        client={h.client}
        communities={{ list: async () => communities }}
      />
    </ToastProvider>,
  );
  return { ...h, user };
}
const calls = (h: ReturnType<typeof mount>, route: string) =>
  h.fake.state.calls.filter((call) => call.route === route);
const dialog = (name: RegExp | string) => screen.findByRole("dialog", { name });

it("keeps the Workspaces section while Builderlab names no communities", async () => {
  mount([]);
  expect(await screen.findByRole("tab", { name: "Workspaces" })).toBeVisible();
  expect(screen.queryByRole("tab", { name: "Community settings" })).toBeNull();
});

it("replaces Workspaces by Community settings once the organization's communities are known", async () => {
  mount();
  expect(
    await screen.findByRole("tab", { name: "Community settings" }),
  ).toBeVisible();
  expect(screen.queryByRole("tab", { name: "Workspaces" })).toBeNull();
});

it("reads only the organization's active communities from the joined list", async () => {
  const source = communitiesSource({
    joined: async () => ({
      truncated: false,
      communities: [
        { ...base("a"), organizationId: "org-1" },
        { ...base("b"), organizationId: "org-2" },
        { ...base("c"), organizationId: "org-1", archived: true },
        base("d"),
      ],
    }),
  });
  const found = await source.list("org-1", new AbortController().signal);
  expect(found.map((c) => c.id)).toEqual(["a"]);
});
const base = (id: string) => ({
  id,
  slug: id,
  name: id,
  host: `${id}.relay.example`,
  role: "admin" as const,
  archived: false,
});

it("edits a community's settings and sends only what changed with its revision", async () => {
  const h = mount();
  await h.user.click(
    await screen.findByRole("tab", { name: "Community settings" }),
  );
  const button = await screen.findByRole("button", {
    name: "Settings of General",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await h.user.click(button);
  const form = await dialog("Settings of General");
  const budget = within(form).getByRole("textbox", {
    name: /Local agent budget/,
  });
  await h.user.clear(budget);
  await h.user.type(budget, "40");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "communities/settings/update")[0]?.body).toEqual({
    org_id: expect.any(String),
    community_id: COMMUNITY_GENERAL,
    expected_revision: 4,
    local_gateway: { monthly_budget_usd: 40 },
  });
  expect(h.fake.state.communities.get(COMMUNITY_GENERAL)?.revision).toBe(5);
});

it("does not overwrite another admin's change and offers the latest", async () => {
  const h = mount();
  await h.user.click(
    await screen.findByRole("tab", { name: "Community settings" }),
  );
  const button = await screen.findByRole("button", {
    name: "Settings of General",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await h.user.click(button);
  const form = await dialog("Settings of General");
  const stored = h.fake.state.communities.get(COMMUNITY_GENERAL);
  if (!stored) throw new Error("fixture");
  stored.revision = 5;
  stored.local_gateway = { monthly_budget_usd: 99 };
  const budget = within(form).getByRole("textbox", {
    name: /Local agent budget/,
  });
  await h.user.clear(budget);
  await h.user.type(budget, "40");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  expect(
    await within(form).findByText(/someone else changed this/i),
  ).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Load the latest changes" }),
  );
  const latest = await dialog("Settings of General");
  expect(
    within(latest).getByRole("textbox", { name: /Local agent budget/ }),
  ).toHaveValue("99");
  expect(stored.local_gateway).toEqual({ monthly_budget_usd: 99 });
});

it("copies an agent to another community with one key across a retry", async () => {
  const h = mount();
  await h.user.click(await screen.findByRole("tab", { name: "Agents" }));
  await h.user.click(
    await screen.findByRole("button", {
      name: "Copy Ops helper to another community",
    }),
  );
  const form = await dialog(/Copy Ops helper/);
  await h.user.click(within(form).getByRole("button", { name: "Copy agent" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [call] = calls(h, "agents/duplicate");
  expect(call?.body).toMatchObject({
    agent_id: AGENT_OPS,
    target_community_id: COMMUNITY_DESIGN,
    idempotency_key: expect.any(String),
  });
  expect(call?.body).not.toHaveProperty("agent_name");
  const copy = h.fake.state.agents.find((a) => a.duplicated_from === AGENT_OPS);
  expect(copy?.status).toBe("unattested");
  expect(copy?.community_id).toBe(COMMUNITY_DESIGN);
  expect(
    h.fake.state.agents.find((a) => a.agent_id === AGENT_OPS),
  ).toBeDefined();
});

it("says when the owner already has an agent with that name there", async () => {
  const h = mount();
  await h.user.click(await screen.findByRole("tab", { name: "Agents" }));
  await h.user.click(
    await screen.findByRole("button", {
      name: "Copy Ops helper to another community",
    }),
  );
  const form = await dialog(/Copy Ops helper/);
  h.fake.state.agents.push({
    ...(h.fake.state.agents[0] ?? {}),
    agent_id: "other",
    community_id: COMMUNITY_DESIGN,
  });
  await h.user.click(within(form).getByRole("button", { name: "Copy agent" }));
  expect(await within(form).findByText(/already has an agent/i)).toBeVisible();
  expect(h.fake.state.agents.filter((a) => a.duplicated_from)).toHaveLength(0);
});

it("offers no copy action without a second community", async () => {
  const h = mount([general]);
  await h.user.click(await screen.findByRole("tab", { name: "Agents" }));
  await screen.findByText("Ops helper");
  expect(screen.queryByRole("button", { name: /Copy Ops helper/ })).toBeNull();
});
