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
import { npubEncode } from "nostr-tools/nip19";
import { afterEach, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../shared/design-system/ui/Toast";
import { AdminPanel } from "./AdminPanel";
import { apiError } from "./fake-server";
import { adminFixture } from "./testing";
import {
  AGENT_NIGHT,
  AGENT_OPS,
  AGENT_RESEARCH,
  CHANNEL_DESIGN,
  CHANNEL_GENERAL,
  INTEGRATION_ODOO,
  PUBKEY_LOCAL,
  PUBKEY_LOCAL_2,
  LOCAL_AGENT_PUBKEY,
  SUBJECT_ANA,
  SUBJECT_BEN,
  WS_OPS,
  WS_RESEARCH,
  wireAgentDraft,
} from "./wire-fixtures";

const written = vi.hoisted(() => ({ text: [] as string[] }));
vi.mock("../../../shared/clipboard", () => ({
  writeClipboardText: async (text: string) => {
    written.text.push(text);
  },
}));

afterEach(() => {
  cleanup();
  written.text.length = 0;
});

function mount(
  options?: Parameters<typeof adminFixture>[0],
  setup?: (h: ReturnType<typeof adminFixture>) => void,
) {
  const h = adminFixture(options);
  setup?.(h);
  const user = userEvent.setup();
  render(
    <ToastProvider>
      <AdminPanel client={h.client} />
    </ToastProvider>,
  );
  return { ...h, user };
}
type User = ReturnType<typeof userEvent.setup>;
async function choose(user: User, name: string, option: string) {
  await user.click(await screen.findByRole("combobox", { name }));
  await user.click(await screen.findByRole("option", { name: option }));
}
const tab = (name: string) => screen.findByRole("tab", { name });
const dialog = (name: RegExp | string) => screen.findByRole("dialog", { name });
async function openTab(user: User, name: string) {
  await user.click(await tab(name));
}
const calls = (h: ReturnType<typeof mount>, route: string) =>
  h.fake.state.calls.filter((call) => call.route === route);

it("says the API is not available yet, and shows no data, while the server does not serve it", async () => {
  const h = mount({ served: false });
  expect(await screen.findByText("Not available yet")).toBeVisible();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent("Research");
  // Only the probe was sent: no later route, and no organization to ask about.
  expect(h.fake.state.calls.map((call) => call.route)).toEqual(["orgs/list"]);
  h.fake.state.served = true;
  await h.user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await tab("Communities")).toBeVisible();
});

it("says a temporary outage in words and recovers on retry", async () => {
  const h = mount(undefined, ({ fake }) =>
    fake.state.failures.set(
      "orgs/list",
      apiError(503, "temporarily_unavailable"),
    ),
  );
  expect(await screen.findByText(/temporarily unavailable/i)).toBeVisible();
  await h.user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await tab("Communities")).toBeVisible();
});

it("shows the organization's status, limits and usage", async () => {
  mount();
  const limits = await screen.findByRole("region", {
    name: "Limits and usage",
  });
  expect(await screen.findByText("Active")).toBeVisible();
  expect(within(limits).getByText("2 of 5")).toBeVisible();
  expect(within(limits).getByText("4 of 10")).toBeVisible();
  expect(within(limits).getByText(/\$12\.50 of \$50\.00/)).toBeVisible();
  const usage = screen.getByRole("region", { name: "Community usage" });
  expect(within(usage).getByText("Research")).toBeVisible();
});

it("creates a workspace, and a retry after a lost reply does not create a second", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "New community" }),
  );
  const form = await dialog("New community");
  await h.user.type(within(form).getByRole("textbox", { name: "Name" }), "Lab");
  h.fake.state.lostReplies.add("workspaces/create");
  await h.user.click(
    within(form).getByRole("button", { name: "Create community" }),
  );
  expect(
    await within(form).findByText(/couldn’t reach colmenis/i),
  ).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Create community" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [first, second] = calls(h, "workspaces/create");
  expect(first?.body.idempotency_key).toBeTruthy();
  expect(second?.body.idempotency_key).toBe(first?.body.idempotency_key);
  expect(h.fake.state.workspaces.filter((w) => w.name === "Lab")).toHaveLength(
    1,
  );
  expect(await screen.findByText("Lab")).toBeVisible();
});

it("uses a new idempotency key when the request changed between attempts", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "New community" }),
  );
  const form = await dialog("New community");
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.type(name, "Research");
  await h.user.click(
    within(form).getByRole("button", { name: "Create community" }),
  );
  expect(
    await within(form).findByText(/already uses that name/i),
  ).toBeVisible();
  await h.user.clear(name);
  await h.user.type(name, "Research two");
  await h.user.click(
    within(form).getByRole("button", { name: "Create community" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [first, second] = calls(h, "workspaces/create");
  expect(second?.body.idempotency_key).not.toBe(first?.body.idempotency_key);
});

it("edits only what changed and sends the revision it read", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Edit Operations" }),
  );
  const form = await dialog("Edit Operations");
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.clear(name);
  await h.user.type(name, "Platform");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "workspaces/update")[0]?.body).toEqual({
    org_id: expect.any(String),
    workspace_id: expect.any(String),
    expected_revision: 1,
    name: "Platform",
  });
});

it("does not overwrite another admin's change: it says so and loads theirs", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Edit Operations" }),
  );
  const form = await dialog("Edit Operations");
  // Another admin renames the workspace while this form is open.
  const stored = h.fake.state.workspaces.find((w) => w.name === "Operations");
  if (!stored) throw new Error("fixture");
  stored.name = "Ops (renamed)";
  stored.revision = 2;
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.clear(name);
  await h.user.type(name, "Mine");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  expect(
    await within(form).findByText(/someone else changed this/i),
  ).toBeVisible();
  expect(stored.name).toBe("Ops (renamed)");
  await h.user.click(
    within(form).getByRole("button", { name: "Load the latest changes" }),
  );
  const latest = await dialog("Edit Ops (renamed)");
  expect(within(latest).getByRole("textbox", { name: "Name" })).toHaveValue(
    "Ops (renamed)",
  );
  expect(
    within(latest).getByText(/earlier changes weren’t saved/i),
  ).toBeVisible();
  expect(stored.name).toBe("Ops (renamed)");
});

it("deletes a workspace into its retention and restores it", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Delete Operations" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete community" }),
  );
  expect(
    await screen.findByText(/being deleted, removed after/i),
  ).toBeVisible();
  await h.user.click(
    screen.getByRole("button", { name: "Restore Operations" }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Delete Operations" }),
    ).toBeVisible(),
  );
});

it("explains why a workspace with agents can't be deleted", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Delete Research" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete community" }),
  );
  expect(await within(confirm).findByText(/still has agents/i)).toBeVisible();
});

it("adds a member found in the directory", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Members of Research" }),
  );
  expect(await screen.findByText("Ana (ana@acme.example)")).toBeVisible();
  await h.user.click(screen.getByRole("button", { name: "Add a member" }));
  const add = await dialog(/Add a member to Research/);
  await h.user.type(
    within(add).getByRole("searchbox", { name: "Search people" }),
    "cor",
  );
  await h.user.click(
    await within(add).findByRole("button", {
      name: "Add Cora (cora@acme.example)",
    }),
  );
  expect(await screen.findByText("Cora (cora@acme.example)")).toBeVisible();
  expect(calls(h, "members/add")[0]?.body).toMatchObject({
    subject: "c3-subject-cora",
    role: "member",
    workspace_id: WS_RESEARCH,
  });
});

it("asks for the subject when the directory is unavailable", async () => {
  const h = mount({ directory: false });
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Members of Research" }),
  );
  await h.user.click(
    await screen.findByRole("button", { name: "Add a member" }),
  );
  const add = await dialog(/Add a member to Research/);
  expect(
    await within(add).findByText(/directory isn’t available/i),
  ).toBeVisible();
  await h.user.type(
    within(add).getByRole("textbox", { name: /Account subject/ }),
    "typed-subject",
  );
  await h.user.click(within(add).getByRole("button", { name: "Add member" }));
  await waitFor(() => expect(calls(h, "members/add")).toHaveLength(1));
  expect(calls(h, "members/add")[0]?.body.subject).toBe("typed-subject");
  expect(await screen.findByText("typed-subject")).toBeVisible();
});

