/** The NIP-11 name a Colmenis relay serves when its operator set none. */
const DEFAULT_RELAY_NAME = "Colmenis Relay";

/** The NIP-11 `software` URL a Colmenis relay serves. */
const RELAY_SOFTWARE =
  "https://github.com/aigentis-global-services/cl-agents-core";

/** Whether `name` is a relay's default NIP-11 name, which names no community. */
export const isDefaultRelayName = (name: unknown) =>
  name === DEFAULT_RELAY_NAME;

/** Whether a NIP-11 `software` value identifies the Colmenis relay. */
export const isColmenisRelaySoftware = (software: unknown) =>
  typeof software === "string" && software.startsWith(RELAY_SOFTWARE);
