import { expect, test } from "./playwright-test.mjs";
import { build, preview } from "./vite-server.mjs";
import react from "@vitejs/plugin-react";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { watchPageErrors } from "./page-errors.mjs";

let server;
let directory;
let url;

test.beforeAll(async () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  directory = await mkdtemp(join(tmpdir(), "colmenis-org-admin-panel-"));
  const config = {
    root,
    configFile: false,
    envFile: false,
    logLevel: "error",
    plugins: [react()],
    build: {
      rollupOptions: {
        input: join(root, "tests/browser/org-admin-panel.html"),
      },
      outDir: join(directory, "dist"),
      emptyOutDir: true,
      target: "esnext",
    },
  };
  await build(config);
  server = await preview({
    ...config,
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  url = `http://127.0.0.1:${server.httpServer.address().port}/tests/browser/org-admin-panel.html`;
});
test.afterAll(async () => {
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
  if (directory) await rm(directory, { recursive: true, force: true });
});

// Set to a folder to keep a picture of each step; otherwise nothing is written.
const shots = process.env.ORG_ADMIN_SHOTS;
const shot = async (page, name) => {
  if (!shots) return;
  // Let dialogs finish opening before the picture.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .map((animation) => animation.finished.catch(() => {})),
    ),
  );
  await page.screenshot({ path: join(shots, `${name}.png`) });
};