it("changes a role, sets a default workspace and removes a member", async () => {
  const h = mount();
  await openTab(h.user, "Communities");
  await h.user.click(
    await screen.findByRole("button", { name: "Members of Research" }),
  );
  await screen.findByText("Ben (ben@acme.example)");
  await h.user.click(screen.getByRole("button", { name: "Make member" }));
  await waitFor(() =>
    expect(calls(h, "members/update")[0]?.body.role).toBe("member"),
  );
  await h.user.click(screen.getByRole("button", { name: "Make default" }));
  await waitFor(() => expect(calls(h, "members/set-default")).toHaveLength(1));
  await h.user.click(
    screen.getByRole("button", { name: "Remove Ben (ben@acme.example)" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Remove member" }),
  );
  await waitFor(() =>
    expect(
      screen.queryByText("Ben (ben@acme.example)"),
    ).not.toBeInTheDocument(),
  );
});

it("creates a connection with a write-only key and never shows or keeps it", async () => {
  const secret = "sk-ant-test-key-123";
  const h = mount();
  await openTab(h.user, "Connections");
  await h.user.click(
    await screen.findByRole("button", { name: "New connection" }),
  );
  const form = await dialog("New model connection");
  await choose(h.user, "Type", "Anthropic API key");
  await h.user.type(
    within(form).getByRole("textbox", { name: "Name" }),
    "Anthropic",
  );
  const key = within(form).getByLabelText(/^API key/);
  expect(key).toHaveAttribute("type", "password");
  await h.user.type(key, secret);
  await h.user.type(
    within(form).getByRole("textbox", { name: "Model 1 name" }),
    "sonnet",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: "Model 1 display name" }),
    "Sonnet",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: "Model 1 upstream model" }),
    "claude-sonnet-4-5",
  );
  h.fake.state.failures.set(
    "connections/create",
    apiError(422, "quota_exceeded"),
  );
  await h.user.click(
    within(form).getByRole("button", { name: "Create connection" }),
  );
  // Cleared on submit, even though this attempt failed.
  await within(form).findByRole("alert");
  expect(within(form).getByLabelText(/^API key/)).toHaveValue("");
  await h.user.type(within(form).getByLabelText(/^API key/), secret);
  await h.user.click(
    within(form).getByRole("button", { name: "Create connection" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "connections/create").at(-1)?.body.secret).toBe(secret);
  expect(document.body.innerHTML).not.toContain(secret);
  expect(await screen.findByText("Anthropic")).toBeVisible();
  await h.user.click(screen.getByRole("button", { name: "View Anthropic" }));
  const details = await dialog("Anthropic");
  expect(within(details).getByText(/Stored, updated/)).toBeVisible();
  expect(details).not.toHaveTextContent(secret);
});

it("shows the values a customer's AWS role needs, ready to copy", async () => {
  const h = mount();
  h.fake.state.connections.push(h.fake.bedrock());
  await openTab(h.user, "Connections");
  await h.user.click(
    await screen.findByRole("button", { name: "View Acme AWS" }),
  );
  const details = await dialog("Acme AWS");
  expect(
    within(details).getByText("cxi_4kq0abcdefghijklmnopqrstuvwxyz12"),
  ).toBeVisible();
  expect(
    within(details).getByText("arn:aws:iam::350146358209:role/dev-iam-litellm"),
  ).toBeVisible();
  await h.user.click(
    within(details).getByRole("button", { name: "Copy External ID" }),
  );
  await h.user.click(
    within(details).getByRole("button", { name: "Copy Trust policy" }),
  );
  expect(written.text[0]).toBe("cxi_4kq0abcdefghijklmnopqrstuvwxyz12");
  expect(JSON.parse(written.text[1] ?? "").Statement[0]).toMatchObject({
    Principal: { AWS: "arn:aws:iam::350146358209:role/dev-iam-litellm" },
    Condition: {
      StringEquals: {
        "sts:ExternalId": "cxi_4kq0abcdefghijklmnopqrstuvwxyz12",
      },
    },
  });
});

it("verifies a connection and reports a failed check in words", async () => {
  const h = mount();
  h.fake.state.verification = { result: "failed", error_code: "access_denied" };
  await openTab(h.user, "Connections");
  await h.user.click(
    await screen.findByRole("button", { name: "Verify aiGentis Bedrock" }),
  );
  expect(
    await screen.findByText(/Verification failed\. Access was refused/),
  ).toBeVisible();
});

it("refuses to delete a connection a workspace uses, in words", async () => {
  const h = mount();
  await openTab(h.user, "Connections");
  await h.user.click(
    await screen.findByRole("button", { name: "Delete aiGentis Bedrock" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete connection" }),
  );
  expect(
    await within(confirm).findByText(/community still uses this connection/i),
  ).toBeVisible();
});

it("offers the aiGentis connection again only when the organization has none", async () => {
  const h = mount();
  await openTab(h.user, "Connections");
  await h.user.click(
    await screen.findByRole("button", { name: "New connection" }),
  );
  await h.user.click(await screen.findByRole("combobox", { name: "Type" }));
  expect(
    screen.queryByRole("option", { name: "aiGentis Bedrock" }),
  ).not.toBeInTheDocument();
});

it("lets an administrator of several organizations choose one", async () => {
  const h = mount({
    orgs: [
      { org_id: "0b6c1f0e-5d2a-4c35-9f0e-6a2b7a1c3d11", alias: "acme" },
      { org_id: "5d5d5d5d-0000-4000-8000-000000000000", alias: "globex" },
    ],
  });
  await choose(h.user, "Organization", "globex");
  await waitFor(() =>
    expect(
      h.fake.state.calls.some((c) => c.body.org_id?.startsWith("5d5d")),
    ).toBe(true),
  );
});

it("asks before opening an organization that has not been set up, because reading it sets it up", async () => {
  const h = mount({
    orgs: [
      {
        org_id: "0b6c1f0e-5d2a-4c35-9f0e-6a2b7a1c3d11",
        alias: "acme",
        status: "not_provisioned",
      },
    ],
  });
  await screen.findByRole("heading", { name: "Set up acme" });
  expect(h.fake.state.calls.map((call) => call.route)).toEqual(["orgs/list"]);
  await h.user.click(screen.getByRole("button", { name: "Set up acme" }));
  expect(await tab("Communities")).toBeVisible();
  expect(h.fake.state.calls.map((call) => call.route)).toContain("orgs/get");
});

it("says nothing is granted yet, and that documents are not loaded here", async () => {
  const h = mount({ available: [] });
  await openTab(h.user, "Knowledge");
  expect(await screen.findByText("No knowledge bases yet")).toBeVisible();
  expect(screen.getByText(/ask aiGentis to grant/i)).toBeVisible();
  expect(screen.getByText(/documents are loaded in AWS/i)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Register a base" }),
  ).toBeDisabled();
});

it("registers a granted base for chosen workspaces, once even after a lost reply", async () => {
  const h = mount({ available: ["ABCDEFGHIJ", "KLMNOPQRST"] });
  await openTab(h.user, "Knowledge");
  await h.user.click(
    await screen.findByRole("button", { name: "Register a base" }),
  );
  const form = await dialog("Register a knowledge base");
  await choose(h.user, "Base", "KLMNOPQRST");
  await h.user.type(
    within(form).getByRole("textbox", { name: "Name" }),
    "hr-policies",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: "Description" }),
    "Vacation and travel",
  );
  await h.user.click(within(form).getByRole("checkbox", { name: "Research" }));
  expect(
    within(form).getByText(
      /everybody who can use an agent of a chosen community/i,
    ),
  ).toBeVisible();
  expect(within(form).getByText(/restarts the agents/i)).toBeVisible();
  expect(
    within(form).getByText(/interrupts what they are doing/i),
  ).toBeVisible();
  h.fake.state.lostReplies.add("knowledge/create");
  await h.user.click(within(form).getByRole("button", { name: "Register" }));
  await within(form).findByRole("alert");
  await h.user.click(within(form).getByRole("button", { name: "Register" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "knowledge/create");
  expect(sent).toHaveLength(2);
  expect(sent[0]?.body.idempotency_key).toBe(sent[1]?.body.idempotency_key);
  expect(sent[1]?.body).toMatchObject({
    name: "hr-policies",
    description: "Vacation and travel",
    knowledge_base_id: "KLMNOPQRST",
    workspace_ids: [WS_RESEARCH],
  });
  expect(h.fake.state.knowledge).toHaveLength(1);
  expect(await screen.findByText("hr-policies")).toBeVisible();
  expect(screen.getByText(/Research/)).toBeVisible();
});

it("explains a name that is taken and a base that is not granted", async () => {
  const h = mount({ available: ["ABCDEFGHIJ"] });
  await openTab(h.user, "Knowledge");
  await h.user.click(
    await screen.findByRole("button", { name: "Register a base" }),
  );
  const form = await dialog("Register a knowledge base");
  await h.user.type(within(form).getByRole("textbox", { name: "Name" }), "hr");
  await h.user.type(
    within(form).getByRole("textbox", { name: "Description" }),
    "HR",
  );
  h.fake.state.failures.set(
    "knowledge/create",
    apiError(422, "knowledge_base_not_granted"),
  );
  await h.user.click(within(form).getByRole("button", { name: "Register" }));
  expect(await within(form).findByRole("alert")).toHaveTextContent(
    /ask aiGentis/i,
  );
});

it("edits only what changed, with the revision it read, and says what saving does", async () => {
  const h = mount({
    available: [],
    knowledge: [{ name: "hr-policies", workspace_ids: [WS_RESEARCH] }],
  });
  await openTab(h.user, "Knowledge");
  await h.user.click(
    await screen.findByRole("button", { name: "Edit hr-policies" }),
  );
  const form = await dialog("Edit hr-policies");
  expect(
    within(form).getByRole("checkbox", { name: "Research" }),
  ).toBeChecked();
  await h.user.click(
    within(form).getByRole("checkbox", { name: "Operations" }),
  );
  expect(within(form).getByText(/restarts the agents/i)).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "knowledge/update").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    knowledge_id: expect.any(String),
    expected_revision: 1,
    workspace_ids: expect.arrayContaining([WS_RESEARCH, WS_OPS]),
  });
  expect(h.fake.state.knowledge[0]?.revision).toBe(2);
});

