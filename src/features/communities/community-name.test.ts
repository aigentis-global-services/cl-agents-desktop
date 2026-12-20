import { describe, expect, it } from "vitest";

import { communityName } from "./community-name";

describe("communityName", () => {
  it("shortens a <name>.communities.<domain> host on any domain", () => {
    expect(communityName(undefined, "foo.communities.colmenis.ai")).toBe("foo");
    expect(communityName(undefined, "foo.communities.example.org")).toBe("foo");
  });

  it("shows other hosts in full", () => {
    expect(communityName(undefined, "communities.colmenis.ai")).toBe(
      "communities.colmenis.ai",
    );
    expect(communityName(undefined, "a.b.communities.colmenis.ai")).toBe(
      "a.b.communities.colmenis.ai",
    );
  });

  it("keeps a custom name and ignores placeholder names", () => {
    const host = "foo.communities.example.org";
    expect(communityName("Garden Club", host)).toBe("Garden Club");
    expect(communityName("Colmenis Relay", host)).toBe("foo");
    expect(communityName(host, host)).toBe("foo");
    expect(communityName("  ", host)).toBe("foo");
  });
});

it("shortens a host whose relay still serves the name from before the Colmenis rename", () => {
  expect(communityName("Buzz Relay", "foo.communities.colmenis.ai")).toBe(
    "foo",
  );
});
