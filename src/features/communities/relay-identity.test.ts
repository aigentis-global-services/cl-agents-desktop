import { expect, it } from "vitest";
import { isDefaultRelayName, isColmenisRelaySoftware } from "./relay-identity";

it("recognizes the relay's default name from before and after the Colmenis rename", () => {
  expect(isDefaultRelayName("Colmenis Relay")).toBe(true);
  expect(isDefaultRelayName("Buzz Relay")).toBe(true);
  expect(isDefaultRelayName("Acme")).toBe(false);
  expect(isDefaultRelayName(undefined)).toBe(false);
});

it("recognizes the relay software from before and after the Colmenis rename", () => {
  expect(
    isColmenisRelaySoftware(
      "https://github.com/aigentis-global-services/cl-agents-core",
    ),
  ).toBe(true);
  expect(isColmenisRelaySoftware("https://github.com/block/buzz")).toBe(true);
  expect(isColmenisRelaySoftware("https://github.com/other/relay")).toBe(false);
  expect(isColmenisRelaySoftware(7)).toBe(false);
});
