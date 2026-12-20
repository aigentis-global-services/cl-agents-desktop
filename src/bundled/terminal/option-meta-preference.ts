import { devicePreference } from "../../features/messages/device-preference";

/** Device-local choice: on a Mac, Option sends Meta in the terminal. Off by default. */
export const optionMetaPreference = devicePreference(
  "colmenis-terminal-option-meta.v1",
  "colmenis-terminal-option-meta-changed",
);
