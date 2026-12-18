import { expect, test } from "./fixtures";
import { USERS, storageState } from "./env";

test.describe("signed out", () => {
  test("the dashboard sends you to sign in", async ({ page }) => {
    await page.goto("/admin/people");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("a wrong password is refused", async ({ page }) => {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(USERS.desk.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That email and password do not match.")).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(USERS.desk.email);
  });
});

test.describe("admin (patient registration only)", () => {
  test.use({ storageState: storageState("desk") });

  test("sees only the patients page", async ({ page }) => {
    await page.goto("/admin/patients");
    const nav = page.locator(".admin__side");
    await expect(nav.getByRole("link", { name: "Patients" })).toBeVisible();
    for (const label of ["Dashboard", "Check-in", "People", "Settings"]) await expect(nav.getByRole("link", { name: label })).toHaveCount(0);
  });

  test("is turned away from every other page", async ({ page }) => {
    for (const path of ["/admin", "/admin/check-in", "/admin/people", "/admin/outreaches", "/admin/settings", "/admin/users"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/admin\/patients\?denied=1$/);
    }
    await expect(page.getByText("Your login does not have access to that page.")).toBeVisible();
  });
});

test.describe("medical lead", () => {
  test.use({ storageState: storageState("medical") });

  test("sees check-in and patients, and nothing else", async ({ page }) => {
    await page.goto("/admin/check-in");
    const nav = page.locator(".admin__side");
    await expect(nav.getByRole("link", { name: "Check-in" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Patients" })).toBeVisible();
    for (const label of ["Dashboard", "People", "Outreaches", "Settings"]) await expect(nav.getByRole("link", { name: label })).toHaveCount(0);
    for (const path of ["/admin", "/admin/people", "/admin/users"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/admin\/check-in\?denied=1$/);
    }
  });

  test("can add a walk-in", async ({ page }) => {
    const name = `Walk In${Date.now()}`;
    await page.goto("/admin/check-in");
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Phone number").fill(`0812${String(Date.now()).slice(-7)}`);
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Add and check in" }).click();
    await expect(page.getByRole("status")).toContainText(`${name} added and checked in`);
    await page.goto(`/admin/check-in?q=${encodeURIComponent(name)}`);
    await expect(page.locator(".checkin__person", { hasText: name })).toContainText("Walk-in");
  });
});

test.describe("super admin pages", () => {
  test.use({ storageState: storageState("owner") });

  test("open for the super admin", async ({ page }) => {
    for (const path of ["/admin/people", "/admin/volunteers", "/admin/gifts", "/admin/outreaches", "/admin/enquiries", "/admin/check-in", "/admin/patients"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });

  test("can export people as CSV", async ({ page }) => {
    await page.goto("/admin/people");
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: /CSV/i }).click();
    expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  });
});

test.describe("owner", () => {
  test.use({ storageState: storageState("owner") });

  test("sees every section", async ({ page }) => {
    await page.goto("/admin");
    const nav = page.locator(".admin__side");
    for (const label of ["People", "Settings", "Team logins", "Activity log"]) {
      await expect(nav.getByRole("link", { name: label })).toBeVisible();
    }
  });

  test("every dashboard page opens", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const path of ["/admin", "/admin/check-in", "/admin/people", "/admin/volunteers", "/admin/gifts", "/admin/outreaches", "/admin/outreaches/new", "/admin/impact", "/admin/programme", "/admin/enquiries", "/admin/settings", "/admin/users", "/admin/audit"]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeVisible();
    }
    expect(errors).toEqual([]);
  });

  test("the activity log records sign-ins", async ({ page }) => {
    await page.goto("/admin/audit");
    await expect(page.getByText(/login/i).first()).toBeVisible();
  });
});
