// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { OnboardingError, type OnboardingClient } from "./client";
import { OrganizationOnboarding } from "./OrganizationOnboarding";

afterEach(cleanup);

const ready = {
  id: "0b6c",
  slug: "acme",
  name: "Acme",
  status: "active",
};
function setup(
  create: OnboardingClient["create"],
  status = { needsOrganization: true, canCreateOrganization: true },
) {
  const suggest = vi.fn(async (input: { name: string } | { slug: string }) => ({
    slug: "name" in input ? "acme" : input.slug,
    available: true,
    reason: null,
  }));
  const client = {
    status: vi.fn(),
    suggest,
    create: vi.fn(create),
  } as unknown as OnboardingClient;
  const pause = vi.fn(async (_ms: number, _signal: AbortSignal) => {});
  const onCreated = vi.fn();
  const onOpenCommunity = vi.fn();
  render(
    <OrganizationOnboarding
      client={client}
      status={status}
      suffix="relay.example"
      pause={pause}
      onCreated={onCreated}
      onOpenCommunity={onOpenCommunity}
    />,
  );
  return { client, suggest, pause, onCreated, onOpenCommunity };
}

it("suggests the address from the name, previews the host and keeps one idempotency key across a 202 and a 503", async () => {
  const create = vi
    .fn<OnboardingClient["create"]>()
    .mockResolvedValueOnce({
      state: "provisioning",
      organization: { ...ready, status: "provisioning" },
      retryAfterSeconds: 1,
    })
    .mockRejectedValueOnce(
      new OnboardingError("temporarily_unavailable", 503, 5),
    )
    .mockResolvedValueOnce({
      state: "created",
      organization: ready,
      communityHost: "acme-general.relay.example",
    });
  const h = setup(create);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Organization name"), "Acme");
  expect(await screen.findByText("This address is available.")).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Address" })).toHaveValue("acme");
  expect(screen.getByText(/acme-general\.relay\.example/)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Create organization" }));
  await waitFor(() => expect(h.onCreated).toHaveBeenCalledTimes(1));
  const calls = create.mock.calls.map(([input]) => input);
  expect(calls).toHaveLength(3);
  expect(new Set(calls.map((input) => input.idempotencyKey)).size).toBe(1);
  expect(calls[0]).toMatchObject({ name: "Acme", slug: "acme" });
  expect(h.pause.mock.calls.map(([ms]) => ms)).toEqual([1000, 5000]);
  await user.click(screen.getByRole("button", { name: "Open General" }));
  expect(h.onOpenCommunity).toHaveBeenCalledWith("acme-general.relay.example");
});

it("sends a taken address back to its field and creates with a new key once it changes", async () => {
  const create = vi
    .fn<OnboardingClient["create"]>()
    .mockRejectedValueOnce(new OnboardingError("slug_taken", 409))
    .mockResolvedValueOnce({ state: "created", organization: ready });
  setup(create);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Organization name"), "Acme");
  await screen.findByText("This address is available.");
  await user.click(screen.getByRole("button", { name: "Create organization" }));
  expect(
    await screen.findByText("That address is already taken. Choose another."),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Create organization" }),
  ).toBeDisabled();
  await user.clear(screen.getByRole("textbox", { name: "Address" }));
  await user.type(screen.getByRole("textbox", { name: "Address" }), "acmeco");
  await screen.findByText("This address is available.");
  await user.click(screen.getByRole("button", { name: "Create organization" }));
  await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
  const [first, second] = create.mock.calls.map(([input]) => input);
  expect(second?.slug).toBe("acmeco");
  expect(second?.idempotencyKey).not.toBe(first?.idempotencyKey);
});

it.each([
  ["limit_reached", "You can’t create more organizations for now."],
  ["email_not_verified", "Verify your email address"],
  ["name_taken", "An organization already has that name."],
])("says %s in words and lets the person try again", async (code, words) => {
  const create = vi
    .fn<OnboardingClient["create"]>()
    .mockRejectedValueOnce(new OnboardingError(code, 409));
  setup(create);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Organization name"), "Acme");
  await screen.findByText("This address is available.");
  await user.click(screen.getByRole("button", { name: "Create organization" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  expect(
    screen.getByRole("button", { name: "Create organization" }),
  ).toBeEnabled();
});

it("offers no way to create an organization to an account that may not", () => {
  setup(vi.fn(), { needsOrganization: true, canCreateOrganization: false });
  expect(
    screen.queryByRole("button", { name: "Create organization" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("You’re not in an organization yet")).toBeVisible();
});
