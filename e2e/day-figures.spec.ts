import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// Figures counted by hand on the day, entered on the dashboard.

const stamp = String(Date.now()).slice(-7);

test.describe("services on the day", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  let outreachId = "";

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: storageState("owner") });
    const date = new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10);
    outreachId = await createOutreach(page, { title: `Figures day ${stamp}`, slug: `figures-day-${stamp}`, date, status: "Published" });
    await page.close();
  });

  const tile = (page: import("@playwright/test").Page, label: string) => page.locator("#figures .admin-stats__tile", { hasText: label }).locator(".admin-stats__value");

  test("figures entered on the dashboard show there and on the Results page", async ({ page }) => {
    await page.goto(`/admin?outreach=${outreachId}`);
    await expect(tile(page, "Breast examinations")).toHaveText("–");
    const form = page.locator("#figures form");
    await form.getByLabel("Breast examinations").fill("42");
    await form.getByLabel("Eye checks").fill("1,250");
    await form.getByLabel("Glasses given").fill("300");
    await form.getByRole("button", { name: "Save figures" }).click();

    await expect(page.getByText("Saved: Breast examinations, Eye checks, Glasses given.")).toBeVisible();
    await expect(tile(page, "Breast examinations")).toHaveText("42");
    await expect(tile(page, "Eye checks")).toHaveText("1250");
    await expect(tile(page, "Clothes donated")).toHaveText("–");

    await page.goto(`/admin/impact?outreach=${outreachId}`);
    await expect(page.locator("input[value='Breast examinations']")).toHaveCount(1);
  });

  test("targets are saved beside the actual figures", async ({ page }) => {
    await page.goto(`/admin?outreach=${outreachId}`);
    const card = page.locator("#key-figures");
    await expect(card).toContainText("Target: not set");
    await card.getByLabel("Target visitors").fill("three");
    await card.getByRole("button", { name: "Save targets" }).click();
    await expect(page.getByText("Enter each target as a whole number")).toBeVisible();
    await card.getByLabel("Target visitors").fill("300");
    await card.getByRole("button", { name: "Save targets" }).click();
    await expect(page.getByText("Targets saved.")).toBeVisible();
    await expect(card.locator(".admin-stats__tile", { hasText: "Registered visitors" })).toContainText("Target: 300");
    await expect(page.locator("#all-figures")).toContainText("Eye checks");

    // The outreach's own form holds the same targets, and can change them.
    await page.goto(`/admin/outreaches/${outreachId}`);
    await expect(page.locator("#targetVisitors")).toHaveValue("300");
    await page.locator("#targetDonors").fill("20");
    await page.getByRole("button", { name: "Save outreach" }).click();
    await expect(page).toHaveURL(/saved=1/);
    await page.goto(`/admin?outreach=${outreachId}`);
    await expect(card.locator(".admin-stats__tile", { hasText: "Gave blood" })).toContainText("Target: at least 20");
    await expect(card.locator(".admin-stats__tile", { hasText: "Registered visitors" })).toContainText("Target: 300");
  });

  test("the stay-in-touch figure is explained by a tooltip", async ({ page }) => {
    await page.goto("/admin");
    const icon = page.getByRole("button", { name: "What stay in touch means" });
    const tip = page.getByRole("tooltip");
    await expect(tip).toHaveCount(0);
    await icon.hover();
    await expect(tip).toContainText("Stay in touch page");
    await tip.hover();
    await expect(tip).toBeVisible();
    await page.mouse.move(0, 0);
    await expect(tip).toHaveCount(0);
    await icon.focus();
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
  });

  test("only changed figures are saved, and an emptied box removes one", async ({ page }) => {
    await page.goto(`/admin?outreach=${outreachId}`);
    const form = page.locator("#figures form");
    await form.getByLabel("Clothes donated").fill("85");
    await form.getByLabel("Glasses given").fill("");
    await form.getByRole("button", { name: "Save figures" }).click();
    await expect(page.getByText("Saved: Glasses given, Clothes donated.")).toBeVisible();
    await expect(tile(page, "Clothes donated")).toHaveText("85");
    await expect(tile(page, "Glasses given")).toHaveText("–");
    await expect(tile(page, "Breast examinations")).toHaveText("42");

    await page.locator("#figures form").getByRole("button", { name: "Save figures" }).click();
    await expect(page.getByText("Nothing was changed.")).toBeVisible();
  });
});
