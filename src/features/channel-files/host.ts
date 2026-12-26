import type { ChannelFilesCall, ChannelFilesHost } from "./types";

/** The browser host: the development broker signs and sends the call. */
export function brokerChannelFiles(
  endpoint: string,
  origin: string,
  send: typeof fetch = fetch,
): ChannelFilesHost {
  return {
    origin,
    call: (call, signal) =>
      send(`${endpoint}/channel-files`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(call),
        signal: signal ?? null,
      }),
  };
}

/** The desktop host: `relay_http` signs and sends. It reports a redirect as
 * a 3xx with `location`; the contract reports it as `200 {location}`. */
export function nativeChannelFiles(
  origin: string,
  send: (call: ChannelFilesCall, signal?: AbortSignal) => Promise<Response>,
): ChannelFilesHost {
  return {
    origin,
    async call(call, signal) {
      const response = await send(call, signal);
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location)
        return new Response(JSON.stringify({ location }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      return response;
    },
  };
}
