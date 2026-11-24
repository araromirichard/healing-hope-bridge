import { expect, test } from "./fixtures";

test("switching to French changes the text and is remembered @phone", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  if (isMobile) await page.locator(".nav-toggle").click();

  await page.getByRole("button", { name: /FR/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByText("Un pont vers").first()).toBeVisible();

  // The choice is kept in a cookie, so it survives a reload and other pages.
  await page.goto("/get-involved");
  await expect(page.getByLabel("Nom complet")).toBeVisible();

  if (isMobile) await page.locator(".nav-toggle").click();
  await page.getByRole("button", { name: /EN/ }).click();
  await expect(page.getByLabel("Full name")).toBeVisible();
});