test("an admin walks the organization, workspaces, members and connections", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto(`${url}?bedrock`);
  await expect(
    page.getByRole("region", { name: "Limits and usage" }),
  ).toBeVisible();
  await shot(page, "01-organization");

  await page.getByRole("tab", { name: "Communities" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  await shot(page, "02-workspaces");

  await page.getByRole("button", { name: "New community" }).click();
  await expect(
    page.getByRole("dialog", { name: "New community" }),
  ).toBeVisible();
  await shot(page, "03-new-workspace");
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Members of Research" }).click();
  await expect(page.getByText("Ana (ana@acme.example)")).toBeVisible();
  await shot(page, "04-members");
  await page.getByRole("button", { name: "Add a member" }).click();
  await page.getByRole("searchbox", { name: "Search people" }).fill("c");
  await expect(page.getByText("Cora (cora@acme.example)")).toBeVisible();
  await shot(page, "05-add-member");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Back to communities" }).click();

  await page.getByRole("tab", { name: "Connections" }).click();
  await expect(page.getByText("Acme AWS")).toBeVisible();
  await shot(page, "06-connections");
  await page.getByRole("button", { name: "View Acme AWS" }).click();
  const details = page.getByRole("dialog", { name: "Acme AWS" });
  await expect(
    details.getByText("cxi_4kq0abcdefghijklmnopqrstuvwxyz12", { exact: true }),
  ).toBeVisible();
  await shot(page, "07-bedrock-trust-values");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Knowledge" }).click();
  await expect(page.getByText("No knowledge bases yet")).toBeVisible();
  await page.getByRole("button", { name: "Register a base" }).click();
  const base = page.getByRole("dialog", { name: "Register a knowledge base" });
  await base.getByRole("textbox", { name: "Name" }).fill("hr-policies");
  await base
    .getByRole("textbox", { name: "Description" })
    .fill("Vacation and travel");
  await base.getByRole("checkbox", { name: "Research" }).click();
  await expect(base.getByText(/interrupts what they are doing/)).toBeVisible();
  await shot(page, "10-register-knowledge");
  await base.getByRole("button", { name: "Register" }).click();
  await expect(page.getByText("hr-policies")).toBeVisible();
  await expect(page.getByText(/Communities: Research/)).toBeVisible();
  await page.getByRole("button", { name: "Remove hr-policies" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText(/stay in AWS/)).toBeVisible();
  await shot(page, "11-remove-knowledge");
  await confirm.getByRole("button", { name: "Remove base" }).click();
  await expect(page.getByText("hr-policies")).toHaveCount(0);

  await page.getByRole("tab", { name: "Integrations" }).click();
  await expect(page.getByText("No Odoo integrations yet")).toBeVisible();
  await page.getByRole("button", { name: "Connect Odoo" }).click();
  const odoo = page.getByRole("dialog", { name: "Connect Odoo" });
  await odoo.getByRole("textbox", { name: "Name" }).fill("Acme Odoo");
  await odoo
    .getByRole("textbox", { name: "Odoo URL" })
    .fill("https://acme.odoo.com");
  const key = odoo.getByLabel(/^API key/);
  await key.fill("odoo-api-key-1234567890");
  await expect(key).toHaveAttribute("type", "password");
  await odoo.getByRole("checkbox", { name: "Research" }).click();
  await expect(
    odoo.getByText(/read-only API key is recommended/),
  ).toBeVisible();
  await shot(page, "12-connect-odoo");
  await odoo.getByRole("button", { name: "Connect" }).click();
  await expect(page.getByText("Acme Odoo")).toBeVisible();
  await expect(page.getByText(/Communities: Research/)).toBeVisible();
  await expect(page.getByText(/Odoo 19\.0/)).toBeVisible();
  await expect(page.getByText("odoo-api-key-1234567890")).toHaveCount(0);
  await shot(page, "13-odoo-integration");
  await page.getByRole("button", { name: "Disconnect Acme Odoo" }).click();
  const stop = page.getByRole("alertdialog");
  await expect(stop.getByText(/emergency stop/)).toBeVisible();
  await stop.getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByText("Acme Odoo")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("an API that is not served says so and shows nothing", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto(`${url}?served=0`);
  await expect(page.getByText("Not available yet")).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await shot(page, "08-not-available");
  expect(errors).toEqual([]);
});

test("the directory being down falls back to entering a subject, in the dark theme", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto(`${url}?directory=0&theme=dark`);
  await page.getByRole("tab", { name: "Communities" }).click();
  await page.getByRole("button", { name: "Members of Research" }).click();
  await page.getByRole("button", { name: "Add a member" }).click();
  await expect(
    page.getByRole("textbox", { name: /Account subject/ }),
  ).toBeVisible();
  await shot(page, "09-subject-fallback-dark");
  expect(errors).toEqual([]);
});

test("a server without the knowledge routes says so and the rest still works", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto(`${url}?knowledge=0`);
  await page.getByRole("tab", { name: "Knowledge" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await page.getByRole("tab", { name: "Communities" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  expect(errors).toEqual([]);
});

test("an admin reviews the agents and acts on them, then reads this month's usage", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 1100 });
  await page.goto(url);
  await page.getByRole("tab", { name: "Agents" }).click();
  const ops = page.getByRole("listitem").filter({ hasText: "Ops helper" });
  await expect(ops.getByText("Ana (ana@acme.example)")).toBeVisible();
  await expect(ops.getByText("Owner, 2 people, 1 channel")).toBeVisible();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Research bot" })
      .getByText(/suspended by an administrator/i),
  ).toBeVisible();
  await shot(page, "12-agents");

  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Suspended" }).click();
  await expect(page.getByText("Ops helper")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Status" }).click();
  await page.getByRole("option", { name: "Any status" }).click();
  await expect(page.getByText("Ops helper")).toBeVisible();

  await page.getByRole("button", { name: "Suspend Ops helper" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText(/keeps its identity/)).toBeVisible();
  await shot(page, "13-suspend-agent");
  await confirm.getByRole("button", { name: "Suspend agent" }).click();
  await expect(
    page.getByRole("button", { name: "Resume Ops helper" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete Night shift" }).click();
  await expect(
    page.getByRole("alertdialog").getByText(/permanent/i),
  ).toBeVisible();
  await shot(page, "14-delete-agent");
  await page.getByRole("button", { name: "Delete agent" }).click();
  await expect(page.getByText("Night shift")).toHaveCount(0);

  await page.getByRole("tab", { name: "Usage" }).click();
  const month = page.getByRole("region", { name: "This month" });
  await expect(month.getByText(/\$12\.50/)).toBeVisible();
  await expect(
    page.getByRole("table", { name: "Spend by agent" }),
  ).toContainText("Old importer");
  const local = page.getByRole("region", { name: "Local agents" });
  await expect(local.getByText("Gateway access on")).toBeVisible();
  await expect(
    local.getByRole("button", { name: /^Revoke gateway access for/ }),
  ).toBeVisible();
  await shot(page, "15-usage");
  expect(errors).toEqual([]);
});

test("an admin reviews the agents on people's computers and revokes one", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 1100 });
  await page.goto(url);
  await page.getByRole("tab", { name: "Agents" }).click();
  await expect(page.getByText("Ops helper")).toBeVisible();
  await shot(page, "20-agents-hosted");

  await page.getByRole("tab", { name: "On computers" }).click();
  const researcher = page
    .getByRole("listitem")
    .filter({ hasText: "Researcher" })
    .first();
  await expect(researcher.getByText("Ana (ana@acme.example)")).toBeVisible();
  await expect(researcher.getByText("42 messages")).toBeVisible();
  await shot(page, "21-agents-on-computers");

  await page
    .getByRole("button", { name: "Show channels of Researcher" })
    .click();
  await expect(page.getByText("acme.relay.colmenis.ai").first()).toBeVisible();
  await shot(page, "22-agent-channels");

  await page
    .getByRole("button", { name: "Revoke access of Researcher" })
    .click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText(/every channel/)).toBeVisible();
  await shot(page, "23-revoke-confirm");
  await confirm.getByRole("button", { name: "Revoke access" }).click();
  await expect(
    page.getByRole("button", { name: "Restore access of Researcher" }),
  ).toBeVisible();
  await shot(page, "24-agent-revoked");
  expect(errors).toEqual([]);
});

test("a server without agents or usage says so in that section only, in the dark theme", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto(`${url}?agents=0&usage=0&theme=dark`);
  await page.getByRole("tab", { name: "Agents" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await shot(page, "16-agents-not-available-dark");
  await page.getByRole("tab", { name: "Usage" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await page.getByRole("tab", { name: "Communities" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the usage tables fit a narrow window", async ({ page }) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 420, height: 900 });
  await page.goto(`${url}?theme=dark`);
  await page.getByRole("tab", { name: "Usage" }).click();
  await expect(
    page.getByRole("table", { name: "Spend by agent" }),
  ).toBeVisible();
  await shot(page, "17-usage-narrow-dark");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("an admin reads who is in the organization, their roles, agents and spend", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 1200 });
  await page.goto(url);
  await page.getByRole("tab", { name: "Users" }).click();
  const ana = page
    .getByRole("listitem")
    .filter({ hasText: "ana@acme.example" });
  await expect(ana.getByText("Remote agents")).toBeVisible();
  await expect(ana.getByText("$8.60")).toBeVisible();
  const ben = page
    .getByRole("listitem")
    .filter({ hasText: "ben@acme.example" });
  await expect(ben.getByText("Organization administrator")).toBeVisible();
  const cora = page
    .getByRole("listitem")
    .filter({ hasText: "cora@acme.example" });
  await expect(cora.getByText("Access revoked", { exact: true })).toBeVisible();
  await expect(
    page.getByText(/last sign-in\. A change made in Keycloak/),
  ).toBeVisible();
  await shot(page, "18-users");

  await page.getByRole("searchbox", { name: "Search people" }).fill("ben");
  await expect(page.getByText("ana@acme.example")).toHaveCount(0);
  await expect(page.getByText("ben@acme.example")).toBeVisible();
  // Read-only: nothing here changes a role.
  await expect(page.getByRole("button", { name: /edit|revoke/i })).toHaveCount(
    0,
  );
  expect(errors).toEqual([]);
});

test("the user list fits a narrow window, and a server without it says so", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 420, height: 900 });
  await page.goto(`${url}?theme=dark`);
  await page.getByRole("tab", { name: "Users" }).click();
  await expect(page.getByText("cora@acme.example")).toBeVisible();
  await shot(page, "19-users-narrow-dark");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.goto(`${url}?users=0`);
  await page.getByRole("tab", { name: "Users" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await page.getByRole("tab", { name: "Agents" }).click();
  await expect(page.getByText("Ops helper")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a server without integration key custody says so and the rest still works", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 600 });
  await page.goto(`${url}?integrations=0`);
  await page.getByRole("tab", { name: "Integrations" }).click();
  await expect(page.getByText("Not available yet")).toBeVisible();
  await page.getByRole("tab", { name: "Communities" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  expect(errors).toEqual([]);
});
