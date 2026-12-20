// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OrganizationGatewayRow } from "./OrganizationGatewayRow";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invoke(...args),
  isTauri: () => true,
}));
afterEach(() => {
  invoke.mockReset();
  vi.unstubAllEnvs();
});

it("says nothing in a build without an organization", () => {
  const { container } = render(<OrganizationGatewayRow />);
  expect(container.innerHTML).toBe("");
  expect(invoke).not.toHaveBeenCalled();
});

it("tells the person that organization agents use the gateway, with its models and budget", async () => {
  vi.stubEnv("VITE_COLMENIS_FEDERATED_IDENTITY", "1");
  invoke.mockResolvedValue({
    state: "ready",
    models: ["claude-sonnet-5", "claude-opus-5-5"],
    defaultModel: "claude-sonnet-5",
    monthlyBudgetUsd: 20,
  });
  render(<OrganizationGatewayRow />);
  expect(await screen.findByText(/2 models/)).toBeTruthy();
  expect(screen.getByText(/\$20/)).toBeTruthy();
  expect(screen.getByText(/instead of your own Claude setup/)).toBeTruthy();
});

it("says why the gateway cannot serve the person", async () => {
  vi.stubEnv("VITE_COLMENIS_FEDERATED_IDENTITY", "1");
  invoke.mockResolvedValue({ state: "revoked" });
  render(<OrganizationGatewayRow />);
  expect(await screen.findByText(/revoked your access/)).toBeTruthy();
});
