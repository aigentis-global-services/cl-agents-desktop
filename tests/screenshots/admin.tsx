// The organization panel over the in-memory admin routes, with sample data.
import { createRoot } from "react-dom/client";
import { AdminPanel } from "../../src/bundled/builderlab/admin/AdminPanel";
import type { AdminCommunity } from "../../src/bundled/builderlab/admin/communities";
import { adminFixture } from "../../src/bundled/builderlab/admin/testing";
import {
  AGENT_RESEARCH,
  COMMUNITY_DESIGN,
  COMMUNITY_GENERAL,
  wireAgentDraft,
  wireUser,
} from "../../src/bundled/builderlab/admin/wire-fixtures";
import { createChannelLinksClient } from "../../src/bundled/builderlab/channel-links/client";
import {
  linkRow,
  linkSession,
} from "../../src/bundled/builderlab/channel-links/testing";
import { ToastProvider } from "../../src/shared/design-system/ui/Toast";
import "../../src/shared/styles/globals.css";

const params = new URLSearchParams(location.search);
const h = adminFixture({
  agents: [
    { agent_name: "Nizz" },
    {
      agent_id: AGENT_RESEARCH,
      agent_name: "Cotizador",
      community_id: COMMUNITY_DESIGN,
      status: "suspended",
      suspended_reason: "admin",
      runtime_state: "stopped",
    },
  ],
  localAgents: [{ agent_name: "Analista local" }],
  integrations: [{ name: "Odoo Comercial", alias: "comercial" }],
  knowledge: [
    { name: "politicas-comerciales", description: "Precios y descuentos" },
    { name: "manual-producto", description: "Fichas y preguntas frecuentes" },
  ],
  agentDrafts: [
    wireAgentDraft({
      requested_by_agent_name: "Nizz",
      expires_at: "2099-01-01T00:00:00Z",
      payload: {
        agent_name: "Seguimiento",
        agent_instructions: "Da seguimiento a las cotizaciones abiertas.",
      },
      form: {
        agent_name: "Seguimiento",
        agent_instructions: "Da seguimiento a las cotizaciones abiertas.",
        purpose: "Seguimiento de cotizaciones",
        model_id: "claude-sonnet-4-5",
        reasoning_effort: "medium",
      },
    }),
  ],
  users: [
    { name: "Ana Torres", email: "ana@ejemplo.example" },
    wireUser({
      subject: "b2f0-subject-ben",
      name: "Carlos Méndez",
      email: "carlos@ejemplo.example",
      org_admin: true,
      roles: ["colmenis-user", "colmenis-org-admin"],
    }),
  ],
});

// Names only: ids and shapes stay the contract fixtures'.
const rename: Record<string, string> = {
  Research: "Comercial",
  Operations: "Operaciones",
  Design: "Operaciones",
  General: "Comercial",
  Ana: "Ana Torres",
  Ben: "Carlos Méndez",
  Cora: "Lucía Ramírez",
  Dan: "Diego Herrera",
  "Ops helper": "Nizz",
  "Research bot": "Cotizador",
  "Old importer": "Importador",
  "Acme Odoo": "Odoo Comercial",
  "Acme AWS": "AWS de la empresa",
};
const relabel = (value: unknown): unknown => {
  if (typeof value === "string")
    return (
      rename[value] ??
      value
        .replaceAll("@acme.example", "@ejemplo.example")
        .replaceAll("acme", "ejemplo")
    );
  if (Array.isArray(value)) return value.map(relabel);
  if (value instanceof Map)
    return new Map([...value].map(([k, v]) => [k, relabel(v)]));
  if (value && typeof value === "object" && value.constructor === Object)
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, relabel(v)]),
    );
  return value;
};
const state = h.fake.state as unknown as Record<string, unknown>;
for (const key of [
  "organization",
  "orgs",
  "workspaces",
  "communities",
  "connections",
  "members",
  "people",
  "integrations",
  "spend",
])
  if (key in state) state[key] = relabel(state[key]);
if (params.has("bedrock")) h.fake.state.connections.push(h.fake.bedrock());

const community = (id: string, name: string): AdminCommunity => ({
  id,
  name,
  host: `ejemplo-${name.toLowerCase()}.relay.colmenis.ai`,
  role: "admin",
});
const communities = [
  community(COMMUNITY_GENERAL, "Comercial"),
  community(COMMUNITY_DESIGN, "Operaciones"),
];
const side = (id: string, name: string, organization: string) => ({
  community_id: id,
  community_name: name,
  community_host: `${name.toLowerCase()}.relay.colmenis.ai`,
  organization_id: organization,
  organization_name: organization,
});
const links = createChannelLinksClient(
  linkSession({
    "channel-links/list": {
      body: {
        links: [
          linkRow({
            channel_name: "clientes-clave",
            host: side(COMMUNITY_GENERAL, "Comercial", "Ejemplo"),
            partner: side("partner-1", "Soporte", "Distribuidora"),
          }),
          linkRow({
            link_id: "l2",
            status: "active",
            channel_name: "proyecto-alfa",
            host: side(COMMUNITY_GENERAL, "Comercial", "Ejemplo"),
            partner: side(COMMUNITY_DESIGN, "Operaciones", "Ejemplo"),
            cross_organization: false,
            guest_count: 6,
            approved_by_partner_at: "2026-12-31T11:00:00Z",
          }),
        ],
      },
    },
  }).session,
);

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");
root.style.cssText = "max-width: 46rem; margin: 0 auto; padding: 1.5rem;";
createRoot(root).render(
  <ToastProvider>
    <AdminPanel
      client={h.client}
      // Without a communities source the panel manages workspaces.
      communities={
        params.has("workspaces") ? undefined : { list: async () => communities }
      }
      links={{
        client: links,
        channelsOf: () => [{ id: "c9", name: "proyecto-alfa" }],
      }}
    />
  </ToastProvider>,
);
