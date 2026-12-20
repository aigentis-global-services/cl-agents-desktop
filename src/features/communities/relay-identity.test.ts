import { expect, it } from "vitest";
import { isDefaultRelayName, isColmenisRelaySoftware } from "./relay-identity";

it("recognizes the relay's default name", () => {
  expect(isDefaultRelayName("Colmenis Relay")).toBe(true);
  expect(isDefaultRelayName("Buzz Relay")).toBe(false);
  expect(isDefaultRelayName("Acme")).toBe(false);
  expect(isDefaultRelayName(undefined)).toBe(false);
});

it("recognizes the relay software", () => {
  expect(
    isColmenisRelaySoftware(
      "https://github.com/aigentis-global-services/cl-agents-core",
    ),
  ).toBe(true);
  expect(isColmenisRelaySoftware("https://github.com/block/buzz")).toBe(false);
  expect(isColmenisRelaySoftware("https://github.com/other/relay")).toBe(false);
  expect(isColmenisRelaySoftware(7)).toBe(false);
});
