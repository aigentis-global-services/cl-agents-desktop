import { describe, expect, it } from "vitest";

import { communityName } from "./community-name";

describe("communityName", () => {
  it("shortens a <name>.communities.<domain> host on any domain", () => {
    expect(communityName(undefined, "foo.relay.colmenis.ai")).toBe("foo");
    expect(communityName(undefined, "foo.communities.example.org")).toBe("foo");
  });

  it("shows other hosts in full", () => {
    expect(communityName(undefined, "relay.colmenis.ai")).toBe(
      "relay.colmenis.ai",
    );
    expect(communityName(undefined, "a.b.relay.colmenis.ai")).toBe(
      "a.b.relay.colmenis.ai",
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
