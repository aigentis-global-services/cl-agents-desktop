import { expect, it } from "vitest";
import { relayOrigin } from "../communities/destination";
import type { SessionSnapshot } from "../federated-identity/service";
import {
  atPublicBuilderlab,
  hostedByThisBuilderlab,
} from "./builderlab-hosted";

const server = (id: string, communityHosts: string[]) =>
  ({
    status: "signed-out",
    authority: {
      id,
      identityOrigin: `https://${id}.example`,
      apiBasePath: "/api/goose/",
      signIn: "on-demand",
      organization: null,
      communityHosts,
    },
    revision: "",
    email: null,
    failure: null,
    expiresAt: null,
    expiring: false,
    cleanup: false,
  }) satisfies SessionSnapshot;
const PUBLIC = server("bb-public", [
  "*.relay.colmenis.ai",
  "relay.colmenis.ai",
]);
const ACME = server("bb-acme", ["colmenis.acme.builderlab.xyz"]);
const hosted = (input: string, servers: SessionSnapshot[]) =>
  hostedByThisBuilderlab({ url: relayOrigin(input) }, async () => servers);

it("follows the build's first compiled server, by its community hosts", async () => {
  expect(await hosted("wss://design.relay.colmenis.ai", [PUBLIC])).toBe(true);
  expect(await hosted("wss://relay.colmenis.ai", [PUBLIC])).toBe(true);
  // Deeper than the one-label wildcard: native attaches no token there.
  expect(await hosted("wss://a.b.relay.colmenis.ai", [PUBLIC])).toBe(false);
  // Another server covers it, but first run signs in to the first only.
  expect(await hosted("wss://design.relay.colmenis.ai", [ACME, PUBLIC])).toBe(
    false,
  );
  expect(
    await hosted("wss://colmenis.acme.builderlab.xyz", [ACME, PUBLIC]),
  ).toBe(true);
});

it("treats every community as unhosted without a compiled server", async () => {
  expect(await hosted("wss://design.relay.colmenis.ai", [])).toBe(false);
  expect(
    await hostedByThisBuilderlab(
      { url: relayOrigin("wss://design.relay.colmenis.ai") },
      () => Promise.reject(new Error("native unavailable")),
    ),
  ).toBe(false);
});

it.each([
  "https://builderlab.colmenis.ai",
  "https://builderlab.colmenis.ai/",
  // A federated-identity build at the public portal, as vite.config.ts
  // derives it from an `apiBasePath` of /colmenis/api/goose/.
  "https://builderlab.colmenis.ai/colmenis",
])("%s is the public Builderlab", (build) => {
  expect(atPublicBuilderlab(build)).toBe(true);
});

it.each([
  "",
  "not a url",
  "http://app.builderlab.xyz",
  "https://builderlab.colmenis.ai:8443",
  "https://staging.app.builderlab.xyz",
  "https://builderlab.example",
])("%s is not the public Builderlab", (build) => {
  expect(atPublicBuilderlab(build)).toBe(false);
});
