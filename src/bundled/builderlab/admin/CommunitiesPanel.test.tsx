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
import {
  communitiesSource,
  type AdminCommunity,
  type AdminScope,
} from "./communities";
import { adminFixture } from "./testing";
import {
  AGENT_OPS,
  AGENT_RESEARCH,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  WS_OPS,
  WS_RESEARCH,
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

function mount(
  communities: AdminCommunity[] | undefined = [general, design],
  options?: Parameters<typeof adminFixture>[0],
  scope: AdminScope = "organization",
) {
  const h = adminFixture(options);
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AdminPanel
        client={h.client}
        communities={{
          list: async () => communities,
          scope: async () => scope,
        }}
      />
    </ToastProvider>,
  );
  return { ...h, user };
}
async function pick(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole("combobox", { name: "Community" }));
  await user.click(await screen.findByRole("option", { name }));
}
const calls = (h: ReturnType<typeof mount>, route: string) =>
  h.fake.state.calls.filter((call) => call.route === route);
const dialog = (name: RegExp | string) => screen.findByRole("dialog", { name });

it("keeps the Workspaces section while Builderlab names no communities", async () => {
  mount([]);
  expect(await screen.findByRole("tab", { name: "Communities" })).toBeVisible();
  expect(screen.queryByRole("tab", { name: "Community settings" })).toBeNull();
});

it("replaces Workspaces by Community settings once the organization's communities are known", async () => {
  mount();
  expect(
    await screen.findByRole("tab", { name: "Community settings" }),
  ).toBeVisible();
  expect(screen.queryByRole("tab", { name: "Communities" })).toBeNull();
});

it("gives an organization admin every active community of the organization from communities/list", async () => {
  const source = communitiesSource({
    organizations: async () => [org("admin")],
    joined: async () => undefined,
    organizationCommunities: async () => [
      base("a"),
      { ...base("b"), role: "unknown" },
      { ...base("c"), archived: true },
    ],
  });
  const signal = new AbortController().signal;
  expect((await source.list("org-1", signal)).map((c) => c.id)).toEqual([
    "a",
    "b",
  ]);
  expect(await source.scope?.("org-1", signal)).toBe("organization");
});

it("gives a community admin only the communities they administer", async () => {
  const source = communitiesSource({
    organizations: async () => [org("member")],
    joined: async () => undefined,
    organizationCommunities: async () => [
      base("a"),
      { ...base("b"), role: "member" },
      { ...base("c"), role: "unknown" },
    ],
  });
  const signal = new AbortController().signal;
  expect((await source.list("org-1", signal)).map((c) => c.id)).toEqual(["a"]);
  expect(await source.scope?.("org-1", signal)).toBe("community");
});

