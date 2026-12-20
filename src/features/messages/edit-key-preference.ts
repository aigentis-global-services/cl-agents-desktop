import { devicePreference } from "./device-preference";

/** Device-local choice: plain Up edits from an empty composer. Off by default. */
export const editKeyPreference = devicePreference(
  "colmenis-edit-with-up-arrow.v1",
  "colmenis-edit-with-up-arrow-changed",
);
export const {
  read: editWithUpArrowPreference,
  usePreference: useEditWithUpArrowPreference,
  set: setEditWithUpArrowPreference,
} = editKeyPreference;
