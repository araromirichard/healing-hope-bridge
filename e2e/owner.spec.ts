import type { Locator } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { TEST_DATABASE_URL, USERS, storageState } from "./env";
import { expect, freshAddress, test, VISITOR } from "./fixtures";
import { addLogin, editLogin, loginRow } from "./helpers";

const stamp = String(Date.now()).slice(-7);

test.describe("team logins", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });

  const email = `new-desk-${stamp}@e2e.test`;
  const password = "a-long-enough-password";

  test("an Owner adds a login, and deactivating it cuts off access at once", async ({ page, browser }) => {
    await addLogin(page, browser, { name: `New Desk ${stamp}`, email, role: "Admin", password });
    await page.goto("/admin/users");

    // They can sign in...
    // A clean browser: no inherited Owner session.
    const theirs = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const them = await theirs.newPage();
    await them.goto("/admin/login");
    await them.getByLabel("Email").fill(email);
    await them.getByLabel("Password").fill(password);
    await them.getByRole("button", { name: "Sign in" }).click();
    await expect(them).toHaveURL(/\/admin\/patients$/, { timeout: 20_000 });

    // ...until an Owner deactivates them, which applies to their open session too.
    const card = await editLogin(page, email);
    await card.getByLabel("Can sign in", { exact: true }).uncheck();
    await card.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(`Saved changes for New Desk ${stamp}.`)).toBeVisible();
    await expect(card).toHaveCount(0);
    await expect(await loginRow(page, email)).toContainText("Deactivated");

    await them.goto("/admin/check-in");
    await expect(them).toHaveURL(/\/admin\/login$/);
    await theirs.close();
  });

  test("an Owner changes a role and resets a password", async ({ page, browser }) => {
    const card = await editLogin(page, email);
    // Too short: past the browser's own check, refused by the server.
    await card.locator("form").first().evaluate((form: HTMLFormElement) => (form.noValidate = true));
    await card.getByLabel(/New password/).fill("short");
    await card.getByRole("button", { name: "Save" }).click();
    // The pop-up stays open and says why, keeping what was typed.
    await expect(card.getByRole("alert")).toHaveText("Passwords need at least 12 characters.");
    await expect(card.getByLabel(/New password/)).toHaveValue("short");

    const newPassword = "another-long-password";
    // The medical lead role is taken (by the test medical lead), so it is not offered.
    await expect(card.getByLabel("Role").locator("option", { hasText: "Medical lead" })).toHaveCount(0);
    await card.getByLabel("Role").selectOption({ label: "Super admin" });
    await card.getByLabel("Can sign in", { exact: true }).check();
    await card.getByLabel(/New password/).fill(newPassword);
    await card.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(`Saved changes for New Desk ${stamp}.`)).toBeVisible();

    const theirs = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const them = await theirs.newPage();
    await them.goto("/admin/login");
    await them.getByLabel("Email").fill(email);
    await them.getByLabel("Password").fill(password);
    await them.getByRole("button", { name: "Sign in" }).click();
    await expect(them.getByText("That email and password do not match.")).toBeVisible();
    await them.getByLabel("Password").fill(newPassword);
    await them.getByRole("button", { name: "Sign in" }).click();
    await expect(them).toHaveURL(/\/admin$/, { timeout: 20_000 });
    await expect(them.locator(".admin__user-role")).toHaveText("Super admin");
    await expect(them.locator(".admin__side").getByRole("link", { name: "People" })).toBeVisible();

    // Signing out ends the session in this browser.
    await them.getByRole("button", { name: "Sign out" }).click();
    await expect(them).toHaveURL(/\/admin\/login$/);
    await them.goto("/admin");
    await expect(them).toHaveURL(/\/admin\/login$/);
    await theirs.close();
  });

  test("an email can only have one login", async ({ page }) => {
    await page.goto("/admin/users");
    await page.getByRole("link", { name: "Add a login" }).click();
    const add = page.getByRole("dialog", { name: "Add a login" });
    await add.getByLabel("Email").fill(USERS.desk.email);
    await add.getByRole("button", { name: "Create login and send welcome email" }).click();
    await expect(add.getByRole("alert")).toHaveText("Someone already has a login with that email.");
    await expect(add.getByLabel("Email")).toHaveValue(USERS.desk.email);
  });

  test("an Owner cannot remove their own Owner access", async ({ page }) => {
    const mine = await editLogin(page, USERS.owner.email);
    await mine.getByLabel("Role").selectOption({ label: "Admin" });
    await mine.getByRole("button", { name: "Save" }).click();
    await expect(mine.getByRole("alert")).toContainText("You cannot remove your own Owner access.");
  });

  test("the pop-up closes without saving, and the table keeps its page", async ({ page }) => {
    // Enough logins for a second page. They are deactivated, so they sort last.
    const db = new PrismaClient({ datasourceUrl: TEST_DATABASE_URL });
    await db.adminUser.createMany({ data: Array.from({ length: 21 }, (_, i) => ({ name: `Zz Paged ${stamp} ${String(i).padStart(2, "0")}`, email: `paged-${i}-${stamp}@e2e.test`, role: "OVERSEER" as const, isActive: false, passwordHash: "-" })) });
    await db.$disconnect();
    await page.goto("/admin/users");
    await expect(page.locator(".admin-table--middle tbody tr")).toHaveCount(20);

    const last = `paged-20-${stamp}@e2e.test`;
    const row = await loginRow(page, last);
    const table = page.url();
    expect(table).toMatch(/page=\d+$/);
    for (const close of [(d: Locator) => d.getByRole("button", { name: "Cancel" }).click(), (d: Locator) => d.getByRole("button", { name: "Close" }).click(), () => page.keyboard.press("Escape")]) {
      const edit = row.getByRole("link", { name: /^Edit / });
      await edit.click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Name").fill("Not saved");
      await close(dialog);
      await expect(dialog).toHaveCount(0);
      await expect(page).toHaveURL(table);
      await expect(edit).toBeFocused();
    }
    await expect(row).toContainText(`Zz Paged ${stamp} 20`);

    await row.getByRole("link", { name: /^Edit / }).click();
    await page.getByRole("dialog").getByLabel("Name").fill(`Zz Renamed ${stamp}`);
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.getByText(`Saved changes for Zz Renamed ${stamp}.`)).toBeVisible();
    await expect(page).toHaveURL(/users\?page=\d+&saved=/);
    await expect(page.locator("tr", { hasText: last })).toContainText(`Zz Renamed ${stamp}`);
  });
});

