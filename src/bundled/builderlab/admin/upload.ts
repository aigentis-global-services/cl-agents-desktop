import { invoke, isTauri } from "@tauri-apps/api/core";
import { AdminApiError } from "./client";

/** Sends the bytes of one file to the presigned request `upload-url` returned. */
export type ObjectUploader = (
  upload: Readonly<{ url: string; headers: Readonly<Record<string, string>> }>,
  bytes: ArrayBuffer,
  signal: AbortSignal,
) => Promise<void>;

/** The SHA-256 of a file's bytes as 64 lowercase hex characters. */
export async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

type Presigned = Parameters<ObjectUploader>[0];
type Stored = Readonly<{ status: number; etag?: string | null }>;

const finish = (stored: Stored) => {
  if (stored.status < 200 || stored.status >= 300)
    throw new AdminApiError("upload_failed", stored.status);
};

/** The request a host's broker sends: always a `PUT`; the host refuses any
 * target but a knowledge bucket (`src-tauri/src/knowledge_upload.rs`,
 * `browser-host/knowledge-upload.mjs`). */
const brokered = (upload: Presigned) =>
  JSON.stringify({ url: upload.url, method: "PUT", headers: upload.headers });
const METADATA_HEADER = "x-colmenis-knowledge-upload";

/**
 * The upload in the desktop app: the native command sends the bytes. The page
 * itself cannot, since its `connect-src` names no bucket origin and the
 * Builderlab forwarder reaches only the Builderlab API.
 */
export const nativeUpload: ObjectUploader = async (upload, bytes, signal) => {
  signal.throwIfAborted();
  let stored: Stored;
  try {
    stored = await invoke<Stored>("knowledge_upload", new Uint8Array(bytes), {
      headers: { [METADATA_HEADER]: brokered(upload) },
    });
  } catch {
    throw new AdminApiError("upload_failed");
  }
  signal.throwIfAborted();
  finish(stored);
};

/**
 * The upload on the web: the page's own broker sends the bytes, since the
 * bucket has no CORS rule.
 */
export const brokerUpload: ObjectUploader = async (upload, bytes, signal) => {
  let response: Response;
  try {
    response = await fetch("/api/builderlab/knowledge-upload", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        [METADATA_HEADER]: brokered(upload),
      },
      body: bytes,
      signal,
    });
  } catch {
    if (signal.aborted) throw signal.reason;
    throw new AdminApiError("upload_failed");
  }
  if (!response.ok) throw new AdminApiError("upload_failed", response.status);
  finish((await response.json()) as Stored);
};

/** The uploader of this host: native in the desktop app, the broker on the web. */
export const hostUploader = (): ObjectUploader =>
  isTauri() ? nativeUpload : brokerUpload;

/** Headers a browser sets itself from the body; naming them is refused or
 * ignored, and the signed value is the body's own length. */
const SET_BY_THE_BROWSER = new Set(["content-length", "host"]);

/**
 * The upload from this page: a `PUT` to the presigned URL with exactly the
 * returned headers. Bytes go to the object store directly, never through the
 * runtime. This is a cross-origin request, so the bucket must allow it
 * (CORS) and, in the desktop app, the page's `connect-src` must name the
 * bucket's origin; a refusal of either reads as a failed request. A host that
 * cannot satisfy that provides its own uploader instead: the desktop app and
 * the web host do (`hostUploader`).
 */
export const putObject: ObjectUploader = async (upload, bytes, signal) => {
  const headers = Object.fromEntries(
    Object.entries(upload.headers).filter(
      ([name]) => !SET_BY_THE_BROWSER.has(name.toLowerCase()),
    ),
  );
  let response: Response;
  try {
    response = await fetch(upload.url, {
      method: "PUT",
      headers,
      body: bytes,
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new AdminApiError("upload_failed");
  }
  if (!response.ok) throw new AdminApiError("upload_failed", response.status);
};
