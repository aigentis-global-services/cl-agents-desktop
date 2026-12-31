// "Create your organization", over a scripted client.
import { createRoot } from "react-dom/client";
import type { OnboardingClient } from "../../src/bundled/builderlab/onboarding/client";
import { OrganizationOnboarding } from "../../src/bundled/builderlab/onboarding/OrganizationOnboarding";
import "../../src/shared/styles/globals.css";

const organization = {
  id: "0b6c",
  slug: "comercial-ejemplo",
  name: "Comercial Ejemplo",
  status: "active",
};
const client = {
  status: async () => ({
    needsOrganization: true,
    canCreateOrganization: true,
  }),
  suggest: async () => ({
    slug: "comercial-ejemplo",
    available: true,
    reason: null,
  }),
  create: async () => ({
    state: "created" as const,
    organization,
    communityHost: "comercial-ejemplo-general.relay.colmenis.ai",
  }),
} as unknown as OnboardingClient;

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");
root.style.cssText = "max-width: 34rem; margin: 0 auto; padding: 3rem 1.5rem;";
createRoot(root).render(
  <OrganizationOnboarding
    client={client}
    status={{ needsOrganization: true, canCreateOrganization: true }}
    suffix="relay.colmenis.ai"
  />,
);
