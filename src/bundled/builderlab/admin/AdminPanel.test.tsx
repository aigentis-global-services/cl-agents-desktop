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
import { afterEach, expect, it, vi } from "vitest";
import { ToastProvider } from "../../../shared/design-system/ui/Toast";
import { AdminPanel } from "./AdminPanel";
import { apiError } from "./fake-server";
import { adminFixture } from "./testing";
import { WS_OPS, WS_RESEARCH } from "./wire-fixtures";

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
  expect(await tab("Workspaces")).toBeVisible();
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
  expect(await tab("Workspaces")).toBeVisible();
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
  const usage = screen.getByRole("region", { name: "Workspace usage" });
  expect(within(usage).getByText("Research")).toBeVisible();
});

it("creates a workspace, and a retry after a lost reply does not create a second", async () => {
  const h = mount();
  await openTab(h.user, "Workspaces");
  await h.user.click(
    await screen.findByRole("button", { name: "New workspace" }),
  );
  const form = await dialog("New workspace");
  await h.user.type(within(form).getByRole("textbox", { name: "Name" }), "Lab");
  h.fake.state.lostReplies.add("workspaces/create");
  await h.user.click(
    within(form).getByRole("button", { name: "Create workspace" }),
  );
  expect(
    await within(form).findByText(/couldn’t reach colmenis/i),
  ).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Create workspace" }),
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
  await openTab(h.user, "Workspaces");
  await h.user.click(
    await screen.findByRole("button", { name: "New workspace" }),
  );
  const form = await dialog("New workspace");
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.type(name, "Research");
  await h.user.click(
    within(form).getByRole("button", { name: "Create workspace" }),
  );
  expect(
    await within(form).findByText(/already uses that name/i),
  ).toBeVisible();
  await h.user.clear(name);
  await h.user.type(name, "Research two");
  await h.user.click(
    within(form).getByRole("button", { name: "Create workspace" }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  const [first, second] = calls(h, "workspaces/create");
  expect(second?.body.idempotency_key).not.toBe(first?.body.idempotency_key);
});

it("edits only what changed and sends the revision it read", async () => {
  const h = mount();
  await openTab(h.user, "Workspaces");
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
  await openTab(h.user, "Workspaces");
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
  await openTab(h.user, "Workspaces");
  await h.user.click(
    await screen.findByRole("button", { name: "Delete Operations" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete workspace" }),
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
  await openTab(h.user, "Workspaces");
  await h.user.click(
    await screen.findByRole("button", { name: "Delete Research" }),
  );
  const confirm = await screen.findByRole("alertdialog");
  await h.user.click(
    within(confirm).getByRole("button", { name: "Delete workspace" }),
  );
  expect(await within(confirm).findByText(/still has agents/i)).toBeVisible();
});

it("adds a member found in the directory", async () => {
  const h = mount();
  await openTab(h.user, "Workspaces");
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
  await openTab(h.user, "Workspaces");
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
  await openTab(h.user, "Workspaces");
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
  const key = within(form).getByLabelText("API key");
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
  expect(within(form).getByLabelText("API key")).toHaveValue("");
  await h.user.type(within(form).getByLabelText("API key"), secret);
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
    await within(confirm).findByText(/workspace still uses this connection/i),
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
  expect(await tab("Workspaces")).toBeVisible();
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
      /everybody who can use an agent of a chosen workspace/i,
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
  await openTab(h.user, "Workspaces");
  expect(await screen.findByText("Research")).toBeVisible();
});