it("falls back to the joined list of the organization where communities/list is not served", async () => {
  const source = communitiesSource({
    organizations: async () => [org("owner")],
    organizationCommunities: async () => undefined,
    joined: async () => ({
      truncated: false,
      communities: [
        { ...base("a"), organizationId: "org-1" },
        { ...base("b"), organizationId: "org-2" },
        base("d"),
      ],
    }),
  });
  const found = await source.list("org-1", new AbortController().signal);
  expect(found.map((c) => c.id)).toEqual(["a"]);
});
const org = (role: "owner" | "admin" | "member") => ({
  id: "org-1",
  slug: "acme",
  name: "Acme",
  status: "active",
  role,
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

const DESIGN_BASE = "01930000-0000-7000-8000-0000000000b2";

it("shows only the chosen community in Community settings", async () => {
  const h = mount();
  await h.user.click(
    await screen.findByRole("tab", { name: "Community settings" }),
  );
  expect(
    await screen.findByRole("button", { name: "Settings of General" }),
  ).toBeVisible();
  await pick(h.user, "Design");
  await waitFor(() =>
    expect(
      screen.queryByRole("button", { name: "Settings of General" }),
    ).toBeNull(),
  );
  expect(
    screen.getByRole("button", { name: "Settings of Design" }),
  ).toBeVisible();
  await pick(h.user, "All communities");
  expect(
    await screen.findByRole("button", { name: "Settings of General" }),
  ).toBeVisible();
});

it("lists only the agents of the chosen community", async () => {
  const h = mount([general, design], {
    agents: [
      {},
      {
        agent_id: AGENT_RESEARCH,
        agent_name: "Research bot",
        community_id: COMMUNITY_DESIGN,
      },
    ],
  });
  await h.user.click(await screen.findByRole("tab", { name: "Agents" }));
  await screen.findByText("Ops helper");
  expect(screen.getByText("Research bot")).toBeVisible();
  await pick(h.user, "Design");
  await waitFor(() => expect(screen.queryByText("Ops helper")).toBeNull());
  expect(screen.getByText("Research bot")).toBeVisible();
});

it("shows the organization total and each community's usage, named by the runtime", async () => {
  const group = (
    workspace: string,
    community: string,
    name: string,
    usd: number,
  ) => ({
    workspace_id: workspace,
    name: `old ${name}`,
    community_id: community,
    community_name: name,
    spend_usd: usd,
    tokens: { input: 1000, output: 100 },
    budget_usd: 25,
  });
  const h = mount([general, design], {
    spend: {
      total_usd: 12.5,
      workspaces: [
        group(WS_RESEARCH, COMMUNITY_GENERAL, "General", 9.75),
        group(WS_OPS, COMMUNITY_DESIGN, "Design", 2.5),
      ],
      agents: [
        {
          agent_id: AGENT_OPS,
          agent_name: "Ops helper",
          workspace_id: WS_RESEARCH,
          community_id: COMMUNITY_GENERAL,
          owner_subject: "s",
          deleted: false,
          spend_usd: 9.75,
          tokens: { input: 1000, output: 100 },
        },
        {
          agent_id: AGENT_RESEARCH,
          agent_name: "Research bot",
          workspace_id: WS_OPS,
          community_id: COMMUNITY_DESIGN,
          owner_subject: "s",
          deleted: false,
          spend_usd: 2.5,
          tokens: { input: 1000, output: 100 },
        },
      ],
    },
  });
  await h.user.click(await screen.findByRole("tab", { name: "Usage" }));
  const table = within(
    await screen.findByRole("table", { name: "Spend by community" }),
  );
  expect(table.getByRole("rowheader", { name: "General" })).toBeVisible();
  expect(table.getByRole("rowheader", { name: "Design" })).toBeVisible();
  expect(table.queryByText(/old /)).toBeNull();
  expect(screen.getByRole("region", { name: "This month" })).toHaveTextContent(
    /12\.50/,
  );

  await pick(h.user, "Design");
  const own = await screen.findByRole("region", { name: "Design this month" });
  expect(own).toHaveTextContent(/2\.50/);
  expect(screen.getByRole("region", { name: "This month" })).toHaveTextContent(
    "Organization total",
  );
  const agents = within(screen.getByRole("table", { name: "Spend by agent" }));
  expect(agents.getByText("Research bot")).toBeVisible();
  expect(agents.queryByText("Ops helper")).toBeNull();
  expect(
    within(
      screen.getByRole("table", { name: "Spend by community" }),
    ).queryByRole("rowheader", { name: "General" }),
  ).toBeNull();
});

it("lists only the knowledge bases the chosen community owns", async () => {
  const h = mount([general, design], {
    knowledge: [{ name: "hr-policies" }, { name: "legal-library" }],
  });
  const settings = h.fake.state.communities.get(COMMUNITY_DESIGN);
  if (!settings) throw new Error("fixture");
  settings.knowledge_ids = [DESIGN_BASE];
  await h.user.click(await screen.findByRole("tab", { name: "Knowledge" }));
  expect(await screen.findByText("hr-policies")).toBeVisible();
  await pick(h.user, "Design");
  expect(await screen.findByText("legal-library")).toBeVisible();
  expect(screen.queryByText("hr-policies")).toBeNull();
});

it("says the organization's own sections apply to the whole organization", async () => {
  const h = mount();
  expect(
    await screen.findByText(/applies to the whole organization/i),
  ).toBeVisible();
  await h.user.click(await screen.findByRole("tab", { name: "Agents" }));
  await screen.findByText("Ops helper");
  expect(screen.queryByText(/applies to the whole organization/i)).toBeNull();
});

it("shows a community admin their one community and none of the organization's sections", async () => {
  mount([design], undefined, "community");
  expect(
    await screen.findByRole("tab", { name: "Community settings" }),
  ).toBeVisible();
  expect(screen.getByRole("tab", { name: "Agents" })).toBeVisible();
  for (const name of ["Organization", "Users", "Usage", "Connections"])
    expect(screen.queryByRole("tab", { name })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Community" })).toBeNull();
  expect(screen.getAllByText("Design").length).toBeGreaterThan(0);
  expect(
    await screen.findByRole("button", { name: "Settings of Design" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Settings of General" }),
  ).toBeNull();
});

it("offers a community admin who administers several communities only those", async () => {
  const h = mount([general, design], undefined, "community");
  await h.user.click(
    await screen.findByRole("combobox", { name: "Community" }),
  );
  expect(await screen.findByRole("option", { name: "Design" })).toBeVisible();
  expect(screen.queryByRole("option", { name: "All communities" })).toBeNull();
});

it("shares a knowledge base and an integration account with one community from its settings", async () => {
  const h = mount([general, design], {
    knowledge: [{ name: "hr-policies", workspace_ids: [WS_RESEARCH] }],
    integrations: [{ name: "Odoo main", workspace_ids: [] }],
  });
  const settings = h.fake.state.communities.get(COMMUNITY_DESIGN);
  if (!settings) throw new Error("fixture");
  settings.workspace_id = WS_OPS;
  await h.user.click(
    await screen.findByRole("tab", { name: "Community settings" }),
  );
  const button = await screen.findByRole("button", {
    name: "Settings of Design",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await h.user.click(button);
  const form = await dialog("Settings of Design");
  await h.user.click(
    within(form).getByRole("checkbox", { name: "hr-policies" }),
  );
  await h.user.click(within(form).getByRole("checkbox", { name: "Odoo main" }));
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  // Each keeps the community it already had.
  expect(calls(h, "knowledge/update")[0]?.body).toMatchObject({
    workspace_ids: [WS_RESEARCH, WS_OPS],
  });
  expect(calls(h, "integrations/update")[0]?.body).toMatchObject({
    workspace_ids: [WS_OPS],
  });
  expect(calls(h, "communities/settings/update")).toHaveLength(0);
});
