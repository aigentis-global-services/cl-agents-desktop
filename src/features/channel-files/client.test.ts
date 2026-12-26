import { expect, it } from "vitest";
import { ChannelFilesError } from "./client";
import { CHANNEL, fakeFiles, refusal, wireEntry } from "./testing";

const signal = () => new AbortController().signal;

it("lists every page of the channel's tree", async () => {
  const entries = Array.from({ length: 5 }, (_, i) => wireEntry(`/f${i}.pdf`));
  const { files, calls } = fakeFiles({ entries, pageSize: 2 });
  const listed = await files.list(CHANNEL, signal());
  expect(listed.map((entry) => entry.path)).toEqual(
    entries.map((entry) => entry.path),
  );
  expect(calls).toHaveLength(3);
});

it("uploads the blob, then records it at the folder path", async () => {
  const { files, state, calls } = fakeFiles();
  const file = new File(["hello"], "plan.pdf", { type: "application/pdf" });
  const entry = await files.upload(CHANNEL, file, "/contracts", signal());
  expect(entry.path).toBe("/contracts/plan.pdf");
  expect(calls.at(-1)).toMatchObject({
    method: "PUT",
    body: {
      path: "/contracts/plan.pdf",
      sha256: "c".repeat(64),
      size: 5,
      mime: "application/pdf",
      name: "plan.pdf",
    },
  });
  expect(state.entries).toHaveLength(1);
});

it("refuses an empty file or a path the relay would refuse before any request", async () => {
  const { files, calls } = fakeFiles();
  await expect(
    files.upload(CHANNEL, new File([], "a.txt"), "/", signal()),
  ).rejects.toMatchObject({ kind: "empty" });
  await expect(files.createFolder(CHANNEL, "/a//b")).rejects.toMatchObject({
    kind: "invalid_path",
  });
  expect(calls).toEqual([]);
});

it.each([
  [403, "forbidden", /permission/],
  [404, "not_found", /no longer exists/],
  [409, "path_exists", /already exists/],
  [413, "too_large", /larger than/],
  [422, "invalid_path", /isn’t allowed/],
  [422, "invalid_blob", /could not be attached/],
  [422, "size_mismatch", /changed while/],
  [422, "too_many_entries", /10,000/],
  [507, "quota_exceeded", /storage/],
])("explains a %i answer", async (status, kind, message) => {
  const { files, refusals } = fakeFiles();
  refusals.set("POST /folders", refusal(status, kind));
  const error = await files.createFolder(CHANNEL, "/a").catch((e) => e);
  expect(error).toBeInstanceOf(ChannelFilesError);
  expect(error).toMatchObject({ kind, status });
  expect(error.message).toMatch(message);
});

it("reads RFC 3339 timestamps", async () => {
  const { files } = fakeFiles({ entries: [wireEntry("/a.pdf")] });
  const [entry] = await files.list(CHANNEL);
  expect(entry?.createdAt).toBe(Date.parse("2026-12-01T10:00:00Z"));
});

it("percent-encodes every reserved character of a path query", async () => {
  const { files, calls } = fakeFiles({
    entries: [wireEntry("/report (1)!.pdf")],
  });
  await files.remove(CHANNEL, "/report (1)!.pdf");
  expect(calls.at(-1)?.path).toBe(
    `/api/channels/${CHANNEL}/files?path=%2Freport%20%281%29%21.pdf`,
  );
});

it("does not call a 404 with no error envelope a missing file", async () => {
  const { files, refusals } = fakeFiles();
  refusals.set("GET /files", new Response("<html>", { status: 404 }));
  await expect(files.list(CHANNEL)).rejects.toMatchObject({
    kind: "unavailable",
  });
});

it("moves, deletes and changes settings with the contract's shapes", async () => {
  const { files, calls, state } = fakeFiles({
    entries: [wireEntry("/a/x.pdf"), wireEntry("/a/y.pdf")],
  });
  await files.move(CHANNEL, "/a", "/b");
  expect(state.entries.map((e) => e.path)).toEqual(["/b/x.pdf", "/b/y.pdf"]);
  await files.remove(CHANNEL, "/b/x.pdf");
  expect(calls.at(-1)?.path).toBe(
    `/api/channels/${CHANNEL}/files?path=${encodeURIComponent("/b/x.pdf")}`,
  );
  expect(
    await files.updateSettings(CHANNEL, {
      knowledge: true,
      filesWrite: "admins",
    }),
  ).toEqual({ filesWrite: "admins", knowledge: true });
  expect(calls.at(-1)?.body).toEqual({
    knowledge: true,
    files_write: "admins",
  });
});

it("takes a download only from the relay's own media path", async () => {
  const { files, host, state } = fakeFiles({
    entries: [wireEntry("/a.pdf", { sha256: "d".repeat(64) })],
  });
  expect(await files.source(CHANNEL, "/a.pdf")).toBe(
    `blob-proxy:https://relay.test/media/${"d".repeat(64)}.pdf`,
  );
  state.entries = [wireEntry("/a.pdf", { sha256: "../x" })];
  await expect(files.source(CHANNEL, "/a.pdf")).rejects.toMatchObject({
    kind: "invalid",
  });
  expect(host.origin).toBe("https://relay.test");
});
