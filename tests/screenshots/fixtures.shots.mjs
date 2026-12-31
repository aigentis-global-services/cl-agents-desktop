// Screens the app fixture cannot reach: sign-in, onboarding, the organization
// panel, dialogs, agent forms and the design system viewer. Each is a fixture
// page over the real components.
import react from "@vitejs/plugin-react";
import { test as base } from "../browser/playwright-test.mjs";
import { createServer } from "../browser/vite-server.mjs";
import { fileURLToPath } from "node:url";
import { L, camera, starts, useLanguage } from "./capture.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const test = base.extend({
  origin: [
    // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture argument.
    async ({}, use) => {
      const server = await createServer({
        root,
        configFile: false,
        envFile: false,
        plugins: [react()],
        define: { "import.meta.env.VITE_COLMENIS_LOCALIZATION": '"1"' },
        logLevel: "error",
        server: { host: "127.0.0.1", port: 0, strictPort: true },
      });
      try {
        await server.listen();
        await use(`http://127.0.0.1:${server.httpServer.address().port}`);
      } finally {
        await server.close();
      }
    },
    { scope: "worker", timeout: 60_000 },
  ],
});

const slug = (value) =>
  value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A page that has something to show. */
const visit = async (page, url) => {
  await page.goto(url, { timeout: 90_000 });
  await page
    .locator("button, input, h1, h2, [role=dialog]")
    .first()
    .waitFor({ timeout: 60_000 });
};

const setup = async (page, context, language) => {
  await useLanguage(context, language);
  return camera(page, { language, manualTheme: true });
};

for (const language of ["es", "en"]) {
  const all = language === "es";

  test(`sign-in and onboarding in ${language}`, async ({
    page,
    context,
    origin,
  }) => {
    const { shot, section } = await setup(page, context, language);
    const fixtures = `${origin}/tests/fixtures`;
    const view = (id, area, url, route, options) =>
      section(id, area, async () => {
        await visit(page, url);
        await page.waitForLoadState("networkidle");
        await shot({ id, area, route }, options);
      });
    for (const [id, state] of [
      ["signed-out", ""],
      ["canceled", "Canceled"],
      ["failed", "Failed"],
      ["session-ended", "Ended"],
      ["unreachable", "Unreachable"],
      ["expiring", "Expiring"],
    ]) {
      if (!all && state) continue;
      await view(
        `sign-in-${id}`,
        "sign-in",
        `${fixtures}/launch-sign-in.html?bare${state && `&state=${state}`}`,
        `/sign-in/${id}`,
      );
    }
    await view(
      "create-organization",
      "onboarding",
      `${origin}/tests/screenshots/onboarding.html`,
      "/onboarding/organization",
    );
    if (!all) return;
    await view(
      "onboarding-profile",
      "onboarding",
      `${fixtures}/onboarding-profile.html`,
      "/onboarding/profile",
    );
    await view(
      "identity-setup",
      "onboarding",
      `${fixtures}/identity.html`,
      "/onboarding/identity",
    );
    await view(
      "community-sign-in",
      "sign-in",
      `${fixtures}/federated-identity.html`,
      "/sign-in/community",
    );
    await view(
      "security-settings",
      "settings",
      `${fixtures}/security-settings.html`,
      "/settings/security",
    );
  });

  test(`organization panel in ${language}`, async ({
    page,
    context,
    origin,
  }) => {
    const { shot, section } = await setup(page, context, language);
    const url = `${origin}/tests/screenshots/admin.html?bedrock`;
    const tab = async (name, query = "") => {
      await visit(page, `${url}${query}`);
      await page.getByRole("tab", { name: starts(name) }).click();
      await page.waitForLoadState("networkidle");
    };
    for (const [id, name, query] of [
      ["organization", "Organization"],
      ["community-settings", "Community settings"],
      ["communities", "Communities", "&workspaces"],
      ["users", "Users"],
      ["agents", "Agents"],
      ["agent-requests", "Agent requests"],
      ["usage", "Usage"],
      ["connections", "Connections"],
      ["knowledge", "Knowledge"],
      ["integrations", "Integrations"],
      ["channel-links", "Shared channels"],
    ]) {
      if (!all && !["organization", "agents", "usage"].includes(id)) continue;
      await section(`admin-${id}`, "admin", async () => {
        await tab(name, query);
        await shot(
          { id: `admin-${id}`, area: "admin", route: `/admin/${id}` },
          { fullPage: true },
        );
      });
    }
    if (!all) return;
    for (const [id, name, button] of [
      ["new-community", "Communities", "New community"],
      ["members", "Communities", "Members of"],
      ["connect-odoo", "Integrations", "Connect Odoo"],
    ])
      await section(`admin-${id}`, "admin", async () => {
        await tab(name, name === "Communities" ? "&workspaces" : "");
        // Catalog names with a value in them are matched by their lead.
        const lead =
          button === "Members of"
            ? page.getByRole("button", { name: /^(Members of|Miembros de)/ })
            : page.getByRole("button", { name: L(button) });
        await lead.first().click();
        await shot({
          id: `admin-${id}`,
          area: "admin",
          route: `/admin/${id}`,
        });
      });
    await section("admin-agent-request-review", "admin", async () => {
      await tab("Agent requests");
      await page
        .getByRole("button", { name: /review|revisar|approve|aprobar/i })
        .first()
        .click();
      await shot({
        id: "admin-agent-request-review",
        area: "admin",
        route: "/admin/agent-requests/review",
      });
    });
  });

  test(`agent screens in ${language}`, async ({ page, context, origin }) => {
    const { shot, section } = await setup(page, context, language);
    const library = `${origin}/tests/fixtures/agent-library.html?names=Nizz,Cotizador,Reportes&typeTitle=Asistente`;
    const create = async () => {
      await page.getByRole("button", { name: L("New agent") }).click();
      await page
        .getByRole("menuitem", { name: L("Create a new agent") })
        .click();
      await page.getByRole("dialog").waitFor();
    };
    await section("agent-create", "agents", async () => {
      await visit(page, `${library}&harness`);
      await shot({
        id: "agent-library",
        area: "agents",
        route: "/agents/library",
      });
      await create();
      await shot({
        id: "agent-create",
        area: "agents",
        route: "/agents/new",
      });
    });
    if (!all) return;
    await section("agent-settings", "agents", async () => {
      await visit(page, `${library}&settingsSync=claude`);
      await page.getByRole("gridcell", { name: "Nizz" }).click();
      await shot({
        id: "agent-profile",
        area: "agents",
        route: "/agents/nizz",
      });
      await page.getByRole("tab", { name: L("Settings") }).click();
      await shot({
        id: "agent-settings",
        area: "agents",
        route: "/agents/nizz/settings",
      });
    });
    for (const [id, query] of [
      ["agent-creation-review", "review"],
      ["agent-update-review", "change"],
    ])
      await section(id, "agents", async () => {
        await visit(page, `${library}&${query}`);
        await page.getByRole("dialog").first().waitFor();
        await shot({ id, area: "agents", route: `/agents/${query}` });
      });
  });
}

