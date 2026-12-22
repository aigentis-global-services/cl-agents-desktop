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
  directory = await mkdtemp(join(tmpdir(), "colmenis-org-admin-communities-"));
  const config = {
    root,
    configFile: false,
    envFile: false,
    logLevel: "error",
    plugins: [react()],
    build: {
      rollupOptions: {
        input: join(root, "tests/browser/org-admin-communities.html"),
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
  url = `http://127.0.0.1:${server.httpServer.address().port}/tests/browser/org-admin-communities.html`;
});
test.afterAll(async () => {
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("an admin picks a community, edits its permissions and reads usage per community", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto(url);

  // Organization-wide sections say so.
  await expect(
    page.getByText(/applies to the whole organization/i),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Community settings" }).click();
  await expect(
    page.getByRole("button", { name: "Settings of General" }),
  ).toBeVisible();
  await page.getByRole("combobox", { name: "Community" }).click();
  await page.getByRole("option", { name: "Design" }).click();
  await expect(
    page.getByRole("button", { name: "Settings of General" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Settings of Design" }).click();
  const form = page.getByRole("dialog", { name: "Settings of Design" });
  const budget = form.getByRole("textbox", { name: /Local agent budget/ });
  await budget.fill("40");
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole("button", { name: "Settings of Design" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Settings of Design" })
      .getByRole("textbox", { name: /Local agent budget/ }),
  ).toHaveValue("40");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Agents" }).click();
  await expect(page.getByText("Design bot")).toBeVisible();
  await expect(page.getByText("Ops helper")).toHaveCount(0);

  await page.getByRole("tab", { name: "Usage" }).click();
  await expect(
    page.getByRole("region", { name: "Design this month" }),
  ).toContainText("2.50");
  await expect(
    page.getByRole("region", { name: "This month", exact: true }),
  ).toContainText("Organization total");
  await page.getByRole("combobox", { name: "Community" }).click();
  await page.getByRole("option", { name: "All communities" }).click();
  const table = page.getByRole("table", { name: "Spend by community" });
  await expect(table.getByRole("rowheader", { name: "General" })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: "Design" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a community admin sees one community and none of the organization's sections", async ({
  page,
}) => {
  const { errors } = watchPageErrors(page);
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto(`${url}?scope=community`);
  // The panel opens on their community's settings.
  await expect(
    page.getByRole("button", { name: "Settings of Design" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Settings of General" }),
  ).toHaveCount(0);
  await expect(page.getByRole("combobox", { name: "Community" })).toHaveCount(
    0,
  );
  for (const name of ["Organization", "Users", "Connections"])
    await expect(page.getByRole("tab", { name, exact: true })).toHaveCount(0);
  for (const name of ["Agents", "Usage", "Knowledge", "Integrations"])
    await expect(page.getByRole("tab", { name, exact: true })).toBeVisible();

  // Settings save without the limits or the budget.
  await page.getByRole("button", { name: "Settings of Design" }).click();
  const form = page.getByRole("dialog", { name: "Settings of Design" });
  await expect(
    form.getByRole("textbox", { name: /Local agent budget/ }),
  ).toBeDisabled();
  await form.getByRole("checkbox", { name: "claude-haiku-4-5" }).click();
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole("button", { name: "Settings of Design" }).click();
  const reopened = page.getByRole("dialog", { name: "Settings of Design" });
  // A model a community administrator drops is gone from what they can choose.
  await expect(
    reopened.getByRole("checkbox", { name: "claude-haiku-4-5" }),
  ).toHaveCount(0);
  await expect(
    reopened.getByRole("textbox", { name: /Local agent budget/ }),
  ).toHaveValue("25");
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Agents" }).click();
  await expect(page.getByText("Design bot")).toBeVisible();
  await expect(page.getByText("Ops helper")).toHaveCount(0);

  await page.getByRole("tab", { name: "Usage" }).click();
  const table = page.getByRole("table", { name: "Spend by community" });
  await expect(table.getByRole("rowheader", { name: "Design" })).toBeVisible();
  await expect(table.getByRole("rowheader", { name: "General" })).toHaveCount(
    0,
  );
  await expect(page.getByText(/Not attributed to an agent/)).toHaveCount(0);

  await page.getByRole("tab", { name: "Knowledge" }).click();
  await expect(
    page.getByRole("button", { name: /Register a base/ }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});