it("does not overwrite another admin's change to a knowledge base", async () => {
  const h = mount({
    knowledge: [{ name: "hr-policies", workspace_ids: [] }],
  });
  await openTab(h.user, "Knowledge");
  await h.user.click(
    await screen.findByRole("button", { name: "Edit hr-policies" }),
  );
  const form = await dialog("Edit hr-policies");
  const stored = h.fake.state.knowledge[0];
  if (!stored) throw new Error("fixture");
  stored.description = "Changed elsewhere";
  stored.revision = 2;
  await h.user.click(within(form).getByRole("checkbox", { name: "Research" }));
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  expect(
    await within(form).findByText(/someone else changed this/i),
  ).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Load the latest changes" }),
  );
  const latest = await dialog("Edit hr-policies");
  expect(
    within(latest).getByRole("textbox", { name: "Description" }),
  ).toHaveValue("Changed elsewhere");
  expect(stored.workspace_ids).toEqual([]);
});

it("removes a base after confirming, and says the base and its documents stay in AWS", async () => {
  const h = mount({
    available: [],
    knowledge: [{ name: "hr-policies", workspace_ids: [WS_RESEARCH] }],
  });
  await openTab(h.user, "Knowledge");
  await h.user.click(
    await screen.findByRole("button", { name: "Remove hr-policies" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/not deleted/i);
  expect(confirm).toHaveTextContent(/stay in AWS/i);
  expect(calls(h, "knowledge/delete")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Remove base" }),
  );
  await waitFor(() =>
    expect(screen.queryByText("hr-policies")).not.toBeInTheDocument(),
  );
  expect(calls(h, "knowledge/delete")).toHaveLength(1);
  expect(h.fake.state.available).toEqual(["BASE000000"]);
});

it("says the section is not available yet on a server without these routes, and leaves the rest working", async () => {
  const h = mount({ knowledgeServed: false });
  await openTab(h.user, "Knowledge");
  expect(await screen.findByText("Not available yet")).toBeVisible();
  await openTab(h.user, "Communities");
  expect(await screen.findByText("Research")).toBeVisible();
});

type FakeMount = ReturnType<typeof mount>;
const rowOf = async (name: string) => {
  const row = (await screen.findByText(name)).closest("li");
  if (!row) throw new Error(`No row for ${name}`);
  return within(row);
};

it("lists every agent with its owner by name, workspace, harness, model, state and who can instruct it", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  const ops = await rowOf("Ops helper");
  expect(await ops.findByText("Ana (ana@acme.example)")).toBeVisible();
  expect(ops.getByText("Research")).toBeVisible();
  expect(ops.getByText("Colmenis agent")).toBeVisible();
  expect(ops.getByText(/claude-sonnet-4-5/)).toBeVisible();
  expect(ops.getByText("Active")).toBeVisible();
  expect(ops.getByText("Running")).toBeVisible();
  expect(ops.getByText("Owner, 2 people, 1 channel")).toBeVisible();
  const research = await rowOf("Research bot");
  expect(research.getByText("Only the owner")).toBeVisible();
  expect(research.getByText(/suspended by an administrator/i)).toBeVisible();
  const night = await rowOf("Night shift");
  expect(night.getByText("Operations")).toBeVisible();
  expect(night.getByText(/no model chosen/i)).toBeVisible();
  expect(night.getByText("Not verified yet")).toBeVisible();
  // The access lists themselves are the owner's: nothing here edits them.
  expect(
    screen.queryByRole("button", { name: /edit|move/i }),
  ).not.toBeInTheDocument();
  expect(calls(h, "agents/list")[0]?.body).toEqual({
    org_id: expect.any(String),
  });
});

it("shows a platform-managed agent without Delete or Copy, with Pause and why it is limited", async () => {
  const h = mount({
    agents: [
      {
        managed_by: "platform",
        platform_notice: "budget_reached",
        owner_subject: "platform:community:c1",
      },
    ],
  });
  await openTab(h.user, "Agents");
  const row = await rowOf("Ops helper");
  expect(row.getByText("Colmenis (managed by the platform)")).toBeVisible();
  expect(row.getByText("Platform")).toBeVisible();
  expect(row.getByRole("button", { name: /^Suspend/ })).toHaveTextContent(
    "Pause",
  );
  expect(row.getByText(/monthly budget is reached/)).toBeVisible();
  expect(
    row.queryByRole("button", { name: /^(Delete|Copy)/ }),
  ).not.toBeInTheDocument();
});

it("falls back to the account's subject when the owner cannot be named", async () => {
  const h = mount({
    agents: [{ owner_subject: "ghost-subject-0001" }],
  });
  await openTab(h.user, "Agents");
  const row = await rowOf("Ops helper");
  expect(await row.findByText(/ghost-subject-0001/)).toBeVisible();
  expect(row.queryByText(/ana@acme/)).not.toBeInTheDocument();
});

it("says when sharing is off, and that the saved lists have no effect", async () => {
  const h = mount({
    agents: [
      { access: { sharing: false, people: 2, channels: 1 } },
      {
        agent_id: AGENT_RESEARCH,
        agent_name: "Research bot",
        access: { sharing: false, people: 0, channels: 0 },
      },
    ],
  });
  await openTab(h.user, "Agents");
  const shared = await rowOf("Ops helper");
  expect(shared.getByText(/only the owner/i)).toBeVisible();
  expect(shared.getByText(/sharing is turned off/i)).toBeVisible();
  expect(shared.getByText(/no effect/i)).toBeVisible();
  const plain = await rowOf("Research bot");
  expect(plain.getByText(/sharing is turned off/i)).toBeVisible();
});

it("filters by workspace and by status on the server", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  await screen.findByText("Ops helper");
  await choose(h.user, "Community", "Operations");
  await waitFor(() =>
    expect(screen.queryByText("Ops helper")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Night shift")).toBeVisible();
  expect(calls(h, "agents/list").at(-1)?.body).toMatchObject({
    workspace_id: WS_OPS,
  });
  await choose(h.user, "Community", "All communities");
  await choose(h.user, "Status", "Suspended");
  await waitFor(() =>
    expect(screen.queryByText("Ops helper")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Research bot")).toBeVisible();
  expect(calls(h, "agents/list").at(-1)?.body).toMatchObject({
    status: "suspended",
  });
  expect(calls(h, "agents/list").at(-1)?.body).not.toHaveProperty(
    "workspace_id",
  );
});

it("says there are no agents, and none matching a filter", async () => {
  const h = mount({ agents: [] });
  await openTab(h.user, "Agents");
  expect(await screen.findByText("No agents yet")).toBeVisible();
});

it("shows more agents when the server has another page", async () => {
  const many = Array.from({ length: 51 }, (_, index) => ({
    agent_id: `01930000-0000-7000-8000-00000000${String(index).padStart(4, "0")}`,
    agent_name: `Agent ${String(index).padStart(2, "0")}`,
  }));
  const h = mount({ agents: many });
  await openTab(h.user, "Agents");
  expect(await screen.findByText("Agent 49")).toBeVisible();
  expect(screen.queryByText("Agent 50")).not.toBeInTheDocument();
  await h.user.click(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findByText("Agent 50")).toBeVisible();
});

it("suspends an agent after saying what it does, and keeps its identity", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  const ops = await rowOf("Ops helper");
  await h.user.click(ops.getByRole("button", { name: "Suspend Ops helper" }));
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/stops/i);
  expect(confirm).toHaveTextContent(/keeps its identity/i);
  expect(calls(h, "agents/suspend")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Suspend agent" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/suspend")[0]?.body).toMatchObject({
    agent_id: AGENT_OPS,
  });
  const after = await rowOf("Ops helper");
  expect(await after.findByText("Suspended")).toBeVisible();
  expect(
    after.getByRole("button", { name: "Resume Ops helper" }),
  ).toBeEnabled();
  expect(
    after.queryByRole("button", { name: "Suspend Ops helper" }),
  ).not.toBeInTheDocument();
});

it("resumes a suspended agent after confirming", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  const row = await rowOf("Research bot");
  await h.user.click(row.getByRole("button", { name: "Resume Research bot" }));
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Resume agent" }),
  );
  await waitFor(() =>
    expect(
      h.fake.state.agents.find((a) => a.agent_id === AGENT_RESEARCH),
    ).toMatchObject({ status: "active" }),
  );
  expect(
    await (await rowOf("Research bot")).findByText("Active"),
  ).toBeVisible();
});

