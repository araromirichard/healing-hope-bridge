import { expect, test } from "./fixtures";

// The Privacy & Data Usage Policy: a notice on a visitor's first page, and the
// full policy on its own page. Every other test starts with the notice already
// seen; these start as a brand-new visitor.

test.describe("first visit", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies({ name: "hhb_privacy" });
  });

  test("a new visitor sees the notice once, and not again after accepting @phone", async ({ page }) => {
    await page.goto("/");
    const notice = page.getByRole("dialog", { name: "Your privacy matters to us." });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("We never sell, rent or trade your details.");

    await notice.getByRole("button", { name: "I understand" }).click();
    await expect(notice).toBeHidden();

    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/give");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the notice leads to the full policy, which can be read without it in the way @phone", async ({ page }) => {
    await page.goto("/outreaches");
    await page.getByRole("dialog").getByRole("link", { name: "Read the full policy" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Privacy & Data Usage Policy" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Privacy Policy", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Data Usage Policy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "7. Your Rights Under the NDPR" })).toBeVisible();
    await expect(page.getByRole("link", { name: "info@hhb.livingsprings.org.ng" }).first()).toHaveAttribute("href", "mailto:info@hhb.livingsprings.org.ng");
  });

  test("opening the policy page first does not show the notice over it", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("pressing Escape closes it and counts as seen", async ({ page }) => {
    await page.goto("/volunteer");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await page.reload();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("it is in French for a visitor using the site in French", async ({ page, context }) => {
    await context.addCookies([{ name: "hhb_lang", value: "fr", domain: "localhost", path: "/" }]);
    await page.goto("/");
    const notice = page.getByRole("dialog", { name: "Votre vie privée compte pour nous." });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole("button", { name: "J’ai compris" })).toBeVisible();
  });
});

test("the footer links to the policy", async ({ page }) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: /privacy/i }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: "Privacy & Data Usage Policy" })).toBeVisible();
});
