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
import { createHash } from "node:crypto";
import { afterEach, expect, it } from "vitest";
import { ToastProvider } from "../../../shared/design-system/ui/Toast";
import { AdminPanel } from "./AdminPanel";
import type { AdminCommunity } from "./communities";
import { apiError } from "./fake-server";
import { adminFixture } from "./testing";
import type { ObjectUploader } from "./upload";
import {
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  wireKnowledgeRun,
} from "./wire-fixtures";

afterEach(cleanup);

const BASE = "01930000-0000-7000-8000-0000000000b1";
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
/** An own base of the General community, as the runtime replies for one. */
const OWN = {
  provider: "colmenis",
  name: "handbook",
  description: "The employee handbook",
  knowledge_base_id: null,
  community_id: COMMUNITY_GENERAL,
  vector_store: { id: `kb_${BASE}`, state: "registered" },
};

function mount(
  options?: Parameters<typeof adminFixture>[0],
  setup?: { communities?: AdminCommunity[]; uploader?: ObjectUploader },
) {
  const h = adminFixture(options);
  const user = userEvent.setup();
  // The object store: what the page's PUT to a presigned URL reaches.
  const uploader: ObjectUploader =
    setup?.uploader ??
    ((upload, bytes) => h.fake.put(upload.url, upload.headers, bytes));
  render(
    <ToastProvider>
      <AdminPanel
        client={h.client}
        uploader={uploader}
        communities={{
          list: async () => setup?.communities ?? [general, design],
        }}
      />
    </ToastProvider>,
  );
  return { ...h, user };
}
type H = ReturnType<typeof mount>;
const calls = (h: H, route: string) =>
  h.fake.state.calls.filter((call) => call.route === route);
async function openKnowledge(h: H) {
  await h.user.click(await screen.findByRole("tab", { name: "Knowledge" }));
}
async function openBase(h: H, name = "handbook") {
  await openKnowledge(h);
  await h.user.click(
    await screen.findByRole("button", { name: `Manage ${name}` }),
  );
  await screen.findByRole("heading", { name });
}
const sha256 = (text: string) =>
  createHash("sha256").update(text).digest("hex");
async function upload(h: H, file: File) {
  await h.user.upload(screen.getByLabelText("Choose files to upload"), file);
}
const pdf = (name = "figures.pdf", body = "quarterly figures") =>
  new File([body], name, { type: "application/pdf" });

it("creates an own base in the community the admin picks, and opens it", async () => {
  const h = mount();
  await openKnowledge(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Create a base" }),
  );
  const form = await screen.findByRole("dialog", {
    name: "Create a knowledge base",
  });
  await h.user.click(within(form).getByRole("combobox", { name: "Community" }));
  await h.user.click(await screen.findByRole("option", { name: "Design" }));
  await h.user.type(
    within(form).getByRole("textbox", { name: "Name" }),
    "handbook",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: "Description" }),
    "The employee handbook",
  );
  await h.user.click(within(form).getByRole("button", { name: "Create" }));
  // The base opens: its state, what it holds and its search index.
  expect(
    await screen.findByRole("heading", { name: "handbook" }),
  ).toBeVisible();
  expect(calls(h, "knowledge/create")[0]?.body).toEqual({
    org_id: expect.any(String),
    idempotency_key: expect.any(String),
    community_id: COMMUNITY_DESIGN,
    name: "handbook",
    description: "The employee handbook",
    provider: "colmenis",
  });
  expect(await screen.findByText(/Search index ready/)).toBeVisible();
  expect(
    await screen.findByText("0 files · 0 B stored · 0 indexed pages"),
  ).toBeVisible();
  expect(screen.getByText("Nothing indexed yet")).toBeVisible();
  expect(h.fake.state.knowledge[0]).toMatchObject({
    provider: "colmenis",
    knowledge_base_id: null,
  });
});