it.each([
  [
    "owner_inactive",
    /owner .*(left|no longer)/i,
    (h: FakeMount) => h.fake.state.inactiveOwners.add("b2f0-subject-ben"),
  ],
  [
    "organization_suspended",
    /organization is suspended/i,
    (h: FakeMount) => {
      h.fake.state.organization.status = "suspended";
    },
  ],
  [
    "quota_exceeded",
    /limit/i,
    (h: FakeMount) => {
      h.fake.state.agentQuotaFull = true;
    },
  ],
])(
  "explains in plain words why resuming is refused: %s",
  async (_code, words, setup) => {
    const h = mount();
    setup(h);
    await openTab(h.user, "Agents");
    const row = await rowOf("Research bot");
    await h.user.click(
      row.getByRole("button", { name: "Resume Research bot" }),
    );
    const confirm = await screen.findByRole("alertdialog");
    await h.user.click(
      within(confirm).getByRole("button", { name: "Resume agent" }),
    );
    expect(await within(confirm).findByRole("alert")).toHaveTextContent(words);
    expect(within(confirm).getByRole("alert")).not.toHaveTextContent(
      /words for the log/,
    );
  },
);

it("says an agent can no longer be resumed when someone else already did", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  const row = await rowOf("Research bot");
  await h.user.click(row.getByRole("button", { name: "Resume Research bot" }));
  const confirm = await screen.findByRole("alertdialog");
  const stored = h.fake.state.agents.find((a) => a.agent_id === AGENT_RESEARCH);
  if (!stored) throw new Error("fixture");
  stored.status = "active";
  await h.user.click(
    within(confirm).getByRole("button", { name: "Resume agent" }),
  );
  expect(await within(confirm).findByRole("alert")).toHaveTextContent(
    /isn’t suspended/i,
  );
});

it("deletes an agent only after saying it is permanent", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  const row = await rowOf("Night shift");
  await h.user.click(row.getByRole("button", { name: "Delete Night shift" }));
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/permanent/i);
  expect(confirm).toHaveTextContent(/can’t be restored/i);
  expect(calls(h, "agents/delete")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete agent" }),
  );
  await waitFor(() =>
    expect(screen.queryByText("Night shift")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/delete")[0]?.body).toMatchObject({
    agent_id: AGENT_NIGHT,
  });
  expect(screen.getByText("Ops helper")).toBeVisible();
});

it("says the agents are not available yet on a server without the routes, and leaves the rest working", async () => {
  const h = mount({ agentsServed: false });
  await openTab(h.user, "Agents");
  expect(await screen.findByText("Not available yet")).toBeVisible();
  await openTab(h.user, "Communities");
  expect(await screen.findByText("Research")).toBeVisible();
});

it("shows this month's spend against the budget, tokens, and each workspace and agent, highest first", async () => {
  const h = mount();
  await openTab(h.user, "Usage");
  const total = await screen.findByRole("region", { name: "This month" });
  expect(within(total).getByText(/\$12\.50/)).toBeVisible();
  expect(within(total).getByText(/\$50\.00/)).toBeVisible();
  expect(within(total).getByText(/144,438/)).toBeVisible();
  expect(within(total).getByText(/4,080/)).toBeVisible();
  expect(
    within(total).getByRole("meter", { name: "Spend against the budget" }),
  ).toHaveAttribute("aria-valuenow", "12.5");
  const workspaces = within(
    screen.getByRole("table", { name: "Spend by community" }),
  );
  const names = workspaces
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("rowheader")[0]?.textContent);
  expect(names).toEqual(["Research", "Operations"]);
  const agents = within(screen.getByRole("table", { name: "Spend by agent" }));
  const agentRows = agents.getAllByRole("row").slice(1);
  expect(
    agentRows.map(
      (row) =>
        within(row).getAllByRole("rowheader")[0]?.firstElementChild
          ?.textContent,
    ),
  ).toEqual(["Ops helper", "Research bot", "Old importer"]);
  expect(
    within(agentRows[2] as HTMLElement).getByText("Deleted"),
  ).toBeVisible();
  expect(
    within(agentRows[0] as HTMLElement).queryByText("Deleted"),
  ).not.toBeInTheDocument();
  expect(
    await within(agentRows[0] as HTMLElement).findByText(
      "Ana (ana@acme.example)",
    ),
  ).toBeVisible();
  expect(screen.getByText(/not attributed to an agent/i)).toHaveTextContent(
    /\$0\.25/,
  );
  expect(screen.getByText(/as of/i)).toBeVisible();
  expect(screen.getByText(/gateway key/i)).toBeVisible();
  expect(screen.queryByText(/only the .* highest/i)).not.toBeInTheDocument();
});

const personRow = async (name: string | RegExp) => {
  const section = await screen.findByRole("region", { name: "Local agents" });
  const row = (await within(section).findByText(name)).closest("li");
  if (!row) throw new Error(`No row for ${name}`);
  return within(row as HTMLElement);
};

it("shows each person's local agents by key, with their spend, budget, access and key expiry", async () => {
  const h = mount();
  await openTab(h.user, "Usage");
  const section = await screen.findByRole("region", { name: "Local agents" });
  const ana = await personRow("Ana (ana@acme.example)");
  expect(ana.getByText(/\$1\.20/)).toBeVisible();
  expect(ana.getByText(/\$20\.00/)).toBeVisible();
  expect(ana.getByText(/30,000/)).toBeVisible();
  expect(ana.getByText("Gateway access on")).toBeVisible();
  expect(ana.getByText(/key expires/i)).toBeVisible();
  // The agent by the start and end of its key; its spend beside it.
  const agent = ana.getByText(
    new RegExp(`^${npubEncode(LOCAL_AGENT_PUBKEY).slice(0, 12)}…`),
  );
  expect(agent.closest("li")).toHaveTextContent(/\$1\.10/);
  expect(ana.getByText(/without an agent tag: \$0\.10/i)).toBeVisible();
  const ben = await personRow("Ben (ben@acme.example)");
  expect(ben.getByText("Gateway access revoked")).toBeVisible();
  expect(ben.getByText(/no active key/i)).toBeVisible();
  expect(within(section).queryByText(/highest/i)).not.toBeInTheDocument();
});

it("names a person nobody can name by their subject", async () => {
  const h = mount({
    spend: {
      people: [
        {
          subject: "x9-subject-stranger",
          spend_usd: 0,
          tokens: { input: 0, output: 0 },
          budget_usd: 20,
          gateway_access: "enabled",
          key_expires_at: null,
          local_agents: [],
          untagged_usd: 0,
        },
      ],
    },
  });
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/x9-subject-stranger/)).toBeVisible();
});

