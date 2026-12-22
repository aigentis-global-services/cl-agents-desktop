import { createHash, randomBytes } from "node:crypto";
import { finalizeEvent } from "nostr-tools";

/** The channel file API's routes by method (relay contract "channel files").
 * The browser may ask for these and nothing else under the viewer's key. */
const ROUTES = {
  GET: ["files", "files/download", "file-settings"],
  PUT: ["files"],
  POST: ["folders", "files/move"],
  PATCH: ["file-settings"],
  DELETE: ["files"],
};
const PATH =
  /^\/api\/channels\/[a-zA-Z0-9_-]{1,128}\/(files\/download|files\/move|files|folders|file-settings)(\?[A-Za-z0-9%._~=&+-]{0,2048})?$/;
export const CHANNEL_FILES_BODY_BYTES = 16 * 1024;
export const CHANNEL_FILES_RESPONSE_BYTES = 4 * 1024 * 1024;

/** The call a browser asked for, or undefined when it is not a file API call. */
export function channelFilesCall(value) {
  if (!value || typeof value !== "object") return undefined;
  const { method, path, body } = value;
  const match = typeof path === "string" ? PATH.exec(path) : null;
  if (
    typeof method !== "string" ||
    !Object.hasOwn(ROUTES, method) ||
    !match ||
    !ROUTES[method].includes(match[1])
  )
    return undefined;
  const writes = method === "PUT" || method === "POST" || method === "PATCH";
  if (writes !== (body !== undefined)) return undefined;
  if (
    body !== undefined &&
    (typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      Buffer.byteLength(JSON.stringify(body)) > CHANNEL_FILES_BODY_BYTES)
  )
    return undefined;
  return { method, path, body };
}

async function boundedText(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const parts = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > CHANNEL_FILES_RESPONSE_BYTES)
        throw new Error("Channel files response is too large");
      parts.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(parts).toString("utf8");
}

/** Signs one validated call as the viewer (NIP-98) and sends it to the
 * community relay. A redirect is not followed: its media URL is returned as
 * `{ location }` with status 200, because a browser cannot read a redirect. */
export async function channelFilesRequest(
  call,
  relay,
  key,
  fetchUpstream,
  signal,
) {
  const url = `${relay}${call.path}`;
  const body = call.body === undefined ? undefined : JSON.stringify(call.body);
  const auth = finalizeEvent(
    {
      kind: 27235,
      created_at: Math.floor(Date.now() / 1000),
      content: "",
      tags: [
        ["u", url],
        ["method", call.method],
        ...(body === undefined
          ? []
          : [["payload", createHash("sha256").update(body).digest("hex")]]),
        ["nonce", randomBytes(16).toString("hex")],
      ],
    },
    key,
  );
  const response = await fetchUpstream(url, {
    method: call.method,
    redirect: "manual",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Nostr ${Buffer.from(JSON.stringify(auth)).toString("base64")}`,
    },
    body,
  });
  const location = response.headers.get("location");
  if (response.status >= 300 && response.status < 400 && location) {
    await response.body?.cancel().catch(() => {});
    let target;
    try {
      target = new URL(location, relay);
    } catch {
      return { status: 502, text: '{"error":"invalid_redirect"}' };
    }
    if (target.origin !== new URL(relay).origin)
      return { status: 502, text: '{"error":"invalid_redirect"}' };
    return { status: 200, text: JSON.stringify({ location: target.href }) };
  }
  return { status: response.status, text: await boundedText(response) };
}
