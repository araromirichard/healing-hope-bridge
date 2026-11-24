import { expect, test } from "./fixtures";
import { storageState } from "./env";

test("the form explains what is missing", async ({ page }) => {
  await page.goto("/get-involved");
  await page.getByRole("button", { name: "Count me in" }).click();
  await expect(page.getByText("Please check the highlighted fields.")).toBeVisible();
  await expect(page.locator(".field__error").first()).toBeVisible();
  // Nothing was lost or submitted.
  await expect(page).toHaveURL(/\/get-involved$/);
});

test("a blood pledge reaches the check-in desk", async ({ page, browser }) => {
  const name = `Adaeze Test${Date.now()}`;
  await page.goto("/get-involved");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Donate blood").check();
  await page.getByLabel("Blood group").selectOption("O+");
  await page.getByLabel(/I agree/i).check();
  await page.getByRole("button", { name: "Count me in" }).click();

  await expect(page).toHaveURL(/\/thanks\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you, Adaeze.");
  const reference = (await page.locator(".thanks__reference-code").textContent())?.trim();
  expect(reference).toBeTruthy();
  // Only the first name is shown on a page anyone with the link can open.
  await expect(page.getByText(name)).toHaveCount(0);

  // The desk finds them by reference and checks them in.
  const desk = await browser.newContext({ storageState: storageState("desk") });
  const admin = await desk.newPage();
  await admin.goto(`/admin/check-in?q=${reference}`);
  const row = admin.locator(".checkin__person", { hasText: name });
  await expect(row).toContainText("Blood group: O+");
  await row.getByRole("button", { name: "Check in" }).click();
  await expect(row.getByRole("button", { name: /Checked in/ })).toBeVisible();
  await row.getByRole("button", { name: "Donated" }).click();
  await expect(row.getByRole("button", { name: "Donated ✓" })).toBeVisible();
  await desk.close();
});
