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
  directory = await mkdtemp(join(tmpdir(), "buzz-org-admin-panel-"));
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
      document.getAnimations().map((animation) => animation.finished),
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

  await page.getByRole("tab", { name: "Workspaces" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  await shot(page, "02-workspaces");

  await page.getByRole("button", { name: "New workspace" }).click();
  await expect(
    page.getByRole("dialog", { name: "New workspace" }),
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
  await page.getByRole("button", { name: "Back to workspaces" }).click();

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
  await expect(page.getByText(/Workspaces: Research/)).toBeVisible();
  await page.getByRole("button", { name: "Remove hr-policies" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByText(/stay in AWS/)).toBeVisible();
  await shot(page, "11-remove-knowledge");
  await confirm.getByRole("button", { name: "Remove base" }).click();
  await expect(page.getByText("hr-policies")).toHaveCount(0);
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
  await page.getByRole("tab", { name: "Workspaces" }).click();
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
  await page.getByRole("tab", { name: "Workspaces" }).click();
  await expect(page.getByText("Research")).toBeVisible();
  expect(errors).toEqual([]);
});
