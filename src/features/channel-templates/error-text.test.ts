// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setLocalePreference } from "../../i18n/locale";
import { isKitError, type KitError } from "./coded-error";
import { kitErrorText } from "./error-text";
import {
  emptyLineup,
  parseKitRecord,
  parseLineup,
  parsePrivateRecord,
  resolveLineup,
  TEMPLATE_CANVAS_BYTES,
} from "./model";
import { parseTeamManifest, parseTextManifest } from "./team-payload";

const community = "https://relay.test";
const record = (value: unknown, version = 1) => ({
  version,
  community,
  deleted: false,
  value,
});
const template = (extra = {}) => ({
  type: "template",
  id: "t1",
  name: "Template",
  description: "",
  ...emptyLineup(),
  ...extra,
});

beforeEach(() => {
  vi.stubEnv("VITE_COLMENIS_LOCALIZATION", "1");
  setLocalePreference("en");
});
afterEach(() => {
  vi.unstubAllEnvs();
  localStorage.clear();
});

function failure(run: () => unknown): KitError {
  try {
    run();
  } catch (error) {
    if (isKitError(error)) return error;
    throw error;
  }
  throw new Error("expected a failure");
}

it("reports each validation failure with a stable code and the English message", () => {
  // Within the character limit, over the byte limit: two bytes per character.
  const big = "é".repeat(TEMPLATE_CANVAS_BYTES / 2 + 1);
  const cases: [string, () => unknown, string][] = [
    ["invalid_recipe", () => parseLineup(null), "Invalid channel recipe"],
    [
      "canvas_too_large",
      () => parseLineup({ ...emptyLineup(), canvas: big }),
      `Canvas is too large (${TEMPLATE_CANVAS_BYTES / 1024} KiB maximum)`,
    ],
    [
      "invalid_recipe_text",
      () => parseKitRecord(record(template({ name: " " })), community),
      "Invalid channel recipe text",
    ],
    [
      "invalid_recipe_id",
      () => parseKitRecord(record(template({ id: "no spaces" })), community),
      "Invalid channel recipe ID",
    ],
    [
      "recipe_unsupported",
      () => parseKitRecord(record(template(), 9), community),
      "Unsupported recipe or wrong community",
    ],
    [
      "recipe_type_unsupported",
      () => parseKitRecord(record({ type: "other" }), community),
      "Unsupported channel recipe type",
    ],
    [
      "recipe_too_large",
      () =>
        parseKitRecord(
          record(template({ canvas: "é".repeat(9000) })),
          community,
        ),
      "This saved recipe exceeds 16 KiB; shorten its Canvas or selections",
    ],
    [
      "team_unavailable",
      () => resolveLineup({ ...emptyLineup(), teamIds: ["gone"] }, [], []),
      "A selected team is unavailable (gone); remove or replace it",
    ],
    [
      "invalid_team_manifest",
      () => parseTeamManifest({}),
      "Invalid portable team manifest",
    ],
    [
      "invalid_payload",
      () =>
        parsePrivateRecord(
          record({ type: "team-payload", id: "x" }),
          community,
        ),
      "Invalid portable team payload",
    ],
    [
      "invalid_payload_record",
      () =>
        parsePrivateRecord(
          { ...record({ type: "team-payload", id: "x" }), deleted: true },
          community,
        ),
      "Invalid team payload record",
    ],
  ];
  for (const [code, run, message] of cases) {
    const error = failure(run);
    expect(error.code, message).toBe(code);
    expect(error.message).toBe(message);
    // English output is unchanged by the catalog.
    expect(kitErrorText(error)).toBe(message);
  }
});

it("reports a text manifest that is not exactly its six fields", () => {
  expect(failure(() => parseTextManifest({})).code).toBe(
    "invalid_team_manifest",
  );
});

it("reports a full Solo workspace record by code", () => {
  const groups = Array.from({ length: 100 }, (_, i) => ({
    id: `g${i}`,
    name: "n".repeat(120),
    defaultTemplateId: "",
  }));
  const error = failure(() =>
    parseKitRecord(
      record({ type: "groups", id: "me", groups, assignments: {} }),
      community,
    ),
  );
  expect(error.code).toBe("solo_storage_full");
  expect(error.message).toBe(
    "Solo workspace storage is full. Remove a chat from a workspace, then try again.",
  );
});

it("translates a coded error into the language of the UI now, with its parameters", () => {
  const unavailable = failure(() =>
    resolveLineup({ ...emptyLineup(), teamIds: ["gone"] }, [], []),
  );
  expect(kitErrorText(unavailable)).toBe(
    "A selected team is unavailable (gone); remove or replace it",
  );
  setLocalePreference("es");
  expect(kitErrorText(unavailable)).toBe(
    "Un equipo seleccionado no está disponible (gone); quítalo o reemplázalo",
  );
  const large = failure(() =>
    parseLineup({
      ...emptyLineup(),
      canvas: "é".repeat(TEMPLATE_CANVAS_BYTES / 2 + 1),
    }),
  );
  expect(kitErrorText(large)).toBe(
    "El lienzo es demasiado grande (máximo 24 KiB)",
  );
});

it("shows any other error as it is", () => {
  setLocalePreference("es");
  expect(kitErrorText(new Error("Relay refused"))).toBe("Relay refused");
  expect(kitErrorText("plain")).toBe("plain");
});
