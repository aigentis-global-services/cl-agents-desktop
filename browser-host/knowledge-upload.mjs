// Web half of own-knowledge file upload; `src-tauri/src/knowledge_upload.rs`
// is the desktop half and applies the same rule. The admin panel's calls reach
// only the Builderlab API, and the bucket has no CORS rule, so the page hands
// the presigned `PUT` that `knowledge/files/upload-url` returned, with the
// bytes, to this broker, which sends it. The URL authenticates itself, so no
// sign-in is involved; instead the request is held to exactly what the
// presigner makes: method PUT, https, no credentials or port, and the host of
// a knowledge bucket (`<env>-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com`).
// Headers are sent as given, redirects are never followed, and a body is at
// most 50 MiB.
export const KNOWLEDGE_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;
const MAX_HEADERS = 32;
const TIMEOUT_MS = 10 * 60 * 1000;
const HOST =
  /^(?:dev|qas|sbx|prd)-s3-colmenis-knowledge\.s3\.us-east-2\.amazonaws\.com$/;
const TOKEN = /^[!#$%&'*+.^_`|~0-9a-zA-Z-]+$/;
// The transport sets these; a presigned request carries its authority in the URL.
const SET_BY_TRANSPORT = new Set(["host", "content-length"]);
const REFUSED = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "transfer-encoding",
]);

export class KnowledgeUploadError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** The URL and headers to send, or a `KnowledgeUploadError`. */
export function validateKnowledgeUpload(meta, length) {
  const bad = (message) => new KnowledgeUploadError(message);
  if (!meta || typeof meta !== "object") throw bad("Invalid upload request");
  if (meta.method !== "PUT") throw bad("Only PUT is allowed");
  if (!Number.isInteger(length) || length <= 0) throw bad("The file is empty");
  if (length > KNOWLEDGE_UPLOAD_MAX_BYTES)
    throw new KnowledgeUploadError("The file is larger than 50 MiB", 413);
  let url;
  try {
    url = new URL(meta.url);
  } catch {
    throw bad("Invalid upload URL");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash ||
    !HOST.test(url.hostname)
  )
    throw bad("The upload target is not a knowledge bucket");
  const entries = Object.entries(meta.headers ?? {});
  if (entries.length > MAX_HEADERS) throw bad("Too many upload headers");
  const headers = {};
  for (const [name, value] of entries) {
    const lower = name.toLowerCase();
    if (
      !TOKEN.test(name) ||
      typeof value !== "string" ||
      /[\r\n\0]/.test(value)
    )
      throw bad("Invalid upload header");
    if (REFUSED.has(lower)) throw bad("An upload header is not allowed");
    if (lower === "content-length" && value.trim() !== String(length))
      throw bad("The upload length does not match the signed length");
    if (SET_BY_TRANSPORT.has(lower)) continue;
    headers[lower] = value;
  }
  return { url: url.href, headers };
}

/**
 * Reads the request's raw body (at most 50 MiB), sends it to the presigned
 * request in the `x-colmenis-knowledge-upload` header, and returns
 * `{ status, etag }`.
 */
export async function uploadKnowledgeObject(req, signal, fetchImpl = fetch) {
  let meta;
  try {
    meta = JSON.parse(String(req.headers["x-colmenis-knowledge-upload"] ?? ""));
  } catch {
    throw new KnowledgeUploadError("Invalid upload request");
  }
  if (Number(req.headers["content-length"]) > KNOWLEDGE_UPLOAD_MAX_BYTES)
    throw new KnowledgeUploadError("The file is larger than 50 MiB", 413);
  const chunks = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > KNOWLEDGE_UPLOAD_MAX_BYTES)
      throw new KnowledgeUploadError("The file is larger than 50 MiB", 413);
    chunks.push(chunk);
  }
  const { url, headers } = validateKnowledgeUpload(meta, length);
  let response;
  try {
    response = await fetchImpl(url, {
      method: "PUT",
      headers,
      body: Buffer.concat(chunks),
      redirect: "manual",
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
  } catch {
    throw new KnowledgeUploadError("The upload could not be sent", 502);
  }
  return { status: response.status, etag: response.headers.get("etag") };
}