it("says which limit a base creation hit", async () => {
  const h = mount();
  await openKnowledge(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Create a base" }),
  );
  const form = await screen.findByRole("dialog", {
    name: "Create a knowledge base",
  });
  await h.user.type(within(form).getByRole("textbox", { name: "Name" }), "a");
  await h.user.type(
    within(form).getByRole("textbox", { name: "Description" }),
    "A",
  );
  for (const [reason, words] of [
    ["bases_per_community", /community has reached its limit/],
    ["bases_per_organization", /organization has reached its limit/],
  ] as const) {
    h.fake.state.failures.set(
      "knowledge/create",
      apiError(422, "quota_exceeded", {}, reason),
    );
    await h.user.click(within(form).getByRole("button", { name: "Create" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(words);
  }
});

it("lets a community admin create a base in their community only, and still not register a Bedrock one", async () => {
  const h = mount(
    { communityAdmin: [COMMUNITY_DESIGN], available: ["ABCDEFGHIJ"] },
    { communities: [design] },
  );
  await openKnowledge(h);
  expect(
    screen.queryByRole("button", { name: "Register a base" }),
  ).not.toBeInTheDocument();
  await h.user.click(
    await screen.findByRole("button", { name: "Create a base" }),
  );
  const form = await screen.findByRole("dialog", {
    name: "Create a knowledge base",
  });
  await h.user.click(within(form).getByRole("combobox", { name: "Community" }));
  expect(await screen.findAllByRole("option")).toHaveLength(1);
  await h.user.click(screen.getByRole("option", { name: "Design" }));
  await h.user.type(
    within(form).getByRole("textbox", { name: "Name" }),
    "handbook",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: "Description" }),
    "The handbook",
  );
  await h.user.click(within(form).getByRole("button", { name: "Create" }));
  expect(
    await screen.findByRole("heading", { name: "handbook" }),
  ).toBeVisible();
  expect(h.fake.state.knowledge[0]).toMatchObject({
    community_id: COMMUNITY_DESIGN,
    provider: "colmenis",
  });
});

it("uploads a file: its SHA-256, the upload URL, the bytes with exactly the returned headers, then commit", async () => {
  const h = mount({ knowledge: [OWN] });
  await openBase(h);
  expect(await screen.findByText("No files yet")).toBeVisible();
  await upload(h, pdf());
  expect(
    await screen.findByText(
      "figures.pdf was sent and is waiting to be indexed.",
    ),
  ).toBeVisible();
  expect(calls(h, "knowledge/files/upload-url")[0]?.body).toMatchObject({
    knowledge_id: BASE,
    path: "/figures.pdf",
    mime: "application/pdf",
    size: 17,
    sha256: sha256("quarterly figures"),
  });
  const [sent] = h.fake.state.putLog;
  expect(sent?.headers).toEqual({
    "Content-Length": "17",
    "x-amz-checksum-sha256": "signed-checksum",
  });
  expect(new TextDecoder().decode(sent?.bytes)).toBe("quarterly figures");
  expect(calls(h, "knowledge/files/commit")).toHaveLength(1);
  const table = await screen.findByRole("table", {
    name: "Files of the knowledge base",
  });
  expect(within(table).getByText("/figures.pdf")).toBeVisible();
  expect(within(table).getByText("Waiting to be indexed")).toBeVisible();
});

it("says what went wrong with an upload: a limit, a format, or a file that never arrived", async () => {
  const h = mount({ knowledge: [OWN] });
  await openBase(h);
  await screen.findByText("No files yet");
  await upload(h, new File(["x"], "tool.exe"));
  expect(
    await screen.findByText(/tool\.exe: That format can’t be indexed/),
  ).toBeVisible();
  h.fake.state.ownLimits.files = 0;
  await upload(h, pdf("two.pdf"));
  expect(
    await screen.findByText(
      /two\.pdf: This base has reached its limit of files/,
    ),
  ).toBeVisible();
  h.fake.state.ownLimits.files = 5000;
  const huge = pdf("huge.pdf");
  Object.defineProperty(huge, "size", { value: 60 * 1024 * 1024 });
  await upload(h, huge);
  expect(
    await screen.findByText(/huge\.pdf: That file is over the 50 MiB/),
  ).toBeVisible();
  // The size is checked before any request: nothing was asked for it.
  expect(
    calls(h, "knowledge/files/upload-url").map((c) => c.body.path),
  ).toEqual(["/tool.exe", "/two.pdf"]);
  h.fake.state.failures.set(
    "knowledge/files/upload-url",
    apiError(422, "quota_exceeded", {}, "community_storage"),
  );
  await upload(h, pdf("three.pdf"));
  expect(
    await screen.findByText(
      /three\.pdf: This community has used all the storage/,
    ),
  ).toBeVisible();
});

it("says so when the object store did not take the file before commit", async () => {
  const h = mount({ knowledge: [OWN] }, { uploader: async () => {} });
  await openBase(h);
  await screen.findByText("No files yet");
  await upload(h, pdf());
  expect(
    await screen.findByText(/figures\.pdf: The file hadn’t finished uploading/),
  ).toBeVisible();
});

it("shows the state of every file, says why one is not indexed, and deletes one", async () => {
  const states = [
    ["uploading", "Uploading"],
    ["pending", "Waiting to be indexed"],
    ["indexing", "Indexing"],
    ["indexed", "Indexed"],
    ["failed", "Failed"],
    ["too_large", "Too large"],
    ["unsupported", "Not supported"],
  ] as const;
  const h = mount({
    knowledge: [OWN],
    files: states.map(([state], index) => ({
      knowledge_id: BASE,
      path: `/${state}.pdf`,
      name: `${state}.pdf`,
      state,
      pages: state === "indexed" ? 3 : null,
      size: 1024 * (index + 1),
    })),
  });
  await openBase(h);
  const table = await screen.findByRole("table", {
    name: "Files of the knowledge base",
  });
  for (const [state, label] of states) {
    const row = within(table).getByText(`/${state}.pdf`).closest("tr");
    if (!row) throw new Error(state);
    // The badge, not the hint that may repeat the word.
    expect(within(row).getAllByText(label).length).toBeGreaterThan(0);
  }
  expect(within(table).getByText(/Over the 50 MiB limit/)).toBeVisible();
  expect(within(table).getByText(/Upload the file again/)).toBeVisible();
  expect(within(table).getByText("4 KiB · 3 pages")).toBeVisible();
  await h.user.click(
    screen.getByRole("button", { name: "Delete /failed.pdf" }),
  );
  await h.user.click(
    await screen.findByRole("button", { name: "Delete file" }),
  );
  await waitFor(() =>
    expect(screen.queryByText("/failed.pdf")).not.toBeInTheDocument(),
  );
  expect(calls(h, "knowledge/files/delete")[0]?.body).toMatchObject({
    knowledge_id: BASE,
  });
});

it("adds a website with its scope and schedule, and explains an address that is not public", async () => {
  const h = mount({ knowledge: [OWN] });
  await openBase(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Add a website" }),
  );
  const form = await screen.findByRole("dialog", { name: "Add a website" });
  await h.user.type(
    within(form).getByRole("textbox", { name: /Pages to start from/ }),
    "https://169.254.169.254/latest",
  );
  await h.user.click(within(form).getByRole("button", { name: "Add" }));
  expect(await within(form).findByRole("alert")).toHaveTextContent(
    /That address isn’t public/,
  );
  await h.user.clear(
    within(form).getByRole("textbox", { name: /Pages to start from/ }),
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Pages to start from/ }),
    "https://docs.acme.example/guide",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Stay under this path/ }),
    "/guide",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Link depth/ }),
    "1",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Most pages/ }),
    "50",
  );
  await h.user.click(within(form).getByRole("button", { name: "Add" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "knowledge/sources/add").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    knowledge_id: BASE,
    kind: "web",
    seeds: ["https://docs.acme.example/guide"],
    path_prefix: "/guide",
    max_depth: 1,
    max_pages: 50,
    schedule: "weekly",
  });
  expect(
    await screen.findByText("https://docs.acme.example/guide"),
  ).toBeVisible();
});

