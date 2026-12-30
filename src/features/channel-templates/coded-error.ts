// A leaf module with no imports: browser-host/channel-kit.mjs loads the
// recipe model through Node's native loader, so nothing here may reach
// react-intl, src/i18n or JSON. The English `message` is what the broker and
// logs show; the UI shows its own text for `code` (error-text.ts).

/** Every validation failure the recipe model reports, by stable code. */
export type KitErrorCode =
  | "agent_unavailable"
  | "canvas_too_large"
  | "choose_fewer_agents"
  | "duplicate_group"
  | "invalid_group_placement"
  | "invalid_payload"
  | "invalid_payload_id"
  | "invalid_payload_record"
  | "invalid_recipe"
  | "invalid_recipe_id"
  | "invalid_recipe_selection"
  | "invalid_recipe_text"
  | "invalid_team_manifest"
  | "invalid_text_manifest"
  | "invalid_text_record"
  | "portable_needs_v2"
  | "portable_unsupported"
  | "recipe_too_large"
  | "recipe_unsupported"
  | "recipe_type_unsupported"
  | "solo_storage_full"
  | "team_unavailable"
  | "too_many_groups";

export type KitErrorParams = Readonly<Record<string, string | number>>;

/** An error with a stable code and parameters, whose `message` is English. */
export class KitError extends Error {
  readonly code: KitErrorCode;
  readonly params: KitErrorParams | undefined;
  constructor(code: KitErrorCode, message: string, params?: KitErrorParams) {
    super(message);
    this.name = "KitError";
    this.code = code;
    this.params = params;
  }
}

export const isKitError = (error: unknown): error is KitError =>
  error instanceof KitError;
