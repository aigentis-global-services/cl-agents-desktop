import type { MessageDescriptor } from "react-intl";
import { isKitError, type KitErrorCode } from "./coded-error";
import { m, t } from "./messages";

/** The catalog text of each code the recipe model reports. */
const byCode: Record<KitErrorCode, MessageDescriptor> = {
  agent_unavailable: m["error.agent_unavailable"],
  canvas_too_large: m["template.canvasTooLarge"],
  choose_fewer_agents: m["error.choose_fewer_agents"],
  duplicate_group: m["error.duplicate_group"],
  invalid_group_placement: m["error.invalid_group_placement"],
  invalid_payload: m["error.invalid_payload"],
  invalid_payload_id: m["error.invalid_payload_id"],
  invalid_payload_record: m["error.invalid_payload_record"],
  invalid_recipe: m["error.invalid_recipe"],
  invalid_recipe_id: m["error.invalid_recipe_id"],
  invalid_recipe_selection: m["error.invalid_recipe_selection"],
  invalid_recipe_text: m["error.invalid_recipe_text"],
  invalid_team_manifest: m["error.invalid_team_manifest"],
  invalid_text_manifest: m["error.invalid_text_manifest"],
  invalid_text_record: m["error.invalid_text_record"],
  portable_needs_v2: m["error.portable_needs_v2"],
  portable_unsupported: m["error.portable_unsupported"],
  recipe_too_large: m["error.recipe_too_large"],
  recipe_type_unsupported: m["error.recipe_type_unsupported"],
  recipe_unsupported: m["error.recipe_unsupported"],
  solo_storage_full: m["error.solo_storage_full"],
  team_unavailable: m["error.team_unavailable"],
  too_many_groups: m["error.too_many_groups"],
};

/** What to show for a failure: the translated text for a coded recipe error,
 * else the error's own message. Evaluated when called, so it follows the
 * language of the UI now. */
export function kitErrorText(error: unknown): string {
  if (isKitError(error) && Object.hasOwn(byCode, error.code))
    return t(byCode[error.code], error.params);
  return error instanceof Error ? error.message : String(error);
}