it("adds a public Git repository with its branch and globs", async () => {
  const h = mount({ knowledge: [OWN] });
  await openBase(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Add a Git repository" }),
  );
  const form = await screen.findByRole("dialog", {
    name: "Add a Git repository",
  });
  await h.user.type(
    within(form).getByRole("textbox", { name: "Repository address" }),
    "https://github.com/acme/handbook",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Branch/ }),
    "main",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Include paths/ }),
    "docs/**{Enter}*.md",
  );
  await h.user.type(
    within(form).getByRole("textbox", { name: /Exclude paths/ }),
    "docs/drafts/**",
  );
  await h.user.click(within(form).getByRole("button", { name: "Add" }));
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
  expect(calls(h, "knowledge/sources/add").at(-1)?.body).toEqual({
    org_id: expect.any(String),
    knowledge_id: BASE,
    kind: "git",
    repository: "https://github.com/acme/handbook",
    branch: "main",
    include: ["docs/**", "*.md"],
    exclude: ["docs/drafts/**"],
    schedule: "daily",
  });
  expect(
    await screen.findByText("https://github.com/acme/handbook@main"),
  ).toBeVisible();
});

it("says that a base is full of sources", async () => {
  const h = mount({ knowledge: [OWN] });
  h.fake.state.ownLimits.sources = 1;
  await openBase(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Add a Git repository" }),
  );
  const form = await screen.findByRole("dialog", {
    name: "Add a Git repository",
  });
  await h.user.type(
    within(form).getByRole("textbox", { name: "Repository address" }),
    "https://github.com/acme/handbook",
  );
  await h.user.click(within(form).getByRole("button", { name: "Add" }));
  expect(await within(form).findByRole("alert")).toHaveTextContent(
    /reached its limit of sources/,
  );
});

