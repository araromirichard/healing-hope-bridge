import { expect, test } from "./fixtures";
import { storageState } from "./env";

test("the form explains what is missing", async ({ page }) => {
  await page.goto("/get-involved");
  await page.getByLabel("Sex").selectOption("FEMALE");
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
  await page.getByLabel("Email").fill(`adaeze-${Date.now()}@e2e.test`);
  await page.getByLabel("Blood group").selectOption("O+");
  await page.getByLabel(/I agree/i).check();
  await page.getByLabel("Sex").selectOption("FEMALE");
  await page.getByRole("button", { name: "Count me in" }).click();

  await expect(page).toHaveURL(/\/thanks\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Thank you, Adaeze.");
  const reference = (await page.locator(".thanks__reference-code").first().textContent())?.trim();
  expect(reference).toMatch(/^HHB-/);
  // A blood donor also gets a registration number for the hospital team.
  const donorNumber = (await page.locator(".thanks__reference--donor .thanks__reference-code").textContent())?.trim();
  expect(donorNumber).toMatch(/^CGMI-BD-\d{4}-\d{4}$/);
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
  await expect(row).toContainText(`Donor no. ${donorNumber}`);
  await expect(row).toContainText("Donor · Attended");
  // The desk records only whether a donor came; the donation itself is the hospital's record.
  await expect(row.getByRole("button", { name: "Donated" })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Deferred" })).toHaveCount(0);

  // The desk can also find them by their donor number.
  await admin.goto(`/admin/check-in?q=${donorNumber}`);
  await expect(admin.locator(".checkin__person", { hasText: name })).toHaveCount(1);
  await desk.close();
});
