import { afterEach, expect, it, vi } from "vitest";
import { creatableTypes, localAgentsEnabled } from "./local-agents";
import type { RegisteredAgentType } from "./service";

afterEach(() => vi.unstubAllEnvs());

const types = [
  { key: "a/local" },
  { key: "b/remote", remote: {} },
] as unknown as readonly RegisteredAgentType[];

it("keeps only remote types unless local agents are on", () => {
  vi.stubEnv("VITE_COLMENIS_LOCAL_AGENTS", "");
  expect(localAgentsEnabled()).toBe(false);
  expect(creatableTypes(types).map((type) => type.key)).toEqual(["b/remote"]);
  vi.stubEnv("VITE_COLMENIS_LOCAL_AGENTS", "1");
  expect(creatableTypes(types)).toEqual(types);
});