it("lists each source with its last run and why it failed, and its next sync", async () => {
  const h = mount({
    knowledge: [OWN],
    sources: [
      { knowledge_id: BASE },
      {
        knowledge_id: BASE,
        kind: "git",
        schedule: "manual",
        config: {
          repository: "https://github.com/acme/private",
          branch: null,
          include: [],
          exclude: [],
        },
        next_sync_at: null,
        last_run: wireKnowledgeRun({
          state: "failed",
          reason: "repository_not_found",
        }),
      },
      {
        knowledge_id: BASE,
        config: { seeds: ["https://intranet.acme.example/"] },
        last_run: wireKnowledgeRun({
          state: "failed",
          reason: "address_not_public",
        }),
      },
    ],
  });
  await openBase(h);
  const web = (await screen.findByText("https://docs.acme.example/")).closest(
    "li",
  );
  if (!web) throw new Error("no row");
  expect(
    within(web).getByText(/Succeeded: 12 pages read, 3 changed, 0 removed/),
  ).toBeVisible();
  expect(within(web).getByText(/Sync: Weekly/)).toBeVisible();
  expect(within(web).getByText(/Next sync:/)).toBeVisible();
  const git = screen.getByText("https://github.com/acme/private").closest("li");
  if (!git) throw new Error("no row");
  expect(
    within(git).getByText(
      /Failed: the repository doesn’t exist or isn’t public/,
    ),
  ).toBeVisible();
  expect(within(git).queryByText(/Next sync:/)).not.toBeInTheDocument();
  // A name that resolves to a private address fails at fetch time, and says so.
  const intranet = screen
    .getByText("https://intranet.acme.example/")
    .closest("li");
  if (!intranet) throw new Error("no row");
  expect(
    within(intranet).getByText(
      /the address isn’t public, so nothing was fetched/,
    ),
  ).toBeVisible();
});

it("syncs a source now, and counts down when a manual sync came too soon", {
  timeout: 15000,
}, async () => {
  const h = mount({
    knowledge: [OWN],
    sources: [{ knowledge_id: BASE }],
  });
  h.fake.state.syncCooldown = 1;
  await openBase(h);
  const sync = await screen.findByRole("button", {
    name: "Sync https://docs.acme.example/ now",
  });
  await h.user.click(sync);
  expect(
    await screen.findByText("A sync of https://docs.acme.example/ is queued."),
  ).toBeVisible();
  expect(await screen.findByText(/Queued/)).toBeVisible();
  await h.user.click(
    screen.getByRole("button", { name: "Sync https://docs.acme.example/ now" }),
  );
  const waiting = await screen.findByRole("button", {
    name: /Sync https:\/\/docs\.acme\.example\/ again in 0:0\d/,
  });
  expect(waiting).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /synced by hand a few minutes ago/,
  );
  // The countdown ends and the button is available again.
  expect(
    await screen.findByRole(
      "button",
      { name: "Sync https://docs.acme.example/ now" },
      { timeout: 4000 },
    ),
  ).toBeEnabled();
});

it("removes a source and the files it brought", async () => {
  const h = mount({
    knowledge: [OWN],
    sources: [{ knowledge_id: BASE }],
    files: [
      {
        knowledge_id: BASE,
        source_id: "01930000-0000-7000-8000-0000000000a1",
        path: "/guide.html",
        source: "https://docs.acme.example/guide",
      },
    ],
  });
  await openBase(h);
  expect(await screen.findByText("/guide.html")).toBeVisible();
  expect(
    screen.getByText("From https://docs.acme.example/guide"),
  ).toBeVisible();
  await h.user.click(
    screen.getByRole("button", { name: "Remove https://docs.acme.example/" }),
  );
  await h.user.click(
    await screen.findByRole("button", { name: "Remove source" }),
  );
  await waitFor(() =>
    expect(screen.queryByText("/guide.html")).not.toBeInTheDocument(),
  );
  expect(
    screen.queryByText("https://docs.acme.example/"),
  ).not.toBeInTheDocument();
  expect(h.fake.state.files[0]?.state).toBe("deleted");
});

