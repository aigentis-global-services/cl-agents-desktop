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
import type { AdminCommunity } from "./communities";
import { apiError } from "./fake-server";
import { adminFixture } from "./testing";
import {
  AGENT_OPS,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
} from "./wire-fixtures";

afterEach(cleanup);

const ventas = "01930000-0000-7000-8000-0000000000b1";
const compras = "01930000-0000-7000-8000-0000000000b2";
const API_KEY = "odoo-api-key-1234567890";
const DAY = 86_400_000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString().replace(/\.\d+Z$/, "Z");

const communities: AdminCommunity[] = [
  {
    id: COMMUNITY_GENERAL,
    name: "General",
    host: "acme-general.relay.colmenis.ai",
    role: "admin",
  },
  {
    id: COMMUNITY_DESIGN,
    name: "Design",
    host: "acme-design.relay.colmenis.ai",
    role: "admin",
  },
];
const accounts = [
  {
    integration_id: ventas,
    name: "Odoo ventas",
    alias: "ventas",
    community_ids: [COMMUNITY_GENERAL],
  },
  {
    integration_id: compras,
    name: "Odoo compras",
    alias: "compras",
    community_ids: [],
    secret_expires_at: inDays(-1),
  },
];

function mount(options: Parameters<typeof adminFixture>[0] = {}) {
  const h = adminFixture(options);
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
type Mounted = ReturnType<typeof mount>;
const calls = (h: Mounted, route: string) =>
  h.fake.state.calls.filter((call) => call.route === route);
const dialog = (name: RegExp | string) => screen.findByRole("dialog", { name });
const openTab = async (h: Mounted, name: string) =>
  h.user.click(await screen.findByRole("tab", { name }));
const rowOf = async (name: string) => {
  const row = (await screen.findByText(name)).closest("li");
  if (!row) throw new Error(`No row for ${name}`);
  return within(row);
};
async function choose(h: Mounted, name: string, option: string) {
  await h.user.click(await screen.findByRole("combobox", { name }));
  await h.user.click(await screen.findByRole("option", { name: option }));
}

it("lists accounts by kind with alias, tool name, environment, health, communities and pinned agents", async () => {
  const h = mount({
    integrations: accounts,
    agents: [{ integration_account_ids: [ventas] }, {}],
  });
  await openTab(h, "Integrations");
  expect(await screen.findByText("Odoo accounts")).toBeVisible();
  const first = await rowOf("Odoo ventas");
  expect(first.getByText("Alias ventas · Agents see it as odoo")).toBeVisible();
  expect(first.getByText("Production")).toBeVisible();
  expect(first.getByText("Active")).toBeVisible();
  expect(first.getByText(/Communities: General/)).toBeVisible();
  expect(await first.findByText(/Pinned to 1 agent/)).toBeVisible();
  const second = await rowOf("Odoo compras");
  expect(second.getByText("Expired")).toBeVisible();
  expect(second.getByText(/No community can read it yet/)).toBeVisible();
  expect(second.queryByText(/Pinned to/)).toBeNull();
});

it("connects an account with a permanent alias and the communities that may read it", async () => {
  const h = mount({ integrations: accounts });
  await openTab(h, "Integrations");
  await h.user.click(
    await screen.findByRole("button", { name: "Connect Odoo" }),
  );
  const form = within(await dialog("Connect Odoo"));
  await h.user.type(form.getByRole("textbox", { name: "Name" }), "Odoo rrhh");
  await h.user.type(
    form.getByRole("textbox", { name: "Odoo URL" }),
    "https://acme.odoo.com",
  );
  await h.user.type(form.getByLabelText(/^API key/), API_KEY);
  // The alias is required, lowercase and permanent.
  expect(form.getByRole("button", { name: "Connect" })).toBeDisabled();
  const alias = form.getByRole("textbox", { name: "Alias" });
  await h.user.type(alias, "RRHH");
  expect(form.getByText(/lowercase letter/i)).toBeVisible();
  expect(form.getByRole("button", { name: "Connect" })).toBeDisabled();
  await h.user.clear(alias);
  await h.user.type(alias, "ventas");
  await h.user.click(form.getByRole("checkbox", { name: "Design" }));
  await h.user.click(form.getByRole("button", { name: "Connect" }));
  // An alias is unique among the organization's accounts of a kind.
  expect(await form.findByRole("alert")).toHaveTextContent(
    /alias is already used/i,
  );
  await h.user.clear(alias);
  await h.user.type(alias, "rrhh");
  await h.user.type(form.getByLabelText(/^API key/), API_KEY);
  await h.user.click(form.getByRole("button", { name: "Connect" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "integrations/create").at(-1)?.body;
  expect(sent).toMatchObject({
    alias: "rrhh",
    community_ids: [COMMUNITY_DESIGN],
  });
  expect(sent).not.toHaveProperty("workspace_ids");
  const row = await rowOf("Odoo rrhh");
  expect(row.getByText(/Communities: Design/)).toBeVisible();
});

it("keeps the alias read-only when editing, and shares with other communities", async () => {
  const h = mount({ integrations: accounts });
  await openTab(h, "Integrations");
  await h.user.click(
    await screen.findByRole("button", { name: "Edit Odoo ventas" }),
  );
  const form = within(await dialog("Edit Odoo ventas"));
  expect(form.getByRole("textbox", { name: "Alias" })).toHaveAttribute(
    "readonly",
  );
  expect(form.getByRole("checkbox", { name: "General" })).toBeChecked();
  await h.user.click(form.getByRole("checkbox", { name: "Design" }));
  await h.user.click(form.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "integrations/update").at(-1)?.body;
  expect(sent?.community_ids).toEqual(
    expect.arrayContaining([COMMUNITY_GENERAL, COMMUNITY_DESIGN]),
  );
  expect(sent).not.toHaveProperty("alias");
  expect(sent).not.toHaveProperty("workspace_ids");
});

async function openAccounts(h: Mounted, agent = "Ops helper") {
  await openTab(h, "Agents");
  await h.user.click(
    await screen.findByRole("button", {
      name: `Integration accounts of ${agent}`,
    }),
  );
  return within(await dialog(`Integration accounts of ${agent}`));
}

it("pins an agent to some of the accounts shared with its community, and back to all of them", async () => {
  const h = mount({ integrations: accounts });
  const form = await openAccounts(h);
  expect(form.queryByRole("checkbox")).toBeNull();
  await choose(h, "Accounts this agent may use", "Only the accounts I choose");
  // Only accounts shared with the agent's community are offered.
  expect(form.queryByRole("checkbox", { name: /compras/ })).toBeNull();
  await h.user.click(
    form.getByRole("checkbox", { name: "Odoo ventas (ventas)" }),
  );
  await h.user.click(form.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/update")[0]?.body).toMatchObject({
    agent_id: AGENT_OPS,
    expected_revision: 3,
    integration_account_ids: [ventas],
  });
  const row = await rowOf("Ops helper");
  expect(await row.findByText("1 account")).toBeVisible();

  const again = await openAccounts(h);
  await choose(
    h,
    "Accounts this agent may use",
    "All shared with the community",
  );
  await h.user.click(again.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/update")[1]?.body.integration_account_ids).toBeNull();
});

it("says why an account can't be pinned, and shows the error of a runtime without agents/update", async () => {
  const h = mount({ integrations: accounts });
  h.fake.state.failures.set(
    "agents/update",
    apiError(422, "integration_not_shared"),
  );
  const form = await openAccounts(h);
  await choose(h, "Accounts this agent may use", "Only the accounts I choose");
  await h.user.click(form.getByRole("button", { name: "Save changes" }));
  expect(await form.findByRole("alert")).toHaveTextContent(
    /isn’t shared with this agent’s community/i,
  );
  h.fake.state.agentUpdateServed = false;
  await h.user.click(form.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(calls(h, "agents/update")).toHaveLength(2));
  expect(await form.findByRole("alert")).toBeVisible();
  expect(screen.getByRole("dialog")).toBeVisible();
});
