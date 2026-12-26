// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { RelaySession } from "../relay/session";
import { ToastProvider } from "../../shared/design-system/ui/Toast";
import { FilesView } from "./FilesView";
import { saveSource } from "./save";
import { CHANNEL, ME, RELAY, fakeFiles, refusal, wireEntry } from "./testing";

vi.mock("./save", () => ({ saveSource: vi.fn(async () => {}) }));
afterEach(cleanup);

function mount({
  role,
  archived,
  ...options
}: {
  role: "owner" | "admin" | "member" | "guest";
  archived?: true;
} & Parameters<typeof fakeFiles>[0]) {
  const fake = fakeFiles(options);
  const channel = { id: CHANNEL, viewerRole: role, archived };
  const session = {
    viewer: ME,
    relayAuthor: RELAY,
    channels: {
      list: () => ({ channels: [channel] }),
      subscribeList: () => () => {},
    },
    channelFiles: fake.files,
    subscribeLive: () => () => {},
    live: {
      snapshot: () => ({ status: "connected" }),
      subscribe: () => () => {},
    },
  } as unknown as RelaySession;
  render(
    <ToastProvider>
      <FilesView session={session} channelId={CHANNEL} />
    </ToastProvider>,
  );
  return fake;
}
const ready = () => screen.findByRole("list", { name: "Files" });

it("shows each file's knowledge state, with the reason when indexing failed", async () => {
  mount({
    role: "member",
    entries: [
      wireEntry("/a.pdf", { index_state: "indexed" }),
      wireEntry("/b.pdf", {
        index_state: "failed",
        index_reason: "Password protected",
      }),
      wireEntry("/c.zip", { index_state: "unsupported" }),
      wireEntry("/d.pdf", { index_state: "too_large" }),
      wireEntry("/e.pdf", { index_state: "indexing" }),
      wireEntry("/f.pdf", { index_state: "pending" }),
    ],
    settings: { files_write: "members", knowledge: true },
  });
  const list = await ready();
  for (const text of [
    "Indexed",
    "Index failed",
    "Password protected",
    "Not searchable",
    "Too large to index",
    "Indexing",
    "Waiting to index",
  ])
    expect(within(list).getByText(text)).toBeVisible();
  expect(screen.getByText("Knowledge active")).toBeVisible();
});

it("lets a member upload a file into the open folder", async () => {
  const { state, calls } = mount({
    role: "member",
    entries: [wireEntry("/docs/a.pdf")],
  });
  await ready();
  fireEvent.click(screen.getByRole("button", { name: "docs" }));
  const input = await screen.findByLabelText("Choose files to upload");
  fireEvent.change(input, {
    target: {
      files: [new File(["x"], "b.pdf", { type: "application/pdf" })],
    },
  });
  await waitFor(() =>
    expect(state.entries.map((entry) => entry.path)).toContain("/docs/b.pdf"),
  );
  expect(calls.some((call) => call.method === "PUT")).toBe(true);
  expect(await screen.findByText("b.pdf")).toBeVisible();
});

it("gives a guest a read-only view that can still download", async () => {
  mount({ role: "guest", entries: [wireEntry("/a.pdf")] });
  await ready();
  expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
  expect(screen.queryByRole("button", { name: "New folder" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Rename/ })).toBeNull();
  expect(screen.queryByLabelText("Choose files to upload")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Download a.pdf" }));
  await waitFor(() =>
    expect(saveSource).toHaveBeenCalledWith(
      `blob-proxy:https://relay.test/media/${"1".repeat(64)}.pdf`,
      "a.pdf",
    ),
  );
});

it("offers the write and knowledge settings only to channel admins", async () => {
  const member = mount({ role: "member" });
  await screen.findByText("No files yet");
  expect(screen.queryByRole("switch", { name: "Knowledge" })).toBeNull();
  expect(member.calls.some((call) => call.method === "PATCH")).toBe(false);
  cleanup();

  const admin = mount({ role: "admin", entries: [wireEntry("/a.pdf")] });
  const toggle = await screen.findByRole("switch", { name: "Knowledge" });
  fireEvent.click(toggle);
  await waitFor(() => expect(admin.state.settings.knowledge).toBe(true));
  expect(await screen.findByText("Knowledge active")).toBeVisible();
});

it("deletes only after a confirmation", async () => {
  const { state } = mount({
    role: "admin",
    entries: [wireEntry("/a.pdf"), wireEntry("/b.pdf")],
  });
  await ready();
  fireEvent.click(screen.getByRole("button", { name: "Delete a.pdf" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(state.entries).toHaveLength(2);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    expect(state.entries.map((entry) => entry.path)).toEqual(["/b.pdf"]),
  );
  await waitFor(() => expect(screen.queryByText("a.pdf")).toBeNull());
});

it("explains a refusal from the relay", async () => {
  const { refusals } = mount({ role: "admin" });
  refusals.set("POST /folders", refusal(409, "path_exists"));
  await screen.findByText("No files yet");
  fireEvent.click(screen.getByRole("button", { name: "New folder" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Folder name"), {
    target: { value: "reports" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent(
    "already exists",
  );
});

it("keeps an archived channel's files read-only", async () => {
  mount({ role: "admin", archived: true, entries: [wireEntry("/a.pdf")] });
  await ready();
  expect(screen.queryByRole("button", { name: "Upload" })).toBeNull();
  expect(screen.getByText(/archived/)).toBeVisible();
});
