import { expect, it } from "vitest";
import { keycloakRoleLabel } from "./format";

it("names Keycloak roles by their Colmenis names and the ones from before the rename", () => {
  expect(keycloakRoleLabel("colmenis-community-admin")).toBe(
    "Community administrator",
  );
  expect(keycloakRoleLabel("buzz-community-admin")).toBe(
    "Community administrator",
  );
  expect(keycloakRoleLabel("buzz-user")).toBe("Colmenis access");
  expect(keycloakRoleLabel("offline_access")).toBe("offline_access");
});
