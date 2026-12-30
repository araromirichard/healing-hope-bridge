import type { Browser, Page } from "@playwright/test";
import sharp from "sharp";
import { VISITOR, expect, freshAddress } from "./fixtures";

/** A small real photo for upload tests. */
export const testPhoto = (width = 1200, height = 800) =>
  sharp({ create: { width, height, channels: 3, background: { r: 0, g: 128, b: 128 } } })
    .jpeg()
    .toBuffer();

export type NewOutreach = { title: string; slug: string; date: string; status: "Draft" | "Published" | "Completed" };

/** Creates an outreach through the dashboard form and returns its id. */
export async function createOutreach(page: Page, outreach: NewOutreach) {
  await page.goto("/admin/outreaches/new");
  // By id: each field also has a French twin with a similar label.
  await page.locator("#title").fill(outreach.title);
  await page.locator("#slug").fill(outreach.slug);
  await page.locator("#description").fill(`${outreach.title}, created by the browser tests.`);
  await page.locator("#date").fill(outreach.date);
  await page.locator("#status").selectOption({ label: outreach.status });
  await page.locator("#startTime").fill("09:00");
  await page.locator("#endTime").fill("13:00");
  await page.getByRole("button", { name: "Create outreach" }).click();
  await expect(page).toHaveURL(/\/admin\/outreaches\/[a-z0-9]+\?saved=1$/);
  return new URL(page.url()).pathname.split("/").pop()!;
}

/** A login's row under Team logins, on whichever page of the table it is. */
export async function loginRow(owner: Page, email: string) {
  await owner.goto("/admin/users");
  const row = owner.locator(".admin-table--middle tbody tr", { hasText: email });
  for (let page = 2; !(await row.count()); page++) {
    await owner.getByRole("link", { name: "Next" }).click();
    await expect(owner.locator(".admin-pager")).toContainText(`Page ${page} of`);
  }
  return row;
}

/** Opens the pop-up for changing a login. */
export async function editLogin(owner: Page, email: string) {
  await (await loginRow(owner, email)).getByRole("link", { name: /^Edit / }).click();
  const dialog = owner.getByRole("dialog", { name: /^Edit / });
  await expect(dialog).toBeVisible();
  return dialog;
}

/**
 * Adds a login the way the super admin does: email, role and name, then a
 * welcome email with a temporary password (read back from the activity log,
 * as no mail provider is connected in tests). Their access is extended so the
 * tests run at any hour, and they sign in once and choose `password`.
 */
export async function addLogin(owner: Page, browser: Browser, login: { name: string; email: string; role: string; password: string }) {
  await owner.goto("/admin/users");
  await owner.getByRole("link", { name: "Add a login" }).click();
  const add = owner.getByRole("dialog", { name: "Add a login" });
  await add.getByLabel("Email").fill(login.email);
  await add.getByLabel("Role").selectOption({ label: login.role });
  await add.getByLabel("Name").fill(login.name);
  await add.getByRole("button", { name: "Create login and send welcome email" }).click();
  await expect(owner.getByText(`Login created for ${login.name}.`)).toBeVisible();

  await owner.goto(`/admin/audit?q=${encodeURIComponent(login.email)}`);
  const welcome = await owner.locator("#messages tbody tr", { hasText: "Welcome to the" }).first().innerText();
  const temporary = /Temporary password: (\S+)/.exec(welcome)![1];

  if (login.role !== "Super admin") {
    const card = await editLogin(owner, login.email);
    await card.getByLabel("Extend access until").fill("2099-01-01T12:00");
    await card.getByRole("button", { name: "Extend access" }).click();
    await expect(owner.getByText(`${login.name} can use the dashboard until`)).toBeVisible();
  }

  const context = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
  const page = await context.newPage();
  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(login.email);
  await page.getByLabel("Password").fill(temporary);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin\/account\?first=1$/, { timeout: 20_000 });
  await page.getByLabel("Temporary password (from your email)").fill(temporary);
  await page.getByLabel("New password", { exact: true }).fill(login.password);
  await page.getByLabel("New password again").fill(login.password);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page).toHaveURL(/welcome=1$/);
  await context.close();
  return temporary;
}