it("shows what each own base spent, in its detail and in Usage", async () => {
  const h = mount({
    knowledge: [OWN],
    spend: {
      knowledge: [
        {
          knowledge_id: BASE,
          community_id: COMMUNITY_GENERAL,
          name: "handbook",
          deleted: false,
          spend_usd: 0.12,
          input_tokens: 52000,
          output_tokens: 0,
        },
      ],
    },
  });
  await openBase(h);
  expect(
    await screen.findByText(
      /Spent this month on indexing and searching: \$0\.12/,
    ),
  ).toBeVisible();
  await h.user.click(
    screen.getByRole("button", { name: "Back to knowledge bases" }),
  );
  await h.user.click(await screen.findByRole("tab", { name: "Usage" }));
  const table = await screen.findByRole("table", {
    name: "Spend by knowledge base",
  });
  expect(within(table).getByText("handbook")).toBeVisible();
  expect(within(table).getByText("$0.12")).toBeVisible();
});

it("removes an own base and says its files go with it", async () => {
  const h = mount({ knowledge: [OWN] });
  await openKnowledge(h);
  await h.user.click(
    await screen.findByRole("button", { name: "Remove handbook" }),
  );
  expect(
    await screen.findByText(/files and indexed passages are deleted/),
  ).toBeVisible();
  await h.user.click(screen.getByRole("button", { name: "Remove base" }));
  await waitFor(() =>
    expect(screen.queryByText("handbook")).not.toBeInTheDocument(),
  );
  expect(h.fake.state.knowledge[0]?.deleted_at).toBeTruthy();
});

async function openEdit(h: H) {
  await openBase(h);
  await h.user.click(screen.getByRole("button", { name: "Edit details" }));
  return screen.findByRole("dialog", { name: "Edit handbook" });
}

it("edits only what changed, with the listed revision and no community", async () => {
  const h = mount({ knowledge: [OWN] });
  const form = await openEdit(h);
  const description = within(form).getByRole("textbox", {
    name: "Description",
  });
  await h.user.clear(description);
  await h.user.type(description, "  The updated handbook  ");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  expect(await screen.findByText("The updated handbook")).toBeVisible();
  expect(calls(h, "knowledge/update")[0]?.body).toEqual({
    org_id: expect.any(String),
    knowledge_id: BASE,
    expected_revision: 1,
    description: "The updated handbook",
  });
});

it("a community administrator edits a base of their community without naming a community", async () => {
  const h = mount({ knowledge: [OWN], communityAdmin: [COMMUNITY_GENERAL] });
  const form = await openEdit(h);
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.clear(name);
  await h.user.type(name, "people-handbook");
  await h.user.click(
    within(form).getByRole("button", { name: "Save changes" }),
  );
  expect(
    await screen.findByRole("heading", { name: "people-handbook" }),
  ).toBeVisible();
  const body = calls(h, "knowledge/update")[0]?.body ?? {};
  expect(body.name).toBe("people-handbook");
  expect(body).not.toHaveProperty("community_id");
});

it("refuses a name that is reserved or malformed before asking", async () => {
  const h = mount({ knowledge: [OWN] });
  const form = await openEdit(h);
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.clear(name);
  await h.user.type(name, "channel");
  expect(
    within(form).getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();
  await h.user.clear(name);
  await h.user.type(name, "Not Valid");
  expect(
    within(form).getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();
  expect(calls(h, "knowledge/update")).toHaveLength(0);
});

it("says what each refusal of an edit means, and reloads after a conflict", async () => {
  const h = mount({ knowledge: [OWN] });
  const form = await openEdit(h);
  const name = within(form).getByRole("textbox", { name: "Name" });
  await h.user.clear(name);
  await h.user.type(name, "people-handbook");
  const save = () =>
    h.user.click(within(form).getByRole("button", { name: "Save changes" }));
  h.fake.state.failures.set("knowledge/update", apiError(409, "name_taken"));
  await save();
  expect(await within(form).findByText(/already uses that name/)).toBeVisible();
  h.fake.state.failures.set(
    "knowledge/update",
    apiError(403, "authorization_denied", {}, "forbidden_field"),
  );
  await save();
  expect(
    await within(form).findByText(/role can’t change that detail/),
  ).toBeVisible();
  h.fake.state.failures.set(
    "knowledge/update",
    apiError(409, "revision_conflict"),
  );
  await save();
  expect(
    await within(form).findByText(/Someone else changed this base/),
  ).toBeVisible();
  await h.user.click(
    within(form).getByRole("button", { name: "Load the latest changes" }),
  );
  // The latest version replaces the one edited; saving again carries its revision.
  await waitFor(() =>
    expect(
      within(form).queryByText(/Someone else changed this base/),
    ).not.toBeInTheDocument(),
  );
  await save();
  expect(
    await screen.findByRole("heading", { name: "people-handbook" }),
  ).toBeVisible();
});