it("revokes a person's gateway access only after saying what it does, then shows it revoked", async () => {
  const h = mount();
  await openTab(h.user, "Usage");
  const ana = await personRow("Ana (ana@acme.example)");
  await h.user.click(
    ana.getByRole("button", { name: "Revoke gateway access for Ana" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/key to the AI gateway is deleted/i);
  expect(calls(h, "users/gateway-access")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Revoke access" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "users/gateway-access")[0]?.body).toMatchObject({
    subject: SUBJECT_ANA,
    enabled: false,
  });
  const after = await personRow("Ana (ana@acme.example)");
  expect(await after.findByText("Gateway access revoked")).toBeVisible();
  expect(
    after.getByRole("button", { name: "Restore gateway access for Ana" }),
  ).toBeEnabled();
});

it("restores a person's gateway access at once", async () => {
  const h = mount();
  await openTab(h.user, "Usage");
  const ben = await personRow("Ben (ben@acme.example)");
  await h.user.click(
    ben.getByRole("button", { name: "Restore gateway access for Ben" }),
  );
  expect(calls(h, "users/gateway-access")[0]?.body).toMatchObject({
    subject: SUBJECT_BEN,
    enabled: true,
  });
  const after = await personRow("Ben (ben@acme.example)");
  expect(await after.findByText("Gateway access on")).toBeVisible();
});

it("keeps a person's access and says so when the revocation is refused", async () => {
  const h = mount();
  await openTab(h.user, "Usage");
  h.fake.state.failures.set(
    "users/gateway-access",
    apiError(503, "temporarily_unavailable"),
  );
  const ana = await personRow("Ana (ana@acme.example)");
  await h.user.click(
    ana.getByRole("button", { name: "Revoke gateway access for Ana" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Revoke access" }),
  );
  expect(await within(confirm).findByRole("alert")).toBeVisible();
  await h.user.click(within(confirm).getByRole("button", { name: "Cancel" }));
  expect(
    (await personRow("Ana (ana@acme.example)")).getByText("Gateway access on"),
  ).toBeVisible();
});

it("shows no local agents part on a runtime that does not report people", async () => {
  const h = mount({ spend: { people: undefined } });
  await openTab(h.user, "Usage");
  await screen.findByRole("region", { name: "This month" });
  expect(
    screen.queryByRole("region", { name: "Local agents" }),
  ).not.toBeInTheDocument();
});

it("says when only the highest-spending people are listed", async () => {
  const h = mount({ spend: { people_truncated: true } });
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/highest-spending people/i)).toBeVisible();
});

it("says when only the highest-spending agents are listed", async () => {
  const h = mount({ spend: { agents_truncated: true } });
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/highest-spending agents/i)).toBeVisible();
});

it("says there is no spend yet this month", async () => {
  const h = mount({
    spend: {
      total_usd: 0,
      total_tokens: { input: 0, output: 0 },
      workspaces: [],
      agents: [],
      unattributed_usd: 0,
    },
  });
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/no agent has used a model/i)).toBeVisible();
});

it("says usage is not available yet on a server without it, and leaves the agents working", async () => {
  const h = mount({ spendServed: false });
  await openTab(h.user, "Usage");
  expect(await screen.findByText("Not available yet")).toBeVisible();
  await openTab(h.user, "Agents");
  expect(await screen.findByText("Ops helper")).toBeVisible();
});

it("says a gateway outage in words and recovers on retry", async () => {
  const h = mount(undefined, ({ fake }) =>
    fake.state.failures.set(
      "spend/summary",
      apiError(503, "temporarily_unavailable"),
    ),
  );
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/temporarily unavailable/i)).toBeVisible();
  await h.user.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByRole("region", { name: "This month" }),
  ).toBeVisible();
});

it("shows no model warning when the gateway could not say, and explains the other refusals of a resume", async () => {
  const h = mount({
    agents: [
      {
        agent_id: AGENT_RESEARCH,
        agent_name: "Research bot",
        status: "suspended",
        suspended_reason: "admin",
        model_status: null,
      },
    ],
  });
  await openTab(h.user, "Agents");
  const row = await rowOf("Research bot");
  expect(row.queryByText(/model/i, { selector: "p" })).not.toBeInTheDocument();
  for (const [status, code, words] of [
    [503, "directory_unavailable", /couldn’t check whether the owner/i],
    [409, "invalid_state", /another agent waiting to be verified/i],
  ] as const) {
    h.fake.state.failures.set("agents/resume", apiError(status, code));
    await h.user.click(
      row.getByRole("button", { name: "Resume Research bot" }),
    );
    const confirm = await screen.findByRole("alertdialog");
    expect(confirm).toHaveTextContent(/never verified/i);
    await h.user.click(
      within(confirm).getByRole("button", { name: "Resume agent" }),
    );
    expect(await within(confirm).findByRole("alert")).toHaveTextContent(words);
    await h.user.click(within(confirm).getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
  }
});

it("says the totals can exceed what the workspaces and agents add up to", async () => {
  const h = mount({ spend: { total_tokens: { input: 999999, output: 1 } } });
  await openTab(h.user, "Usage");
  expect(await screen.findByText(/999,999/)).toBeVisible();
  expect(
    screen.getByText(/name no agent, so they can be higher/i),
  ).toBeVisible();
});

it("lists each person with their Keycloak roles, last sign-in, agents and spend, read-only", async () => {
  const h = mount();
  await openTab(h.user, "Users");
  const ana = await rowOf("Ana");
  expect(ana.getByText("ana@acme.example")).toBeVisible();
  expect(ana.getByText("Agent enrollment")).toBeVisible();
  expect(ana.getByText("Remote agents")).toBeVisible();
  expect(ana.getByText("Colmenis access")).toBeVisible();
  expect(
    ana.getByText("colmenis-agents, colmenis-remote-agents, colmenis-user"),
  ).toBeVisible();
  expect(ana.getByText(/Dec 14, 2026/)).toBeVisible();
  expect(ana.getByText("1 agent")).toBeVisible();
  expect(ana.getByText("$8.60")).toBeVisible();
  expect(ana.queryByText("Access revoked")).not.toBeInTheDocument();
  const ben = await rowOf("Ben");
  expect(ben.getByText("Organization administrator")).toBeVisible();
  expect(ben.getByText("Community administrator")).toBeVisible();
  expect(ben.getByText("Organization admin role")).toBeVisible();
  const cora = await rowOf("Cora");
  expect(cora.getByText("Access revoked")).toBeVisible();
  expect(cora.getByText(/revoked on Dec 10, 2026/i)).toBeVisible();
  expect(cora.getByText("No agents")).toBeVisible();
  // The roles are a snapshot, and are changed in Keycloak, not here.
  expect(screen.getByText(/as of each person’s last sign-in/i)).toBeVisible();
  expect(screen.getByText(/next sign-in/i)).toBeVisible();
  expect(screen.getByText(/spend since/i)).toBeVisible();
  expect(
    screen.queryByRole("button", { name: /edit|remove|revoke/i }),
  ).not.toBeInTheDocument();
  expect(calls(h, "users/list")[0]?.body).toEqual({
    org_id: expect.any(String),
  });
});

it("searches people on the server and shows more when there is another page", async () => {
  const many = Array.from({ length: 51 }, (_, index) => ({
    subject: `subject-${index}`,
    name: `Person ${String(index).padStart(2, "0")}`,
    email: `p${index}@acme.example`,
  }));
  const h = mount({ users: many });
  await openTab(h.user, "Users");
  expect(await screen.findByText("Person 49")).toBeVisible();
  expect(screen.queryByText("Person 50")).not.toBeInTheDocument();
  await h.user.click(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findByText("Person 50")).toBeVisible();
  await h.user.type(
    screen.getByRole("searchbox", { name: "Search people" }),
    "Person 07",
  );
  await waitFor(() =>
    expect(screen.queryByText("Person 08")).not.toBeInTheDocument(),
  );
  expect(screen.getByText("Person 07")).toBeVisible();
  expect(calls(h, "users/list").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    query: "Person 07",
  });
});

it("still lists people when this month's spend can't be read", async () => {
  mount({ usersSpend: null });
  await screen.findByRole("tab", { name: "Users" });
  await userEvent.setup().click(await tab("Users"));
  const ana = await rowOf("Ana");
  expect(ana.getByText("Not available")).toBeVisible();
  expect(screen.getByText(/spend isn’t available right now/i)).toBeVisible();
});

it("says users are not available yet on a server without the route, or without its directory", async () => {
  const h = mount({ usersServed: false });
  await openTab(h.user, "Users");
  expect(await screen.findByText("Not available yet")).toBeVisible();
  await openTab(h.user, "Agents");
  expect(await screen.findByText("Ops helper")).toBeVisible();
  cleanup();
  const d = mount({ directory: false });
  await openTab(d.user, "Users");
  expect(await screen.findByText(/directory isn’t available/i)).toBeVisible();
});

