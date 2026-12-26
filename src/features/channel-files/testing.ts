import type { AttachmentUpload } from "../relay/attachments";
import { createChannelFiles } from "./client";
import type { ChannelFilesCall, ChannelFilesHost } from "./types";

export const ORIGIN = "https://relay.test";
export const CHANNEL = "7d0c1d1e-0000-4000-8000-000000000001";
export const ME = "a".repeat(64);
export const RELAY = "b".repeat(64);

type Wire = Record<string, unknown>;

export const wireEntry = (path: string, extra: Wire = {}): Wire => ({
  path,
  name: path.slice(path.lastIndexOf("/") + 1),
  folder: false,
  sha256: "1".repeat(64),
  size: 2048,
  mime: "application/pdf",
  uploaded_by: ME,
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
  index_state: "off",
  ...extra,
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** The relay's channel file API (contract "channel files") in memory: the
 * routes, the paging, the error envelope and the redirect-as-location rule.
 * `refuse` answers a route with an error to exercise the envelope. */
export function fakeRelayFiles({
  entries = [],
  settings = { files_write: "members", knowledge: false },
  pageSize = 500,
}: {
  entries?: Wire[];
  settings?: { files_write: string; knowledge: boolean };
  pageSize?: number;
} = {}) {
  const state = { entries: [...entries], settings: { ...settings } };
  const calls: ChannelFilesCall[] = [];
  const refusals = new Map<string, Response>();
  const host: ChannelFilesHost = {
    origin: ORIGIN,
    async call(call) {
      calls.push(call);
      const route = call.path.replace(/^\/api\/channels\/[^/]+/, "");
      const [pathname = "", query = ""] = route.split("?");
      const params = new URLSearchParams(query);
      const refused = refusals.get(`${call.method} ${pathname}`);
      if (refused) return refused.clone();
      const body = (call.body ?? {}) as Wire;
      if (call.method === "GET" && pathname === "/files") {
        const start = Number(params.get("cursor") ?? 0);
        const page = state.entries.slice(start, start + pageSize);
        const next = start + pageSize;
        return json(200, {
          files: page,
          next_cursor: next < state.entries.length ? String(next) : null,
        });
      }
      if (call.method === "PUT" && pathname === "/files") {
        const path = String(body.path);
        const entry = wireEntry(path, {
          sha256: body.sha256,
          size: body.size,
          mime: body.mime,
          name: body.name,
        });
        state.entries = [
          ...state.entries.filter((item) => item.path !== path),
          entry,
        ];
        return json(201, entry);
      }
      if (call.method === "POST" && pathname === "/folders") {
        const entry = wireEntry(String(body.path), {
          folder: true,
          sha256: "",
          size: 0,
          mime: "",
        });
        state.entries.push(entry);
        return json(201, entry);
      }
      if (call.method === "POST" && pathname === "/files/move") {
        const from = String(body.from);
        let moved = 0;
        state.entries = state.entries.map((item) => {
          const path = String(item.path);
          if (path !== from && !path.startsWith(`${from}/`)) return item;
          moved++;
          const next = String(body.to) + path.slice(from.length);
          return {
            ...item,
            path: next,
            name: next.slice(next.lastIndexOf("/") + 1),
          };
        });
        return json(200, { moved });
      }
      if (call.method === "DELETE" && pathname === "/files") {
        const path = params.get("path") ?? "";
        const before = state.entries.length;
        state.entries = state.entries.filter(
          (item) =>
            item.path !== path && !String(item.path).startsWith(`${path}/`),
        );
        return json(200, { deleted: before - state.entries.length });
      }
      if (call.method === "GET" && pathname === "/files/download") {
        const found = state.entries.find(
          (item) => item.path === params.get("path"),
        );
        return found
          ? json(200, { location: `${ORIGIN}/media/${found.sha256}.pdf` })
          : json(404, { error: "not_found" });
      }
      if (pathname === "/file-settings") {
        if (call.method === "PATCH") Object.assign(state.settings, body);
        return json(200, state.settings);
      }
      return json(404, { error: "not_found" });
    },
  };
  return { host, state, calls, refusals };
}

/** The existing media upload, as the relay answers it: the blob's hash. */
export const fakeUpload: AttachmentUpload = async (file) => ({
  name: file.name,
  url: `${ORIGIN}/media/${"c".repeat(64)}.pdf`,
  type: file.type || "application/octet-stream",
  size: file.size,
  sha256: "c".repeat(64),
});

export function fakeFiles(options?: Parameters<typeof fakeRelayFiles>[0]) {
  const relay = fakeRelayFiles(options);
  return {
    ...relay,
    files: createChannelFiles({
      host: relay.host,
      upload: fakeUpload,
      media: (url) => `blob-proxy:${url}`,
    }),
  };
}

export const refusal = (status: number, code?: string) =>
  json(status, code ? { error: code, code } : { error: "refused" });
