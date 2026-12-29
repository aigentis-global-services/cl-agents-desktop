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

/** Headers a browser sets itself from the body; naming them is refused or
 * ignored, and the signed value is the body's own length. */
const SET_BY_THE_BROWSER = new Set(["content-length", "host"]);

/**
 * The upload from this page: a `PUT` to the presigned URL with exactly the
 * returned headers. Bytes go to the object store directly, never through the
 * runtime. This is a cross-origin request, so the bucket must allow it
 * (CORS) and, in the desktop app, the page's `connect-src` must name the
 * bucket's origin; a refusal of either reads as a failed request. A host that
 * cannot satisfy that provides its own uploader instead.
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
