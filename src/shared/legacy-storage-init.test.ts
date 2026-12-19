import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test } from "vitest";
import { LEGACY_BUNDLED_NAMES } from "../plugins/legacy-ids";

const script = readFileSync("public/legacy-storage-init.js", "utf8");

function storage(entries: Record<string, string>) {
  const values = new Map(Object.entries(entries));
  return {
    values,
    get length() {
      return values.size;
    },
    key: (index: number) => [...values.keys()][index] ?? null,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

test("copies settings saved before the rename to their new keys once", () => {
  const local = storage({
    "buzz-appearance.v1": "dark",
    "buzzodz.plugins.v1": '["buzz.channels"]',
    "buzz.github.open-links-in-buzz.v1": "true",
    "buzz:klipy-customer-id:v1": "abc",
    "buzz-channels.v1": '{"about":"Buzz Huddle (buzz.huddles/v1)"}',
    "buzz.agent.v1:buzz": '{"type":"buzz.claude-code/claude-code"}',
    'buzz-view.v1:["s","k"]': "1",
    "colmenis-accent.v1": "honey",
    "buzz-accent.v1": "citrus",
    other: "x",
  });
  runInNewContext(script, { localStorage: local });
  expect(Object.fromEntries(local.values)).toEqual({
    "buzz-appearance.v1": "dark",
    "colmenis-appearance.v1": "dark",
    "buzzodz.plugins.v1": '["buzz.channels"]',
    "colmenisodz.plugins.v1": '["colmenis.channels"]',
    "buzz.github.open-links-in-buzz.v1": "true",
    "colmenis.github.open-links-in-colmenis.v1": "true",
    "buzz:klipy-customer-id:v1": "abc",
    "colmenis:klipy-customer-id:v1": "abc",
    // Relay prose is not a plugin id.
    "buzz-channels.v1": '{"about":"Buzz Huddle (buzz.huddles/v1)"}',
    "colmenis-channels.v1": '{"about":"Buzz Huddle (buzz.huddles/v1)"}',
    "buzz.agent.v1:buzz": '{"type":"buzz.claude-code/claude-code"}',
    "colmenis.agent.v1:buzz": '{"type":"colmenis.claude-code/claude-code"}',
    // Kept on its saved name.
    'buzz-view.v1:["s","k"]': "1",
    // A newer value under the new key wins.
    "colmenis-accent.v1": "honey",
    "buzz-accent.v1": "citrus",
    other: "x",
    "colmenis.storage-renamed.v1": "1",
  });
  local.values.set("buzz-contrast.v1", "high");
  runInNewContext(script, { localStorage: local });
  expect(local.values.has("colmenis-contrast.v1")).toBe(false);
});

test("never stops startup when storage is unavailable", () => {
  expect(() =>
    runInNewContext(script, {
      get localStorage() {
        throw new Error("denied");
      },
    }),
  ).not.toThrow();
});

test("knows the same bundled plugins as the app", () => {
  const names = /const BUNDLED = (\[[^\]]*\])/.exec(script)?.[1];
  expect(names && runInNewContext(`(${names})`)).toEqual(LEGACY_BUNDLED_NAMES);
});
