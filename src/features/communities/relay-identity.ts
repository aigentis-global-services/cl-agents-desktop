/** The NIP-11 names a Colmenis relay serves when its operator set none.
 * TODO(rename-cleanup): relays deployed before the Colmenis rename still
 * serve the upstream name. */
const DEFAULT_RELAY_NAMES: ReadonlySet<unknown> = new Set([
  "Colmenis Relay",
  "Buzz Relay",
]);

/** The NIP-11 `software` URLs a Colmenis relay serves.
 * TODO(rename-cleanup): the upstream URL is served by relays deployed before
 * the rename. */
const RELAY_SOFTWARE = [
  "https://github.com/aigentis-global-services/cl-agents-core",
  "https://github.com/block/buzz",
];

/** Whether `name` is a relay's default NIP-11 name, which names no community. */
export const isDefaultRelayName = (name: unknown) =>
  DEFAULT_RELAY_NAMES.has(name);

/** Whether a NIP-11 `software` value identifies the Colmenis relay. */
export const isColmenisRelaySoftware = (software: unknown) =>
  typeof software === "string" &&
  RELAY_SOFTWARE.some((url) => software.startsWith(url));
