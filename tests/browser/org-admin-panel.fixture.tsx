import { createRoot } from "react-dom/client";
import { AdminPanel } from "../../src/bundled/builderlab/admin/AdminPanel";
import { adminFixture } from "../../src/bundled/builderlab/admin/testing";
import { ToastProvider } from "../../src/shared/design-system/ui/Toast";
import "../../src/shared/styles/globals.css";

// The real panel over an in-memory stand-in for the runtime's admin routes,
// built from the contract. Test-only: the app never ships these replies.
const params = new URLSearchParams(location.search);
document.documentElement.classList.toggle(
  "dark",
  params.get("theme") === "dark",
);
const h = adminFixture({
  served: params.get("served") !== "0",
  directory: params.get("directory") !== "0",
  knowledgeServed: params.get("knowledge") !== "0",
  integrationsConfigured: params.get("integrations") !== "0",
  agentsServed: params.get("agents") !== "0",
  spendServed: params.get("usage") !== "0",
  usersServed: params.get("users") !== "0",
});
if (params.has("bedrock")) h.fake.state.connections.push(h.fake.bedrock());
const root = document.getElementById("root");
if (!root) throw new Error("Missing root");
// Settings gives a section a bounded column; the panel fills it.
root.style.cssText = "max-width: 46rem; margin: 0 auto; padding: 1.5rem;";
createRoot(root).render(
  <ToastProvider>
    <AdminPanel client={h.client} />
  </ToastProvider>,
);
