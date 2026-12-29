import { afterEach, expect, it, vi } from "vitest";
import { AdminApiError } from "./client";
import { brokerUpload, nativeUpload } from "./upload";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@tauri-apps/api/core", () => ({
  invoke,
  isTauri: () => false,
}));

const upload = {
  url: "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k?X-Amz-Signature=a",
  headers: { "content-type": "text/plain", "content-length": "3" },
};
const bytes = new TextEncoder().encode("abc").buffer;

afterEach(() => {
  invoke.mockReset();
  vi.unstubAllGlobals();
});

it("the desktop app sends the bytes and the presigned PUT through the native command", async () => {
  invoke.mockResolvedValue({ status: 200, etag: '"e"' });
  await nativeUpload(upload, bytes, new AbortController().signal);
  const [command, body, options] = invoke.mock.calls[0] ?? [];
  expect(command).toBe("knowledge_upload");
  expect(new TextDecoder().decode(body as Uint8Array)).toBe("abc");
  expect(
    JSON.parse(
      (options as { headers: Record<string, string> }).headers[
        "x-colmenis-knowledge-upload"
      ] ?? "",
    ),
  ).toEqual({ url: upload.url, method: "PUT", headers: upload.headers });
});

it("a refusal or a storage error in the desktop app reads as a failed upload", async () => {
  invoke.mockRejectedValueOnce("The upload target is not a knowledge bucket");
  await expect(
    nativeUpload(upload, bytes, new AbortController().signal),
  ).rejects.toMatchObject({ code: "upload_failed" });
  invoke.mockResolvedValueOnce({ status: 403, etag: null });
  await expect(
    nativeUpload(upload, bytes, new AbortController().signal),
  ).rejects.toBeInstanceOf(AdminApiError);
});

it("the web page sends the bytes and the presigned PUT to its broker", async () => {
  const fetchMock = vi.fn(async () =>
    Response.json({ status: 200, etag: '"e"' }),
  );
  vi.stubGlobal("fetch", fetchMock);
  await brokerUpload(upload, bytes, new AbortController().signal);
  const [url, init] = fetchMock.mock.calls[0] as unknown as [
    string,
    RequestInit,
  ];
  expect(url).toBe("/api/builderlab/knowledge-upload");
  expect(init.method).toBe("POST");
  expect(init.body).toBe(bytes);
  expect(
    JSON.parse(
      (init.headers as Record<string, string>)["x-colmenis-knowledge-upload"] ??
        "",
    ),
  ).toEqual({ url: upload.url, method: "PUT", headers: upload.headers });
});

it("a broker refusal or a storage status on the web reads as a failed upload", async () => {
  vi.stubGlobal("fetch", async () => new Response("{}", { status: 400 }));
  await expect(
    brokerUpload(upload, bytes, new AbortController().signal),
  ).rejects.toMatchObject({ code: "upload_failed" });
  vi.stubGlobal("fetch", async () => Response.json({ status: 403 }));
  await expect(
    brokerUpload(upload, bytes, new AbortController().signal),
  ).rejects.toMatchObject({ code: "upload_failed", status: 403 });
});
