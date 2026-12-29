import { selectSettingsSection, settingsSections } from "./navigation.mjs";
import { test, expect } from "./fixture.mjs";

// Browser boundary: Shared compute (Mesh) is withdrawn from the app, so nobody can turn it on.
test("Shared compute is not offered in Settings", async ({ page, app }) => {
  await page.goto(app.origin);
  await page.getByRole("button", { name: "Your profile", exact: true }).click();
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click();
  await selectSettingsSection(page, "Manage plugins");
  // Off by default like Mesh was, so its Enable action proves the list loaded.
  await expect(
    page.getByRole("button", { name: "Enable Charts", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /(Enable|Disable) Shared compute/ }),
  ).toHaveCount(0);
  await expect(
    settingsSections(page).getByRole("button", {
      name: "Shared compute",
      exact: true,
    }),
  ).toHaveCount(0);
});