async function openLocal(user: User) {
  await openTab(user, "Agents");
  await user.click(await screen.findByRole("tab", { name: "On computers" }));
}

it("keeps the hosted agents first and lists the agents on people's computers apart, without spend", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  expect(await screen.findByText("Ops helper")).toBeVisible();
  expect(screen.queryByText("Researcher")).not.toBeInTheDocument();
  await h.user.click(await screen.findByRole("tab", { name: "On computers" }));
  const researcher = await rowOf("Researcher");
  expect(await researcher.findByText("Ana (ana@acme.example)")).toBeVisible();
  expect(researcher.getByText("Active")).toBeVisible();
  expect(researcher.getByText("2 channels")).toBeVisible();
  expect(researcher.getByText("42 messages")).toBeVisible();
  expect(researcher.getByText(/ago|on Dec|just now/)).toHaveAttribute(
    "title",
    expect.stringMatching(/2026|12/),
  );
  expect(screen.queryByText(/spend|\$/i)).not.toBeInTheDocument();
  // An agent without a profile name is told apart by its key.
  const unnamed = await rowOf(`${PUBKEY_LOCAL_2.slice(0, 8)}…`);
  expect(unnamed.getByText("Inactive")).toBeVisible();
  expect(unnamed.getByText("Ben (ben@acme.example)")).toBeVisible();
  expect(calls(h, "agents/list").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    kind: "local",
  });
});

it("shows the channels of a local agent when its row is opened", async () => {
  const h = mount();
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  expect(row.queryByText("general")).not.toBeInTheDocument();
  await h.user.click(
    row.getByRole("button", { name: "Show channels of Researcher" }),
  );
  const general = within(
    (await row.findByText("general")).closest("li") as HTMLElement,
  );
  expect(general.getByText("acme.relay.colmenis.ai")).toBeVisible();
  expect(general.getByText("Member")).toBeVisible();
  expect(general.getByText("40 messages")).toBeVisible();
  const design = within(
    (await row.findByText("design")).closest("li") as HTMLElement,
  );
  expect(design.getByText("Owner")).toBeVisible();
});

it("removes a local agent from one channel and shows the agent the server returns", async () => {
  const h = mount();
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  await h.user.click(
    row.getByRole("button", { name: "Show channels of Researcher" }),
  );
  await h.user.click(
    await row.findByRole("button", {
      name: "Remove Researcher from general",
    }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Remove from channel" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/local-access")[0]?.body).toEqual({
    org_id: expect.any(String),
    agent_pubkey: PUBKEY_LOCAL,
    action: "remove_from_channel",
    community_host: "acme.relay.colmenis.ai",
    channel_id: CHANNEL_GENERAL,
  });
  const after = await rowOf("Researcher");
  await waitFor(() => expect(after.getByText("1 channel")).toBeVisible());
  expect(after.queryByText("42 messages")).not.toBeInTheDocument();
  expect(after.queryByText("general")).not.toBeInTheDocument();
});

it("says a channel the agent owns cannot be left", async () => {
  const h = mount();
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  await h.user.click(
    row.getByRole("button", { name: "Show channels of Researcher" }),
  );
  await h.user.click(
    await row.findByRole("button", { name: "Remove Researcher from design" }),
  );
  await h.user.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Remove from channel",
    }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /owns this channel|can’t be left|owner/i,
  );
  expect(calls(h, "agents/local-access")[0]?.body).toMatchObject({
    channel_id: CHANNEL_DESIGN,
  });
});

