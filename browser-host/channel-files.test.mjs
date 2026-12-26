import { expect, test } from "vitest";
import { getPublicKey, verifyEvent } from "nostr-tools";
import { channelFilesCall, channelFilesRequest } from "./channel-files.mjs";

const channel = "7d0c1d1e-0000-4000-8000-000000000001";
const key = new Uint8Array(32).fill(7);
const relay = "https://relay.example";
const signal = () => new AbortController().signal;

test("only the channel file API is callable", () => {
  const call = (method, path, body) => channelFilesCall({ method, path, body });
  const base = `/api/channels/${channel}`;
  for (const [method, path, body] of [
    ["GET", `${base}/files?prefix=%2F&limit=500`],
    ["GET", `${base}/files/download?path=%2Fa%20b.pdf`],
    ["GET", `${base}/file-settings`],
    ["PUT", `${base}/files`, { path: "/a" }],
    ["POST", `${base}/folders`, { path: "/a" }],
    ["POST", `${base}/files/move`, { from: "/a", to: "/b" }],
    ["PATCH", `${base}/file-settings`, { knowledge: true }],
    ["DELETE", `${base}/files?path=%2Fa`],
  ])
    expect(call(method, path, body), `${method} ${path}`).toBeTruthy();
  for (const [method, path, body] of [
    ["GET", `${base}/files/move`],
    ["DELETE", `${base}/folders?path=%2Fa`],
    ["GET", `${base}/members`],
    ["GET", `${base}/files/../x`],
    ["GET", `${base}/files?path=/a`],
    ["PUT", `${base}/files`],
    ["GET", `${base}/files`, { path: "/a" }],
    ["TRACE", `${base}/files`],
  ])
    expect(call(method, path, body), `${method} ${path}`).toBeUndefined();
});

test("a call is signed as the viewer over its exact URL, method and body", async () => {
  let seen;
  const result = await channelFilesRequest(
    channelFilesCall({
      method: "PUT",
      path: `/api/channels/${channel}/files`,
      body: { path: "/a.pdf", sha256: "0".repeat(64) },
    }),
    relay,
    key,
    async (url, init) => {
      seen = { url, init };
      return new Response('{"files":[]}', { status: 200 });
    },
    signal(),
  );
  expect(result).toEqual({ status: 200, text: '{"files":[]}' });
  expect(seen.url).toBe(`${relay}/api/channels/${channel}/files`);
  expect(seen.init.method).toBe("PUT");
  expect(seen.init.redirect).toBe("manual");
  const event = JSON.parse(
    Buffer.from(seen.init.headers.Authorization.slice(6), "base64").toString(),
  );
  expect(verifyEvent(event)).toBe(true);
  expect(event.pubkey).toBe(getPublicKey(key));
  expect(event.kind).toBe(27235);
  expect(event.tags).toContainEqual(["u", seen.url]);
  expect(event.tags).toContainEqual(["method", "PUT"]);
  expect(event.tags.some((tag) => tag[0] === "payload")).toBe(true);
});

test("a download redirect comes back as its media location, only on the relay's origin", async () => {
  const call = channelFilesCall({
    method: "GET",
    path: `/api/channels/${channel}/files/download?path=%2Fa.pdf`,
  });
  const redirect = (location) => async () =>
    new Response(null, { status: 302, headers: { location } });
  const media = `${relay}/media/${"a".repeat(64)}.pdf`;
  const found = await channelFilesRequest(
    call,
    relay,
    key,
    redirect(media),
    signal(),
  );
  expect(found.status).toBe(200);
  expect(JSON.parse(found.text)).toEqual({ location: media });
  const away = await channelFilesRequest(
    call,
    relay,
    key,
    redirect("https://evil.example/x"),
    signal(),
  );
  expect(away.status).toBe(502);
});
