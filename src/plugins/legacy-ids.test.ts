import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  LEGACY_BUNDLED_NAMES,
  canonicalPluginId,
  canonicalPluginRef,
  renamedStorageKey,
  rewriteLegacyPluginIds,
} from "./legacy-ids";

test("maps the bundled plugin ids saved before the rename", () => {
  expect(canonicalPluginId("buzz.claude-code")).toBe("colmenis.claude-code");
  expect(canonicalPluginId("colmenis.claude-code")).toBe(
    "colmenis.claude-code",
  );
  expect(canonicalPluginId("buzz.someone-elses")).toBe("buzz.someone-elses");
  expect(canonicalPluginId("buzz.solo")).toBe("buzz.solo");
  expect(canonicalPluginRef("buzz.claude-code/claude-code")).toBe(
    "colmenis.claude-code/claude-code",
  );
  expect(canonicalPluginRef("buzz.channels")).toBe("colmenis.channels");
  expect(canonicalPluginRef("buzz.other/x")).toBe("buzz.other/x");
});

test("rewrites only whole bundled ids inside saved values", () => {
  expect(
    rewriteLegacyPluginIds(
      '{"panel":"buzz.channels/channels","type":"buzz.agents","t":"buzz.agents.teams.v1","x":"buzz.agentsx","l":"buzz.solo"}',
    ),
  ).toBe(
    '{"panel":"colmenis.channels/channels","type":"colmenis.agents","t":"buzz.agents.teams.v1","x":"buzz.agentsx","l":"buzz.solo"}',
  );
  // Only whole ids saved as text are plugin ids; prose such as the Huddle
  // marker in a cached channel description is relay data, kept as it is.
  const marker = JSON.stringify({
    about: "Buzz Huddle (buzz.huddles/v1)\nparent:x",
    plugins: JSON.stringify({ "buzz.github": true }),
  });
  expect(rewriteLegacyPluginIds(marker)).toBe(
    JSON.stringify({
      about: "Buzz Huddle (buzz.huddles/v1)\nparent:x",
      plugins: JSON.stringify({ "colmenis.github": true }),
    }),
  );
});

test("covers every bundled plugin", () => {
  const bundled = readdirSync("src/bundled", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) => {
      try {
        return [
          JSON.parse(
            readFileSync(`src/bundled/${entry.name}/manifest.json`, "utf8"),
          ).id as string,
        ];
      } catch {
        return [];
      }
    })
    .filter((id) => id.startsWith("colmenis."))
    .map((id) => id.slice("colmenis.".length));
  expect(
    bundled.filter((name) => !LEGACY_BUNDLED_NAMES.includes(name)),
  ).toEqual([]);
});

test("renames only the fixed head of a saved storage key", () => {
  expect(renamedStorageKey("buzz.github.open-links-in-buzz.v1")).toBe(
    "colmenis.github.open-links-in-colmenis.v1",
  );
  expect(renamedStorageKey("buzzNavigationV1")).toBe("colmenisNavigationV1");
  expect(renamedStorageKey("buzz.agent.v1:buzz")).toBe(
    "colmenis.agent.v1:buzz",
  );
  expect(renamedStorageKey('buzz-view.v1:["s","k"]')).toBeUndefined();
  expect(renamedStorageKey("colmenis.agents.v1")).toBeUndefined();
});
