import { expect, it } from "vitest";
import { capabilitiesFrom } from "./capabilities";

it("grants organization administration only on a literal true", () => {
  expect(
    capabilitiesFrom({ can_administer_organization: true })
      .canAdministerOrganization,
  ).toBe(true);
  for (const value of ["true", 1, null, undefined, {}]) {
    expect(
      capabilitiesFrom({ can_administer_organization: value })
        .canAdministerOrganization,
    ).toBe(false);
  }
});

it("reads a reply from a server that does not send the field as not an administrator", () => {
  expect(
    capabilitiesFrom({ can_use_remote_agents: true }).canAdministerOrganization,
  ).toBe(false);
  expect(capabilitiesFrom(undefined).canAdministerOrganization).toBe(false);
});
