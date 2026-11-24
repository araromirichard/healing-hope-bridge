import { expect, test } from "./fixtures";

const PAGES = [
  "/",
  "/about",
  "/what-we-do",
  "/outreaches",
  "/outreaches/blood-donation-drive-december-2026",
  "/give",
  "/volunteer",
  "/get-involved",
  "/impact",
  "/contact",
  "/partner",
  "/stay-in-touch",
  "/privacy",
];

test.describe("public pages @phone", () => {
  for (const path of PAGES) {
    test(`${path} loads without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      // Exactly one main heading per page, for screen readers and search engines.
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      // Nothing should spill sideways on a phone.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      expect(errors).toEqual([]);
    });
  }
});

test("home page features the next outreach", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Blood Donation Drive/ }).first()).toBeVisible();
});

test("outreach page shows its details and services", async ({ page }) => {
  await page.goto("/outreaches/blood-donation-drive-december-2026");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Blood Donation Drive");
  await expect(page.getByText("Eye checks").first()).toBeVisible();
  await expect(page.getByText("Ibeju-Lekki General Hospital").first()).toBeVisible();
});

test("unknown outreaches and references are not found", async ({ page }) => {
  expect((await page.goto("/outreaches/no-such-outreach"))?.status()).toBe(404);
  expect((await page.goto("/thanks/HHB-NOPE"))?.status()).toBe(404);
});

test("the phone menu opens and navigates @phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button only shows on small screens.");
  await page.goto("/");
  const toggle = page.locator(".nav-toggle");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Volunteer" }).click();
  await expect(page).toHaveURL(/\/volunteer$/);
});