test("dialogs", async ({ page, context, origin }) => {
  const { shot, section } = await setup(page, context, "es");
  for (const id of [
    "search",
    "join",
    "delete",
    "leave",
    "enable",
    "webhook",
    "attachment",
    "review",
  ])
    await section(`dialog-${id}`, "dialogs", async () => {
      await visit(
        page,
        `${origin}/tests/fixtures/dialog-gallery.html?scene=${id}`,
      );
      await page
        .getByRole("dialog")
        .or(page.getByRole("alertdialog"))
        .first()
        .waitFor();
      await shot({
        id: `dialog-${id}`,
        area: "dialogs",
        route: `dialog:${id}`,
      });
    });
});

test("design system viewer", async ({ page, context, origin }) => {
  const { shot, section } = await setup(page, context, "en");
  const viewer = `${origin}/tests/fixtures/design-system.html`;
  const open = async (path) => {
    await visit(page, `${viewer}#${path}`);
    await page.locator("h1").first().waitFor();
  };
  const capture = (path) => {
    const id = slug(path.replace("/design", "") || "overview") || "overview";
    return section(`ds-${id}`, "design-system", async () => {
      await open(path);
      await shot(
        { id: `ds-${id}`, area: "design-system", route: path },
        { fullPage: true },
      );
    });
  };
  for (const path of [
    "/design",
    "/design/components",
    "/design/color",
    "/design/color/table",
    "/design/typography",
    "/design/spacing",
    "/design/radius",
    "/design/elevation",
    "/design/floating-surfaces",
    "/design/glass",
    "/design/motion",
    "/design/icons",
    "/design/forms",
    "/design/messages",
  ])
    await capture(path);
  await section("ds-component-list", "design-system", async () => {
    await open("/design/components");
    const paths = await page
      .locator('a[href*="/design/components/"]')
      .evaluateAll((links) => [
        ...new Set(links.map((a) => a.getAttribute("href").split("#").pop())),
      ]);
    for (const path of paths) await capture(path);
  });
});
