import { expect, it } from "vitest";
import {
  communityHostSuffix,
  failureText,
  hostPreview,
  nameProblem,
  retryDelayMs,
  slugProblem,
} from "./model";

it("checks names and addresses the way the contract does", () => {
  expect(nameProblem(" a ")).toBeDefined();
  expect(nameProblem("Acme S.A. de C.V.")).toBeUndefined();
  expect(nameProblem("x".repeat(101))).toBeDefined();
  expect(slugProblem("acme")).toBeUndefined();
  for (const bad of ["", "ac", "9acme", "ac-me", "Acme", "a".repeat(31)])
    expect(slugProblem(bad)).toBeDefined();
});

it("previews the host of the general community from the build's community hosts", () => {
  const suffix = communityHostSuffix([
    "relay.dev.colmenis.ai",
    "*.relay.dev.colmenis.ai",
  ]);
  expect(suffix).toBe("relay.dev.colmenis.ai");
  expect(hostPreview("acme", suffix)).toBe(
    "acme-general.relay.dev.colmenis.ai",
  );
  expect(hostPreview("ac-me", suffix)).toBeUndefined();
  expect(hostPreview("acme", communityHostSuffix(["relay.example"]))).toBe(
    undefined,
  );
});

it("says each refusal in words and honours Retry-After when repeating", () => {
  for (const code of [
    "slug_taken",
    "slug_reserved",
    "name_taken",
    "limit_reached",
    "email_not_verified",
  ])
    expect(failureText(code)).not.toBe(failureText("unknown"));
  expect(failureText("rate_limited", 30)).toContain("30 seconds");
  expect(retryDelayMs(5, 0)).toBe(5000);
  expect(retryDelayMs(undefined, 0)).toBe(2000);
  expect(retryDelayMs(600, 0)).toBe(30_000);
  expect(retryDelayMs(undefined, 99)).toBeLessThanOrEqual(30_000);
});
