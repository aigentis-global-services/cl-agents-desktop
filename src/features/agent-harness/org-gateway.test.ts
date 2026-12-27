import { afterEach, describe, expect, it, vi } from "vitest";
import {
  gatewayModel,
  modelFallbackNote,
  organizationAgents,
  orgGatewayStatus,
  refusal,
  type OrgGatewayStatus,
} from "./org-gateway";
import type { SessionSnapshot } from "../federated-identity/service";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invoke(...args),
  isTauri: () => true,
}));
afterEach(() => invoke.mockReset());

const session = (
  status: SessionSnapshot["status"],
  hosts: readonly string[] = ["*.relay.colmenis.ai", "relay.colmenis.ai"],
) =>
  ({
    status,
    authority: {
      id: "colmenis",
      identityOrigin: "https://builderlab.colmenis.ai",
      apiBasePath: "/api/goose/",
      signIn: "on-demand",
      organization: "Colmenis",
      communityHosts: hosts,
    },
    revision: "r",
  }) as unknown as SessionSnapshot;

describe("organizationAgents", () => {
  it("covers an agent whose community is one of the organization's hosts", () => {
    const check = organizationAgents({ snapshot: () => session("signed-in") });
    expect(check("wss://acme.relay.colmenis.ai")).toBe(true);
    expect(check("https://relay.colmenis.ai")).toBe(true);
    expect(check("wss://other.example")).toBe(false);
    expect(check(undefined)).toBe(false);
  });
  it("still covers them while the session is not signed in, so no personal key is used", () => {
    for (const status of [
      "signed-out",
      "restoring",
      "reauthentication-required",
      "unavailable",
    ] as const) {
      const check = organizationAgents({ snapshot: () => session(status) });
      expect(check("wss://acme.relay.colmenis.ai")).toBe(true);
    }
  });
  it("covers nobody without an organization build or sign-in server", () => {
    expect(organizationAgents(undefined)("wss://acme.relay.colmenis.ai")).toBe(
      false,
    );
    const none = { ...session("unconfigured"), authority: null };
    expect(
      organizationAgents({ snapshot: () => none as SessionSnapshot })(
        "wss://acme.relay.colmenis.ai",
      ),
    ).toBe(false);
  });
});

const ready: OrgGatewayStatus = {
  state: "ready",
  baseUrl: "https://ai-gateway.dev.colmenis.ai",
  models: ["claude-sonnet-5", "claude-opus-5-5"],
  defaultModel: "claude-sonnet-5",
  monthlyBudgetUsd: 20,
};

describe("gatewayModel", () => {
  it("keeps a model the gateway offers and drops any other", () => {
    expect(gatewayModel(ready, "claude-opus-5-5")).toBe("claude-opus-5-5");
    expect(gatewayModel(ready, "gpt-9")).toBeUndefined();
    expect(gatewayModel(ready, "")).toBeUndefined();
    expect(gatewayModel(undefined, "claude-opus-5-5")).toBeUndefined();
  });
});

describe("orgGatewayStatus", () => {
  it("asks native for the status and never sees a key", async () => {
    invoke.mockResolvedValue(ready);
    expect(await orgGatewayStatus()).toEqual(ready);
    expect(invoke).toHaveBeenCalledWith("org_gateway_status");
  });
  it("reports an unreadable status as unavailable", async () => {
    invoke.mockRejectedValue(new Error("boom"));
    expect(await orgGatewayStatus()).toEqual({ state: "unavailable" });
  });
});

describe("refusal", () => {
  it("explains each state that stops the gateway and says nothing when ready", () => {
    expect(refusal(ready)).toBeUndefined();
    for (const state of [
      "revoked",
      "not_allowed",
      "no_workspace",
      "no_models",
      "signed_out",
      "unavailable",
    ] as const)
      expect(refusal({ state })).toMatch(/\w/);
    expect(refusal({ state: "revoked" })).toMatch(/revoked/i);
  });
});

describe("modelFallbackNote", () => {
  it("tells the channel in the organization's language, Spanish by default", () => {
    expect(modelFallbackNote("opus", "sonnet")).toBe(
      "El modelo opus no está disponible en tu organización; se usa sonnet.",
    );
    expect(modelFallbackNote("opus", "sonnet", "en")).toBe(
      "The model opus isn’t available in your organization; sonnet is used instead.",
    );
  });
});
