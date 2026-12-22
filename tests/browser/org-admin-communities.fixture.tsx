import { createRoot } from "react-dom/client";
import { AdminPanel } from "../../src/bundled/builderlab/admin/AdminPanel";
import type { AdminCommunity } from "../../src/bundled/builderlab/admin/communities";
import { adminFixture } from "../../src/bundled/builderlab/admin/testing";
import {
  AGENT_RESEARCH,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  WS_OPS,
  WS_RESEARCH,
} from "../../src/bundled/builderlab/admin/wire-fixtures";
import { ToastProvider } from "../../src/shared/design-system/ui/Toast";
import "../../src/shared/styles/globals.css";

// The real panel over an in-memory stand-in for the runtime's admin routes,
// with two communities. `?scope=community` is a person who administers only
// Design. Test-only: the app never ships these replies.
const params = new URLSearchParams(location.search);
const communityAdmin = params.get("scope") === "community";
const group = (
  workspace: string,
  community: string,
  name: string,
  usd: number,
) => ({
  workspace_id: workspace,
  name,
  community_id: community,
  community_name: name,
  spend_usd: usd,
  tokens: { input: 1000, output: 100 },
  budget_usd: 25,
});
const h = adminFixture({
  agents: [
    {},
    {
      agent_id: AGENT_RESEARCH,
      agent_name: "Design bot",
      community_id: COMMUNITY_DESIGN,
    },
  ],
  spend: {
    total_usd: 12.25,
    workspaces: [
      group(WS_RESEARCH, COMMUNITY_GENERAL, "General", 9.75),
      group(WS_OPS, COMMUNITY_DESIGN, "Design", 2.5),
    ],
    agents: [],
    people: [],
  },
});
const general: AdminCommunity = {
  id: COMMUNITY_GENERAL,
  name: "General",
  host: "acme-general.relay.colmenis.ai",
  role: communityAdmin ? "member" : "admin",
};
const design: AdminCommunity = {
  id: COMMUNITY_DESIGN,
  name: "Design",
  host: "acme-design.relay.colmenis.ai",
  role: "admin",
};
const root = document.getElementById("root");
if (!root) throw new Error("Missing root");
root.style.cssText = "max-width: 46rem; margin: 0 auto; padding: 1.5rem;";
createRoot(root).render(
  <ToastProvider>
    <AdminPanel
      client={h.client}
      communities={{
        list: async () => (communityAdmin ? [design] : [general, design]),
        scope: async () => (communityAdmin ? "community" : "organization"),
      }}
    />
  </ToastProvider>,
);