it("revokes a local agent after saying what it does, and restores it later", async () => {
  const h = mount();
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  await h.user.click(
    row.getByRole("button", { name: "Revoke access of Researcher" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/new grants|new access/i);
  expect(confirm).toHaveTextContent(/every channel/i);
  expect(confirm).toHaveTextContent(/connection lifetime|open connections/i);
  expect(calls(h, "agents/local-access")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Revoke access" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "agents/local-access")[0]?.body).toEqual({
    org_id: expect.any(String),
    agent_pubkey: PUBKEY_LOCAL,
    action: "revoke",
  });
  const revoked = await rowOf("Researcher");
  expect(await revoked.findByText("Revoked")).toBeVisible();
  expect(revoked.getByText("0 channels")).toBeVisible();
  expect(
    revoked.queryByRole("button", { name: "Revoke access of Researcher" }),
  ).not.toBeInTheDocument();
  await h.user.click(
    revoked.getByRole("button", { name: "Restore access of Researcher" }),
  );
  expect(calls(h, "agents/local-access").at(-1)?.body).toMatchObject({
    action: "restore",
  });
  const restored = await rowOf("Researcher");
  await waitFor(() => expect(restored.getByText("Inactive")).toBeVisible());
  expect(
    restored.getByRole("button", { name: "Revoke access of Researcher" }),
  ).toBeVisible();
});

it("says access is already revoked when the relay could not be reached, and finishes on retry", async () => {
  const h = mount();
  h.fake.state.relayDown = true;
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  await h.user.click(
    row.getByRole("button", { name: "Revoke access of Researcher" }),
  );
  await h.user.click(
    within(await screen.findByRole("alertdialog")).getByRole("button", {
      name: "Revoke access",
    }),
  );
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(/already revoked/i);
  expect(alert).toHaveTextContent(/try again/i);
  h.fake.state.relayDown = false;
  await h.user.click(
    within(screen.getByRole("alertdialog")).getByRole("button", {
      name: "Revoke access",
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
  );
  const after = await rowOf("Researcher");
  expect(await after.findByText("0 channels")).toBeVisible();
});

it("says activity is unavailable when the relay could not be read", async () => {
  const h = mount({
    localAgents: [{ messages: null, channels: null, channels_truncated: null }],
  });
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  expect(row.getAllByText("Activity unavailable").length).toBeGreaterThan(0);
  expect(row.queryByText(/messages/)).not.toBeInTheDocument();
  expect(
    row.queryByRole("button", { name: "Show channels of Researcher" }),
  ).not.toBeInTheDocument();
});

it("shows an access value it does not know as unknown", async () => {
  const h = mount({ localAgents: [{ access: "frozen" }] });
  await openLocal(h.user);
  expect(await (await rowOf("Researcher")).findByText("Unknown")).toBeVisible();
});

it("says there are no agents on computers, and pages through more", async () => {
  const none = mount({ localAgents: [] });
  await openLocal(none.user);
  expect(await screen.findByText("No agents on computers")).toBeVisible();
  cleanup();
  const many = Array.from({ length: 51 }, (_, index) => ({
    agent_pubkey: index.toString(16).padStart(64, "0"),
    agent_name: `Local ${String(index).padStart(2, "0")}`,
  }));
  const h = mount({ localAgents: many });
  await openLocal(h.user);
  expect(await screen.findByText("Local 49")).toBeVisible();
  expect(screen.queryByText("Local 50")).not.toBeInTheDocument();
  await h.user.click(screen.getByRole("button", { name: "Show more" }));
  expect(await screen.findByText("Local 50")).toBeVisible();
  expect(calls(h, "agents/list").at(-1)?.body).toMatchObject({
    kind: "local",
    cursor: "50",
  });
});

it("says in words that the local agents could not be loaded, and retries", async () => {
  const h = mount();
  await openTab(h.user, "Agents");
  await screen.findByText("Ops helper");
  h.fake.state.failures.set(
    "agents/list",
    apiError(503, "temporarily_unavailable"),
  );
  await h.user.click(await screen.findByRole("tab", { name: "On computers" }));
  await h.user.click(await screen.findByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Researcher")).toBeVisible();
});

it("names the owner of a local agent from the organization's people when they are in no workspace", async () => {
  const h = mount({
    localAgents: [{ owner_subject: "e5-subject-eva" }],
    users: [
      { subject: "e5-subject-eva", email: "eva@acme.example", name: "Eva" },
    ],
  });
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  expect(await row.findByText("Eva (eva@acme.example)")).toBeVisible();
  expect(calls(h, "users/list").length).toBeGreaterThan(0);
});

it("names the owner of a local agent from a workspace when the people list is not available", async () => {
  const h = mount({ usersServed: false });
  await openLocal(h.user);
  const row = await rowOf("Researcher");
  expect(await row.findByText("Ana (ana@acme.example)")).toBeVisible();
});

// ---- Integrations: Odoo ---------------------------------------------------

const API_KEY = "odoo-api-key-1234567890";
const DAY = 86_400_000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString().replace(/\.\d+Z$/, "Z");

async function openForm(h: FakeMount, name: string) {
  await openTab(h.user, "Integrations");
  await h.user.click(await screen.findByRole("button", { name }));
}
const typeKey = (form: ReturnType<typeof within>, user: User, key = API_KEY) =>
  user.type(form.getByLabelText(/^API key/), key);

it("lists an integration with its status, last check, areas, key age and the catalog", async () => {
  const h = mount({
    integrations: [
      {
        name: "Acme Odoo",
        workspace_ids: [WS_RESEARCH],
        secret_updated_at: daysFromNow(-40),
      },
    ],
  });
  await openTab(h.user, "Integrations");
  const row = await rowOf("Acme Odoo");
  expect(row.getByText(/acme\.odoo\.com/)).toBeVisible();
  expect(row.getByText(/Production/)).toBeVisible();
  expect(row.getByText("Active")).toBeVisible();
  expect(row.getByText("Enabled")).toBeVisible();
  expect(row.getByText(/Communities: Research/)).toBeVisible();
  expect(row.getByText(/Odoo 19\.0/)).toBeVisible();
  expect(row.getByText(/Colmenis API/)).toBeVisible();
  expect(row.getByText(/Acme S\.A\. de C\.V\./)).toBeVisible();
  expect(row.getByText(/Contacts: readable/i)).toBeVisible();
  expect(row.getByText(/Sales: readable.*can also write/i)).toBeVisible();
  expect(row.getByText(/Inventory: .*can’t read/i)).toBeVisible();
  expect(row.getByText(/Key changed 40 days ago/)).toBeVisible();
  const catalog = screen.getByRole("region", { name: "What agents can read" });
  expect(within(catalog).getByText(/search_contacts/)).toBeVisible();
  expect(within(catalog).getByText(/quantity on hand/)).toBeVisible();
  expect(within(catalog).getByText(/names of linked records/i)).toBeVisible();
  expect(document.body).not.toHaveTextContent(API_KEY);
});

it("warns 14 and 3 days before a key expires, and when it has", async () => {
  const h = mount({
    integrations: [
      { name: "Far", secret_expires_at: daysFromNow(60) },
      { name: "Soon", secret_expires_at: daysFromNow(10) },
      { name: "Urgent", secret_expires_at: daysFromNow(2) },
      { name: "Gone", secret_expires_at: daysFromNow(-1) },
    ],
  });
  await openTab(h.user, "Integrations");
  expect((await rowOf("Far")).queryByText(/Rotate it/)).toBeNull();
  expect(
    (await rowOf("Soon")).getByText(/expires in 10 days.*soon/i),
  ).toBeVisible();
  expect(
    (await rowOf("Urgent")).getByText(/expires in 2 days.*now/i),
  ).toBeVisible();
  expect((await rowOf("Gone")).getByText(/has expired.*now/i)).toBeVisible();
});

it("connects Odoo with a write-only key, once even after a lost reply, and says what it grants", async () => {
  const h = mount();
  await openForm(h, "Connect Odoo");
  const form = await dialog("Connect Odoo");
  const f = within(form);
  expect(
    f.getByText(/dedicated Odoo user without Settings rights/i),
  ).toBeVisible();
  expect(f.getByText(/read-only API key is recommended/i)).toBeVisible();
  expect(
    f.getByText(/staging databases hold a copy of production data/i),
  ).toBeVisible();
  expect(f.getByText(/everybody who can instruct the agents/i)).toBeVisible();
  expect(f.getByText(/restarts the agents/i)).toBeVisible();
  expect(f.getByLabelText(/^API key/)).toHaveAttribute("type", "password");
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Acme Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://acme.odoo.com",
  );
  await choose(h.user, "Contacts", "Read");
  await h.user.click(f.getByRole("checkbox", { name: "Research" }));
  await typeKey(f, h.user);
  h.fake.state.lostReplies.add("integrations/create");
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  await f.findByRole("alert");
  // The key was cleared when it was sent; a retry needs it again, and keeps the idempotency key.
  expect(f.getByLabelText(/^API key/)).toHaveValue("");
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "integrations/create");
  expect(sent).toHaveLength(2);
  expect(sent[0]?.body.idempotency_key).toBe(sent[1]?.body.idempotency_key);
  expect(sent[1]?.body).toMatchObject({
    kind: "odoo",
    name: "Acme Odoo",
    settings: { url: "https://acme.odoo.com", environment: "production" },
    secret: { api_key: API_KEY },
    areas: { contacts: "read", sales: "none", inventory: "none" },
    workspace_ids: [WS_RESEARCH],
  });
  expect(sent[1]?.body.settings).not.toHaveProperty("database");
  expect(h.fake.state.integrations).toHaveLength(1);
  expect(await screen.findByText("Acme Odoo")).toBeVisible();
  expect(document.body).not.toHaveTextContent(API_KEY);
});

it("saves a key whose Odoo user has the Settings right only after the admin accepts the risk", async () => {
  const h = mount();
  h.fake.state.odooAdminUser = true;
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Aigentis Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://odoo.aigentis.com.mx",
  );
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  const warning = await f.findByRole("alert");
  expect(warning).toHaveTextContent(/has the Settings right/i);
  expect(warning).toHaveTextContent(
    /read and change everything in Odoo, including users and configuration/i,
  );
  expect(warning).toHaveTextContent(/dedicated Odoo user without Settings/i);
  const accept = f.getByRole("checkbox", {
    name: "I understand the risk and want to use this key anyway",
  });
  expect(accept).not.toBeChecked();
  await typeKey(f, h.user);
  expect(f.getByRole("button", { name: "Connect" })).toBeDisabled();
  await h.user.click(accept);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "integrations/create");
  expect(sent).toHaveLength(2);
  expect(sent[0]?.body).not.toHaveProperty("accept_admin_user_risk");
  expect(sent[1]?.body.accept_admin_user_risk).toBe(true);
  expect(await screen.findByText("Key has admin rights")).toBeVisible();
  expect(document.body).not.toHaveTextContent(API_KEY);
});

it("after an admin-rights refusal, says why Connect is disabled until the key is pasted again", async () => {
  const h = mount();
  h.fake.state.odooAdminUser = true;
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Aigentis Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://odoo.aigentis.com.mx",
  );
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  const warning = await f.findByRole("alert");
  expect(warning).toHaveTextContent(
    /Paste the API key again and tick the box to continue/i,
  );
  // Ticking first: still disabled, and the reason is visible.
  await h.user.click(
    f.getByRole("checkbox", {
      name: "I understand the risk and want to use this key anyway",
    }),
  );
  expect(f.getByRole("button", { name: "Connect" })).toBeDisabled();
  expect(f.getByText("Enter the API key of the Odoo user.")).toBeVisible();
  await typeKey(f, h.user);
  expect(f.getByRole("button", { name: "Connect" })).toBeEnabled();
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const sent = calls(h, "integrations/create");
  expect(sent).toHaveLength(2);
  expect(sent[1]?.body.accept_admin_user_risk).toBe(true);
});

it("connects a custom-domain Odoo by its origin, from the web client's address", async () => {
  const h = mount();
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Aigentis Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://Odoo.Aigentis.com.mx/odoo",
  );
  await choose(h.user, "Contacts", "Read");
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "integrations/create")[0]?.body.settings).toEqual({
    url: "https://odoo.aigentis.com.mx",
    environment: "production",
  });
});

it.each([
  "http://odoo.acme.example",
  "https://odoo.acme.example:8069",
  "https://10.0.0.1",
  "https://odoo.acme.example/erp",
])("refuses %s before sending anything", async (address) => {
  const h = mount();
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Acme Odoo");
  await h.user.type(f.getByRole("textbox", { name: "Odoo URL" }), address);
  await typeKey(f, h.user);
  expect(f.getByText(/Enter the https address of your Odoo/)).toBeVisible();
  expect(f.getByRole("button", { name: "Connect" })).toBeDisabled();
  expect(calls(h, "integrations/create")).toHaveLength(0);
});

it("explains why Odoo refused a key, and never shows the key", async () => {
  const h = mount();
  h.fake.state.odooFailure = "administrator_user";
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Acme Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://acme.dev.odoo.com",
  );
  await h.user.type(f.getByRole("textbox", { name: /^Database/ }), "acme-dev");
  await choose(h.user, "Environment", "Staging");
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  const alert = await f.findByRole("alert");
  expect(alert).toHaveTextContent(/has the Settings right/i);
  expect(alert).not.toHaveTextContent(API_KEY);
  expect(h.fake.state.integrations).toHaveLength(0);
  expect(calls(h, "integrations/create")[0]?.body.settings).toEqual({
    url: "https://acme.dev.odoo.com",
    database: "acme-dev",
    environment: "staging",
  });
});

