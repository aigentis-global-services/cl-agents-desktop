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
  type AgentCreationPort,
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
  agentCreation?: AgentCreationPort,
) {
  const h = adminFixture(options);
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AdminPanel
        client={h.client}
        communities={{ list: async () => communities, agentCreation }}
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

it("lists every live community of the organization from communities/list", async () => {
  const source = communitiesSource({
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
});

it("falls back to the joined list of the organization where communities/list is not served", async () => {
  const source = communitiesSource({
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

it("shows a community admin only their community and none of the organization's sections", async () => {
  const h = mount([general, design], { communityAdmin: [COMMUNITY_DESIGN] });
  expect(
    await screen.findByRole("tab", { name: "Community settings" }),
  ).toBeVisible();
  for (const name of ["Agents", "Usage", "Knowledge", "Integrations"])
    expect(screen.getByRole("tab", { name })).toBeVisible();
  for (const name of ["Organization", "Users", "Connections"])
    expect(screen.queryByRole("tab", { name })).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Community" })).toBeNull();
  expect(
    await screen.findByRole("button", { name: "Settings of Design" }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Settings of General" }),
  ).toBeNull();
  // Nothing organization-wide is read for them.
  expect(calls(h, "connections/list")).toHaveLength(0);
  expect(calls(h, "orgs/get")).toHaveLength(0);
});

it("offers a community admin of several communities only those", async () => {
  const third: AdminCommunity = { ...design, id: "other", name: "Other" };
  const h = mount([general, design, third], {
    communityAdmin: [COMMUNITY_GENERAL, COMMUNITY_DESIGN],
  });
  await h.user.click(
    await screen.findByRole("combobox", { name: "Community" }),
  );
  expect(await screen.findByRole("option", { name: "Design" })).toBeVisible();
  expect(screen.getByRole("option", { name: "General" })).toBeVisible();
  expect(screen.queryByRole("option", { name: "Other" })).toBeNull();
  expect(screen.queryByRole("option", { name: "All communities" })).toBeNull();
});

it("says so when none of the communities of a community admin is known", async () => {
  mount([general], { communityAdmin: [COMMUNITY_DESIGN] });
  expect(await screen.findByText("No community to manage")).toBeVisible();
});

it("saves a community admin's settings without limits or budget, and shares nothing", async () => {
  const h = mount([design], {
    communityAdmin: [COMMUNITY_DESIGN],
    knowledge: [{ name: "hr-policies" }],
  });
  const settings = h.fake.state.communities.get(COMMUNITY_DESIGN);
  if (!settings) throw new Error("fixture");
  settings.knowledge_ids = [DESIGN_BASE];
  settings.workspace_id = WS_OPS;
  const button = await screen.findByRole("button", {
    name: "Settings of Design",
  });
  await waitFor(() => expect(button).toBeEnabled());
  await h.user.click(button);
  const form = await dialog("Settings of Design");
  // Limits, budget and sharing are shown, not editable.
  expect(
    within(form).getByRole("textbox", { name: /Local agent budget/ }),
  ).toBeDisabled();
  expect(within(form).getByRole("textbox", { name: "Agents" })).toBeDisabled();
  expect(
    within(form).queryByRole("combobox", { name: "Model connection" }),
  ).toBeNull();
  // One model fewer is the one change.
  await h.user.click(
    within(form).getByRole("checkbox", { name: "claude-haiku-4-5" }),
  );
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [update] = calls(h, "communities/settings/update");
  expect(update?.body).not.toHaveProperty("quota");
  expect(update?.body).not.toHaveProperty("local_gateway");
  expect(update?.body).not.toHaveProperty("connection_ids");
  expect(calls(h, "knowledge/update")).toHaveLength(0);
  expect(calls(h, "integrations/update")).toHaveLength(0);
});

it("gives a community admin read-only knowledge and integrations of their community", async () => {
  const h = mount([design], {
    communityAdmin: [COMMUNITY_DESIGN],
    knowledge: [{ name: "hr-policies" }, { name: "legal-library" }],
  });
  const settings = h.fake.state.communities.get(COMMUNITY_DESIGN);
  if (!settings) throw new Error("fixture");
  settings.knowledge_ids = [DESIGN_BASE];
  await h.user.click(await screen.findByRole("tab", { name: "Knowledge" }));
  expect(await screen.findByText("legal-library")).toBeVisible();
  expect(screen.queryByText("hr-policies")).toBeNull();
  expect(
    screen.queryByRole("button", { name: /Register|Edit|Remove/ }),
  ).toBeNull();
  await h.user.click(screen.getByRole("tab", { name: "Integrations" }));
  expect(await screen.findByText(/No Odoo account is shared/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Connect Odoo/ })).toBeNull();
  expect(calls(h, "workspaces/list")).toHaveLength(0);
});

it("asks the server for the chosen community's agents, and offers no agents on computers to a community admin", async () => {
  const h = mount([general, design], {
    communityAdmin: [COMMUNITY_GENERAL, COMMUNITY_DESIGN],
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
  expect(screen.queryByText("Research bot")).toBeNull();
  expect(screen.queryByRole("tab", { name: "On computers" })).toBeNull();
  await pick(h.user, "Design");
  await screen.findByText("Research bot");
  await waitFor(() => expect(screen.queryByText("Ops helper")).toBeNull());
  expect(calls(h, "agents/list").every((call) => call.body.community_id)).toBe(
    true,
  );
});

it("shows a community admin only their communities' usage and no organization budget", async () => {
  const group = (
    workspace: string,
    community: string,
    name: string,
    usd: number,
  ) => ({
    workspace_id: workspace,
    name,
    community_id: community,
    community_name: name,
    spend_usd: usd,
    tokens: { input: 1000, output: 100 },
    budget_usd: null,
  });
  const h = mount([general, design], {
    communityAdmin: [COMMUNITY_DESIGN],
    spend: {
      total_usd: 12.5,
      workspaces: [
        group(WS_RESEARCH, COMMUNITY_GENERAL, "General", 9.75),
        group(WS_OPS, COMMUNITY_DESIGN, "Design", 2.5),
      ],
      agents: [],
    },
  });
  await h.user.click(await screen.findByRole("tab", { name: "Usage" }));
  const table = within(
    await screen.findByRole("table", { name: "Spend by community" }),
  );
  expect(table.getByRole("rowheader", { name: "Design" })).toBeVisible();
  expect(table.queryByRole("rowheader", { name: "General" })).toBeNull();
  expect(screen.getByRole("region", { name: "This month" })).toHaveTextContent(
    /2\.50/,
  );
  expect(screen.queryByText(/Not attributed to an agent/)).toBeNull();
  expect(screen.queryByText(/budget/)).toBeNull();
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

const LUIS = "5f0e0000-0000-4000-8000-000000000001";
const MARTA = "5f0e0000-0000-4000-8000-000000000002";
const people = [
  { userId: LUIS, email: "luis@acme.example", name: "Luis", role: "member" },
  {
    userId: MARTA,
    email: "marta@acme.example",
    name: "Marta",
    role: "member",
  },
];
/** An in-memory Builderlab: the settings of one community and its members. */
function builderlab(
  initial: {
    mode: "everyone" | "selected" | "admins";
    creators: string[];
    channelCreation?: "draft" | "direct";
  },
  refuse?: Error,
) {
  const state = { channelCreation: "draft" as const, ...initial };
  const updates: unknown[] = [];
  const setting = () => ({
    communityId: COMMUNITY_GENERAL,
    mode: state.mode,
    channelCreation: state.channelCreation,
    creators: people.filter((p) => state.creators.includes(p.userId)),
  });
  const port: AgentCreationPort = {
    agentCreation: async () => setting(),
    updateAgentCreation: async (_id, changes) => {
      updates.push(changes);
      if (refuse) throw refuse;
      if (changes.mode) state.mode = changes.mode;
      if (changes.creators) state.creators = [...changes.creators];
      if (changes.channelCreation)
        state.channelCreation = changes.channelCreation;
      return setting();
    },
    communityMembers: async (_id, page) => ({
      members: people.filter((p) =>
        `${p.name} ${p.email}`
          .toLowerCase()
          .includes((page.query ?? "").toLowerCase()),
      ),
    }),
  };
  return { port, updates };
}
async function openCreation(h: ReturnType<typeof mount>, name = "General") {
  await h.user.click(
    await screen.findByRole("tab", { name: "Community settings" }),
  );
  await h.user.click(
    await screen.findByRole("button", { name: `Agent creation in ${name}` }),
  );
  return dialog(`Agent creation in ${name}`);
}
const save = (form: HTMLElement) =>
  within(form).getByRole("button", { name: "Save changes" });
const closed = () =>
  waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

it("offers no agent creation action where Builderlab does not serve it", async () => {
  mount();
  await screen.findByRole("tab", { name: "Community settings" });
  expect(
    screen.queryByRole("button", { name: /Agent creation in/ }),
  ).toBeNull();
});

it("sets who may create agents to selected members and saves the creators", async () => {
  const b = builderlab({ mode: "everyone", creators: [] });
  const h = mount(undefined, undefined, b.port);
  const form = await openCreation(h);
  expect(
    await within(form).findByRole("radio", { name: /Everyone/ }),
  ).toBeChecked();
  expect(
    within(form).getByText(/Guests can never create agents/),
  ).toBeVisible();
  // The organization's per-person limit, read-only.
  expect(await within(form).findByText(/5 agents per person/)).toBeVisible();
  await h.user.click(
    within(form).getByRole("radio", { name: /Selected members/ }),
  );
  await h.user.click(
    await within(form).findByRole("button", { name: "Add Luis" }),
  );
  await h.user.click(save(form));
  await closed();
  expect(b.updates).toEqual([{ mode: "selected", creators: [LUIS] }]);
});

it("removes a creator and sends only the creators", async () => {
  const b = builderlab({ mode: "selected", creators: [LUIS, MARTA] });
  const h = mount(undefined, undefined, b.port);
  const form = await openCreation(h);
  await h.user.click(
    await within(form).findByRole("button", { name: "Remove Luis" }),
  );
  await h.user.click(save(form));
  await closed();
  expect(b.updates).toEqual([{ creators: [MARTA] }]);
});

it("shows the server's message when the change is refused", async () => {
  const b = builderlab(
    { mode: "everyone", creators: [] },
    Object.assign(new Error("This community is archived."), { status: 409 }),
  );
  const h = mount(undefined, undefined, b.port);
  const form = await openCreation(h);
  await h.user.click(
    await within(form).findByRole("radio", { name: /Admins only/ }),
  );
  await h.user.click(save(form));
  expect(await within(form).findByRole("alert")).toHaveTextContent(
    "This community is archived.",
  );
  expect(screen.getByRole("dialog")).toBeVisible();
});

it("shows channel proposals as the default and saves a change to draft only when chosen", async () => {
  const b = builderlab({
    mode: "everyone",
    creators: [],
    channelCreation: "direct",
  });
  const h = mount(undefined, undefined, b.port);
  const form = await openCreation(h);
  expect(
    await within(form).findByRole("radio", {
      name: /Agents create channels directly/,
    }),
  ).toBeChecked();
  await h.user.click(
    within(form).getByRole("radio", { name: /require your acceptance/ }),
  );
  expect(within(form).queryByText(/2026-12-23/)).toBeNull();
  await h.user.click(save(form));
  await closed();
  expect(b.updates).toEqual([{ channelCreation: "draft" }]);
});

it("warns before agents may create channels directly and saves only after confirming", async () => {
  const b = builderlab({ mode: "everyone", creators: [] });
  const h = mount(undefined, undefined, b.port);
  const form = await openCreation(h);
  expect(
    await within(form).findByRole("radio", {
      name: /require your acceptance/,
    }),
  ).toBeChecked();
  expect(within(form).queryByText(/2026-12-23/)).toBeNull();
  await h.user.click(
    within(form).getByRole("radio", {
      name: /Agents create channels directly/,
    }),
  );
  const warning = within(form).getByRole("note");
  expect(warning).toHaveTextContent("2026-12-23");
  expect(warning).toHaveTextContent("12 channels");
  expect(warning).toHaveTextContent("without asking anyone");
  expect(b.updates).toEqual([]);
  await h.user.click(
    within(form).getByRole("button", { name: "Confirm and save" }),
  );
  await closed();
  expect(b.updates).toEqual([{ channelCreation: "direct" }]);
});

it("omits the organization's limit for a community administrator", async () => {
  const b = builderlab({ mode: "everyone", creators: [] });
  const h = mount([general], { communityAdmin: [COMMUNITY_GENERAL] }, b.port);
  const form = await openCreation(h);
  await within(form).findByRole("radio", { name: /Everyone/ });
  expect(within(form).queryByText(/agents per person/)).toBeNull();
});