test.describe("settings", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });

  test("a wrong account number is flagged", async ({ page }) => {
    await page.goto("/admin/settings");
    await page.getByLabel("Account number").fill("12345");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Nigerian account numbers have 10 digits")).toBeVisible();
  });

  test("bank details show on Ways to give, and unsafe links are dropped", async ({ page }) => {
    await page.goto("/admin/settings");
    await page.getByLabel("Account name").fill("CGMI Living Springs");
    await page.getByLabel("Bank", { exact: true }).fill("Test Bank");
    await page.getByLabel("Account number").fill("0123 456 789");
    await page.getByLabel("Facebook link").fill("javascript:alert(1)");
    await page.getByLabel("Instagram link").fill("https://instagram.com/cgmi_lsprings");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await expect(page.getByLabel("Account number")).toHaveValue("0123456789");
    await expect(page.getByLabel("Facebook link")).toHaveValue("");

    await page.goto("/give");
    const bank = page.locator(".bank__card");
    await expect(bank).toContainText("0123456789");
    await expect(bank).toContainText("Test Bank");
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(page.locator('a[href="https://instagram.com/cgmi_lsprings"]').first()).toBeAttached();
  });

  test("contact details show in the footer and most-needed items on Ways to give", async ({ page }) => {
    await page.goto("/admin/settings");
    await page.getByLabel("Phone", { exact: true }).fill("0803 000 1111");
    await page.getByLabel("Email", { exact: true }).fill("hhb@example.org");
    await page.getByLabel("Most-needed items").fill("Rice\n\nCooking oil\nChildren's shoes");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto("/give");
    await expect(page.locator("footer").getByRole("link", { name: "0803 000 1111" })).toHaveAttribute("href", "tel:08030001111");
    await expect(page.locator("footer").getByRole("link", { name: "hhb@example.org" })).toHaveAttribute("href", "mailto:hhb@example.org");
    for (const item of ["Rice", "Cooking oil", "Children's shoes"]) await expect(page.getByText(item, { exact: true })).toBeVisible();
  });

  test("the team is alerted by email about sign-ups and messages", async ({ page, browser }) => {
    const alert = `alerts-${stamp}@e2e.test`;
    await page.goto("/admin/settings");
    await page.getByLabel("Send alerts to").fill(`  ${alert.toUpperCase()} ; not-an-address, ${alert}`);
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    // Tidied: one valid address, lower case, no duplicates.
    await expect(page.getByLabel("Send alerts to")).toHaveValue(alert);

    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const theirs = await visitor.newPage();
    const name = `Alerta Person${stamp}`;
    await theirs.goto("/get-involved?intent=volunteer");
    await theirs.getByLabel("Full name").fill(name);
    await theirs.getByLabel("Phone number").fill(`0806${stamp}`);
    await theirs.getByLabel(/I agree that Healing/).check();
    await theirs.getByLabel("Sex").selectOption("FEMALE");
    await theirs.getByRole("button", { name: "Count me in" }).click();
    await expect(theirs).toHaveURL(/\/thanks\/HHB-/);

    await theirs.goto("/contact");
    await theirs.getByLabel("Your name").fill(name);
    await theirs.getByLabel("Email").fill(`asker-${stamp}@e2e.test`);
    await theirs.getByLabel("Message").fill(`A question about parking, ${stamp}.`);
    await theirs.getByRole("button", { name: "Send message" }).click();
    await expect(theirs.getByRole("status")).toContainText("Your message has reached the team");
    await visitor.close();

    await page.goto(`/admin/audit?q=${alert}`);
    const messages = page.locator("#messages");
    const signup = messages.locator("tr", { hasText: `New sign-up: ${name}` });
    await expect(signup).toContainText("teamSignupAlert");
    await expect(signup).toContainText("Volunteer");
    // The alert names the person but leaves their phone number in the dashboard.
    await expect(signup).not.toContainText(`0806${stamp}`);
    await expect(messages.locator("tr", { hasText: `New message from ${name}` })).toContainText(`A question about parking, ${stamp}.`);
  });

  test("a test email is recorded, and says so, while email is not connected", async ({ page }) => {
    await page.goto("/admin/settings");
    await expect(page.getByText("Email is not connected.")).toBeVisible();
    await page.getByLabel("Send a test email to").fill(`tester-${stamp}@e2e.test`);
    await page.getByRole("button", { name: "Send test email" }).click();
    await expect(page.getByText("Email is not connected yet, so the test was only recorded in the activity log.")).toBeVisible();

    await page.goto(`/admin/audit?q=tester-${stamp}@e2e.test`);
    await expect(page.locator("#messages").locator("tr", { hasText: "Test email from Healing & Hope Bridge" })).toContainText("not sent");
  });

  test("the activity log records which settings changed", async ({ page }) => {
    await page.goto("/admin/audit");
    await expect(page.getByText(/settings-updated|Settings updated/i).first()).toBeVisible();
  });

  test("only Owners can change settings", async ({ browser }) => {
    const medical = await browser.newContext({ storageState: storageState("medical") });
    const page = await medical.newPage();
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/denied=1/);
    await medical.close();
  });
});

test("sign-in slows down after ten wrong tries from one address", async ({ page }) => {
  // This test keeps one address throughout (the fixture gives it its own).
  for (let i = 0; i < 10; i++) {
    await page.goto("/admin/login");
    await page.getByLabel("Email").fill(`nobody-${stamp}@e2e.test`);
    await page.getByLabel("Password").fill(`wrong-${i}`);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("That email and password do not match.")).toBeVisible();
  }
  await page.getByLabel("Password").fill("wrong-again");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Too many attempts. Please wait fifteen minutes and try again.")).toBeVisible();
});