it("explains a workspace that already has an Odoo integration and the limit of ten", async () => {
  const h = mount({
    integrations: [{ name: "Other", workspace_ids: [WS_RESEARCH] }],
  });
  await openForm(h, "Connect Odoo");
  const f = within(await dialog("Connect Odoo"));
  await h.user.type(f.getByRole("textbox", { name: "Name" }), "Acme Odoo");
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://acme.odoo.com",
  );
  await h.user.click(f.getByRole("checkbox", { name: "Research" }));
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  expect(await f.findByRole("alert")).toHaveTextContent(
    /already has an Odoo integration/i,
  );
  h.fake.state.failures.set(
    "integrations/create",
    apiError(422, "quota_exceeded"),
  );
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Connect" }));
  expect(await f.findByRole("alert")).toHaveTextContent(/at most 10/i);
});

it("needs a new key to change the address, rotates a key, and sends the revision it read", async () => {
  const h = mount({ integrations: [{ name: "Acme Odoo" }] });
  await openForm(h, "Edit Acme Odoo");
  const f = within(await dialog("Edit Acme Odoo"));
  expect(f.getByLabelText(/^API key/)).toHaveValue("");
  await h.user.clear(f.getByRole("textbox", { name: "Odoo URL" }));
  await h.user.type(
    f.getByRole("textbox", { name: "Odoo URL" }),
    "https://acme.dev.odoo.com",
  );
  expect(f.getByText(/needs a new API key/i)).toBeVisible();
  expect(f.getByRole("button", { name: "Save changes" })).toBeDisabled();
  await typeKey(f, h.user);
  await h.user.click(f.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const body = calls(h, "integrations/update").at(-1)?.body;
  expect(body).toMatchObject({
    expected_revision: 1,
    settings: {
      url: "https://acme.dev.odoo.com",
      database: "acme-main-1234567",
      environment: "production",
    },
    secret: { api_key: API_KEY },
  });
  expect(body).not.toHaveProperty("enabled");
  expect(h.fake.state.integrations[0]?.settings.url).toBe(
    "https://acme.dev.odoo.com",
  );
  expect(document.body).not.toHaveTextContent(API_KEY);
});

it("switches an integration off and changes its areas without a key", async () => {
  const h = mount({ integrations: [{ name: "Acme Odoo" }] });
  await openForm(h, "Edit Acme Odoo");
  const f = within(await dialog("Edit Acme Odoo"));
  await h.user.click(f.getByRole("checkbox", { name: "Enabled" }));
  await choose(h.user, "Inventory", "Read");
  await h.user.click(f.getByRole("button", { name: "Save changes" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "integrations/update").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    integration_id: INTEGRATION_ODOO,
    expected_revision: 1,
    enabled: false,
    areas: { contacts: "read", sales: "read", inventory: "read" },
  });
  expect(h.fake.state.integrations[0]?.enabled).toBe(false);
});

it("does not overwrite another admin's change to an integration", async () => {
  const h = mount({ integrations: [{ name: "Acme Odoo" }] });
  await openForm(h, "Edit Acme Odoo");
  const f = within(await dialog("Edit Acme Odoo"));
  const stored = h.fake.state.integrations[0];
  if (!stored) throw new Error("fixture");
  stored.name = "Renamed elsewhere";
  stored.revision = 2;
  await h.user.click(f.getByRole("checkbox", { name: "Enabled" }));
  await h.user.click(f.getByRole("button", { name: "Save changes" }));
  expect(await f.findByText(/someone else changed this/i)).toBeVisible();
  await h.user.click(
    f.getByRole("button", { name: "Load the latest changes" }),
  );
  const latest = await dialog("Edit Renamed elsewhere");
  expect(within(latest).getByRole("textbox", { name: "Name" })).toHaveValue(
    "Renamed elsewhere",
  );
  expect(stored.enabled).toBe(true);
});

it("tests the connection and shows what Odoo said, without a key in the request", async () => {
  const h = mount({ integrations: [{ name: "Acme Odoo" }] });
  await openTab(h.user, "Integrations");
  h.fake.state.odooFailure = "invalid_credentials";
  await h.user.click(
    await screen.findByRole("button", { name: "Test connection Acme Odoo" }),
  );
  const row = await rowOf("Acme Odoo");
  expect(await row.findByText(/Odoo refused the API key/i)).toBeVisible();
  expect(row.getByText("Failed")).toBeVisible();
  expect(calls(h, "integrations/verify")[0]?.body).toEqual({
    org_id: expect.any(String),
    integration_id: INTEGRATION_ODOO,
  });
});

it("disconnects after confirming, and says deleting the key in Odoo is the emergency stop", async () => {
  const h = mount({ integrations: [{ name: "Acme Odoo" }] });
  await openTab(h.user, "Integrations");
  await h.user.click(
    await screen.findByRole("button", { name: "Disconnect Acme Odoo" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  expect(confirm).toHaveTextContent(/emergency stop/i);
  expect(confirm).toHaveTextContent(/delete the key in Odoo/i);
  expect(calls(h, "integrations/delete")).toHaveLength(0);
  await h.user.click(
    within(confirm).getByRole("button", { name: "Disconnect" }),
  );
  await waitFor(() =>
    expect(screen.queryByText("Acme Odoo")).not.toBeInTheDocument(),
  );
  expect(calls(h, "integrations/delete")).toHaveLength(1);
});

it("says the section is not available yet when integrations aren't configured or served, and leaves the rest working", async () => {
  for (const options of [
    { integrationsConfigured: false },
    { integrationsServed: false },
  ]) {
    cleanup();
    const h = mount(options);
    await openTab(h.user, "Integrations");
    expect(await screen.findByText("Not available yet")).toBeVisible();
    await openTab(h.user, "Communities");
    expect(await screen.findByText("Research")).toBeVisible();
  }
});

it("counts the agent requests waiting for an administrator, and approves one for the person who asked", async () => {
  const h = mount({
    agentDrafts: [
      wireAgentDraft(),
      wireAgentDraft({
        draft_id: "0193f0a0-0000-4000-8000-0000000000d2",
        form: { agent_name: "Writer" },
      }),
    ],
  });
  await openTab(h.user, "Agent requests (2)");
  const request = await screen.findByRole("listitem", {
    name: "Sales scout for Ben (ben@acme.example)",
  });
  expect(within(request).getByText("Waiting for approval")).toBeVisible();
  expect(within(request).getByText("Find sales leads")).toBeVisible();
  expect(within(request).getByText(/through Jarvis/)).toBeVisible();
  await h.user.click(within(request).getByRole("button", { name: "Approve" }));
  await waitFor(() =>
    expect(calls(h, "agent-drafts/approve")[0]?.body).toEqual({
      org_id: h.fake.state.orgs[0]?.org_id,
      draft_id: "0193f0a0-0000-4000-8000-0000000000d1",
    }),
  );
  // It leaves the waiting list, and the count follows.
  await waitFor(() =>
    expect(
      screen.queryByRole("listitem", {
        name: "Sales scout for Ben (ben@acme.example)",
      }),
    ).toBeNull(),
  );
  expect(await tab("Agent requests (1)")).toBeVisible();
  // Answered requests say who answered.
  await h.user.click(
    screen.getByRole("button", { name: "Show answered requests" }),
  );
  const answered = await screen.findByRole("listitem", {
    name: /^Sales scout for/,
  });
  expect(within(answered).getByText("Approved")).toBeVisible();
  expect(
    within(answered).queryByRole("button", { name: "Approve" }),
  ).toBeNull();
});

it("rejects an agent request and says why an answer failed", async () => {
  const h = mount({ agentDrafts: [wireAgentDraft()] });
  h.fake.state.failures.set(
    "agent-drafts/approve",
    apiError(422, "requester_not_member"),
  );
  await openTab(h.user, "Agent requests (1)");
  const request = await screen.findByRole("listitem", {
    name: /^Sales scout for/,
  });
  await h.user.click(within(request).getByRole("button", { name: "Approve" }));
  expect(await within(request).findByRole("alert")).toHaveTextContent(
    "no longer a member of the community",
  );
  await h.user.click(within(request).getByRole("button", { name: "Reject" }));
  await waitFor(() => expect(calls(h, "agent-drafts/reject")).toHaveLength(1));
  expect(await screen.findByText("No requests waiting")).toBeVisible();
  expect(await tab("Agent requests")).toBeVisible();
});
