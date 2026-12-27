import { activeLanguage, localizationEnabled } from "./locale";

/** `headers` with the UI language as `Accept-Language`, for every request to
 * BuilderLab and the agent runtime: `es` or `en`, which the server
 * uses for the text of its answers. A build without the language choice sends
 * nothing, so the servers keep their default. A header the caller set wins. */
type Headers = Readonly<Record<string, string>>;
export function withAcceptLanguage(headers: Headers): Headers;
export function withAcceptLanguage(
  headers: Headers | undefined,
): Headers | undefined;
export function withAcceptLanguage(
  headers: Headers | undefined,
): Headers | undefined {
  if (!localizationEnabled()) return headers;
  const present = Object.keys(headers ?? {}).some(
    (name) => name.toLowerCase() === "accept-language",
  );
  return present
    ? headers
    : { ...headers, "Accept-Language": activeLanguage() };
}
