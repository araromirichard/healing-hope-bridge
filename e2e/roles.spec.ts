import { storageState } from "./env";
import { expect, freshAddress, test, VISITOR } from "./fixtures";
import { addLogin } from "./helpers";

// Team roles the super admin creates, and what a login with one can open.

const stamp = String(Date.now()).slice(-7);

test.describe("team roles", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  const roleName = `Photographer ${stamp}`;
  const email = `photographer-${stamp}@e2e.test`;
  const password = "a-long-photographer-password";

  test("the starting roles are there", async ({ page }) => {
    await page.goto("/admin/roles");
    for (const name of ["Admin", "Counsellor", "Protocol", "Welfare", "Media"]) await expect(page.getByRole("heading", { name, exact: false }).first()).toBeVisible();
  });

  test("a new role opens only the pages ticked for it", async ({ page, browser }) => {
    await page.goto("/admin/roles");
    const create = page.locator(".admin-card", { hasText: "Create a role" });
    await create.getByLabel("Role name").fill(roleName);
    await create.getByLabel(/^Media:/).check();
    await create.getByRole("button", { name: "Create role" }).click();
    await expect(page.getByText(`Saved ${roleName}.`)).toBeVisible();

    await addLogin(page, browser, { name: `Pat ${stamp}`, email, role: roleName, password });

    const theirs = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const them = await theirs.newPage();
    await them.goto("/admin/login");
    await them.getByLabel("Email").fill(email);
    await them.getByLabel("Password").fill(password);
    await them.getByRole("button", { name: "Sign in" }).click();
    await expect(them).toHaveURL(/\/admin\/media$/, { timeout: 20_000 });
    await expect(them.locator(".admin__user-role")).toHaveText(roleName);
    const nav = them.locator(".admin__side");
    await expect(nav.getByRole("link", { name: "Media" })).toBeVisible();
    for (const label of ["Patients", "Check-in", "People", "Team logins"]) await expect(nav.getByRole("link", { name: label })).toHaveCount(0);
    await them.goto("/admin/check-in");
    await expect(them).toHaveURL(/\/admin\/media\?denied=1$/);
    await theirs.close();
  });

  test("a role still held by someone cannot be removed, and built-in names are refused", async ({ page }) => {
    await page.goto("/admin/roles");
    const card = page.locator(".admin-card", { has: page.getByRole("heading", { name: roleName }) });
    await expect(card.getByRole("button", { name: "Remove role" })).toBeDisabled();

    const create = page.locator(".admin-card", { hasText: "Create a role" });
    await create.getByLabel("Role name").fill("Medical lead");
    await create.getByRole("button", { name: "Create role" }).click();
    await expect(page.getByText("“Medical lead” is a built-in role.")).toBeVisible();
  });
});

test.describe("dashboard access", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  const roleName = `Viewer ${stamp}`;
  const email = `viewer-${stamp}@e2e.test`;
  const password = "a-long-viewer-password-1";

  test("a role with the Dashboard ticked sees the figures, without links to personal details", async ({ page, browser }) => {
    await page.goto("/admin/roles");
    const create = page.locator(".admin-card", { hasText: "Create a role" });
    await create.getByLabel("Role name").fill(roleName);
    await create.getByLabel(/^Dashboard:/).check();
    await create.getByRole("button", { name: "Create role" }).click();
    await expect(page.getByText(`Saved ${roleName}.`)).toBeVisible();
    await addLogin(page, browser, { name: `Val ${stamp}`, email, role: roleName, password });

    // Any time: no outreach-day hours for this login.
    await page.goto("/admin/users");
    const card = page.locator(".admin-card", { hasText: email });
    await card.getByLabel(/Can sign in any time/).check();
    await card.getByRole("button", { name: "Save" }).click();
    await expect(page.locator(".admin-card", { hasText: email })).toContainText("can sign in any time");

    const theirs = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const them = await theirs.newPage();
    await them.goto("/admin/login");
    await them.getByLabel("Email").fill(email);
    await them.getByLabel("Password").fill(password);
    await them.getByRole("button", { name: "Sign in" }).click();
    await expect(them).toHaveURL(/\/admin$/, { timeout: 20_000 });
    await expect(them.locator(".admin__side").getByRole("link", { name: "People" })).toHaveCount(0);
    await expect(them.getByRole("link", { name: "Deferred (CSV)" })).toHaveCount(0);
    await them.goto("/admin/people");
    await expect(them).toHaveURL(/denied=1/);
    await theirs.close();
  });
});
