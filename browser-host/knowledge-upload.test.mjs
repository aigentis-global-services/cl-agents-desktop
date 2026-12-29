import { Readable } from "node:stream";
import { expect, test } from "vitest";
import {
  KNOWLEDGE_UPLOAD_MAX_BYTES,
  uploadKnowledgeObject,
  validateKnowledgeUpload,
} from "./knowledge-upload.mjs";

const URL_OK =
  "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/o/b/f?X-Amz-Signature=abc";
const meta = (over = {}) => ({
  url: URL_OK,
  method: "PUT",
  headers: { "content-type": "application/pdf", "content-length": "5" },
  ...over,
});
const refused = (m, length = 5) =>
  expect(() => validateKnowledgeUpload(m, length)).toThrow();

test("a presigned PUT to a knowledge bucket keeps its signed headers", () => {
  const sent = validateKnowledgeUpload(
    meta({
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": "5",
        Host: "dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com",
        "x-amz-checksum-sha256": "abc=",
      },
    }),
    5,
  );
  expect(sent.url).toBe(URL_OK);
  expect(sent.headers).toEqual({
    "content-type": "application/pdf",
    "x-amz-checksum-sha256": "abc=",
  });
});

test("every environment bucket is allowed", () => {
  for (const env of ["dev", "qas", "sbx", "prd"])
    validateKnowledgeUpload(
      meta({
        url: `https://${env}-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k?X=1`,
      }),
      5,
    );
});

test("only PUT is allowed", () => {
  for (const method of ["POST", "GET", "DELETE", "put", undefined])
    refused(meta({ method }));
});

test("only https to a knowledge bucket host is allowed", () => {
  for (const url of [
    "http://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
    "https://dev-s3-colmenis-media.s3.us-east-2.amazonaws.com/k",
    "https://dev-s3-colmenis-knowledge.s3.us-east-1.amazonaws.com/k",
    "https://s3.us-east-2.amazonaws.com/dev-s3-colmenis-knowledge/k",
    "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com.evil.com/k",
    "https://x.dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
    "https://stg-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
    "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com:8443/k",
    "https://user@dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k",
    "https://dev-s3-colmenis-knowledge.s3.us-east-2.amazonaws.com/k#frag",
    "https://127.0.0.1/k",
    "not a url",
  ])
    refused(meta({ url }));
});

test("the size is capped at 50 MiB and never empty", () => {
  refused(meta({ headers: {} }), 0);
  refused(meta({ headers: {} }), KNOWLEDGE_UPLOAD_MAX_BYTES + 1);
  validateKnowledgeUpload(meta({ headers: {} }), KNOWLEDGE_UPLOAD_MAX_BYTES);
});

test("a signed length must match and credentials are refused", () => {
  refused(meta({ headers: { "content-length": "6" } }));
  for (const name of ["Authorization", "Cookie", "bad name"])
    refused(meta({ headers: { [name]: "x" } }));
  refused(meta({ headers: { "x-ok": "a\nb" } }));
});

const request = (body, headers) =>
  Object.assign(Readable.from([body]), { headers });

test("the broker sends the bytes without following redirects and returns status and etag", async () => {
  const seen = [];
  const result = await uploadKnowledgeObject(
    request(Buffer.from("hello"), {
      "x-colmenis-knowledge-upload": JSON.stringify(meta()),
      "content-length": "5",
    }),
    new AbortController().signal,
    async (url, init) => {
      seen.push([url, init]);
      return new Response(null, { status: 200, headers: { etag: '"e1"' } });
    },
  );
  expect(result).toEqual({ status: 200, etag: '"e1"' });
  const [url, init] = seen[0];
  expect(url).toBe(URL_OK);
  expect(init.method).toBe("PUT");
  expect(init.redirect).toBe("manual");
  expect(init.headers).toEqual({ "content-type": "application/pdf" });
  expect(init.body.toString()).toBe("hello");
});

test("a refused request never reaches the network", async () => {
  await expect(
    uploadKnowledgeObject(
      request(Buffer.from("hello"), {
        "x-colmenis-knowledge-upload": JSON.stringify(
          meta({ url: "https://evil.com/k" }),
        ),
      }),
      new AbortController().signal,
      async () => {
        throw new Error("sent");
      },
    ),
  ).rejects.toMatchObject({ status: 400 });
});
