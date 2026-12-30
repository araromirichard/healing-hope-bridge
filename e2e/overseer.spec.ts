import type { Request } from "@playwright/test";
import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// Overseers can open every dashboard page and change nothing.

const stamp = String(Date.now()).slice(-7);
const PAGES = ["", "/check-in", "/patients", "/people", "/volunteers", "/gifts", "/outreaches", "/impact", "/media", "/programme", "/enquiries", "/settings", "/users", "/roles", "/duplicates", "/audit"];

test.describe("overseer", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("overseer") });
  let outreachId = "";
  let save: Request;

  test.beforeAll(async ({ browser }) => {
    const owner = await browser.newPage({ storageState: storageState("owner") });
    // Long past, so it never becomes the default outreach other tests rely on.
    outreachId = await createOutreach(owner, { title: `Overseen ${stamp}`, slug: `overseen-${stamp}`, date: "2026-02-07", status: "Completed" });
    await owner.goto(`/admin/check-in?outreach=${outreachId}`);
    await owner.getByLabel("Full name").fill(`Seen Person${stamp}`);
    await owner.getByLabel("Phone number").fill(`0811${stamp}`);
    await owner.getByLabel("Volunteering").check();
    await owner.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await owner.getByRole("button", { name: "Add and check in" }).click();
    await expect(owner.getByRole("status")).toContainText("added and checked in");
    // The super admin's own save, sent again below as the overseer.
    await owner.goto(`/admin?outreach=${outreachId}`);
    await owner.getByLabel("Target visitors").fill("111");
    const sent = owner.waitForRequest((r) => r.method() === "POST" && Boolean(r.headers()["next-action"]));
    await owner.getByRole("button", { name: "Save targets" }).click();
    save = await sent;
    await expect(owner.getByText("Targets saved.")).toBeVisible();
    await owner.getByLabel("Target visitors").fill("222");
    await owner.getByRole("button", { name: "Save targets" }).click();
    await expect(owner.locator("#key-figures")).toContainText("Target: 222");
    await owner.close();
  });

  test("opens every page, with nothing on it to change things with", async ({ page }) => {
    for (const path of [...PAGES.map((p) => `${p}?outreach=${outreachId}`), `/outreaches/${outreachId}`]) {
      await page.goto(`/admin${path}`);
      expect(new URL(page.url()).pathname, path).toBe(`/admin${path.split("?")[0]}`);
      await expect(page.getByText("View only.")).toBeVisible();
      // Searches and pickers are GET forms; signing out is outside the page itself.
      const usable = await page.locator("main form:not([method=get])").locator("button:visible, input:enabled:visible, select:enabled:visible, textarea:enabled:visible").count();
      expect(usable, `controls on ${path || "the dashboard"}`).toBe(0);
    }
  });

  test("still searches, reads records and downloads lists", async ({ page }) => {
    await page.goto(`/admin/check-in?outreach=${outreachId}`);
    await page.getByLabel("Find someone").fill(`Seen Person${stamp}`);
    await page.getByRole("button", { name: "Search" }).click();
    await expect(page.locator(".checkin__person")).toContainText("Not checked in as volunteer");
    await page.goto(`/admin/people?outreach=${outreachId}`);
    await page.getByRole("link", { name: `Seen Person${stamp}` }).click();
    await expect(page.getByRole("heading", { name: "Details" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Correct details" })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Delete this person" })).toHaveCount(0);
    expect((await page.request.get(`/admin/people/export?outreach=${outreachId}`)).headers()["content-type"]).toContain("text/csv");
  });

  test("is refused by the server, not only by the page", async ({ page, browser }) => {
    const { "next-action": action, "content-type": type, "next-router-state-tree": tree } = save.headers();
    await page.goto("/admin");
    await page.request.post(save.url(), { headers: { "next-action": action, "content-type": type, ...(tree ? { "next-router-state-tree": tree } : {}), origin: new URL(save.url()).origin }, data: save.postDataBuffer()!, maxRedirects: 0 });
    await page.goto(`/admin?outreach=${outreachId}`);
    await expect(page.locator("#key-figures")).toContainText("Target: 222");

    // The same request from the super admin does go through, so the replay is a fair test.
    const owner = await browser.newContext({ storageState: storageState("owner") });
    await owner.request.post(save.url(), { headers: { "next-action": action, "content-type": type, ...(tree ? { "next-router-state-tree": tree } : {}), origin: new URL(save.url()).origin }, data: save.postDataBuffer()!, maxRedirects: 0 });
    await owner.close();
    await page.reload();
    await expect(page.locator("#key-figures")).toContainText("Target: 111");

    const upload = await page.request.post("/admin/media/upload", { multipart: { file: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") } } });
    expect(upload.status()).toBe(403);
    // The address that opens a pop-up opens nothing for an overseer.
    await page.goto("/admin/users?add=1");
    await expect(page.getByRole("heading", { name: "Team logins" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /^(Edit |Add a login)/ })).toHaveCount(0);

    for (const path of ["/admin/outreaches/new", "/admin/people/import"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\?denied=1$/);
    }
  });

  test("does not see sign-in details kept in the activity log", async ({ page, browser }) => {
    const email = `peek-${stamp}@e2e.test`;
    const owner = await browser.newPage({ storageState: storageState("owner") });
    await owner.goto("/admin/users");
    await owner.getByRole("link", { name: "Add a login" }).click();
    const add = owner.getByRole("dialog", { name: "Add a login" });
    await add.getByLabel("Email").fill(email);
    await add.getByLabel("Role").selectOption({ label: "Overseer" });
    await add.getByRole("button", { name: "Create login and send welcome email" }).click();
    await expect(owner.getByText("Login created for")).toBeVisible();
    await owner.goto(`/admin/audit?q=${encodeURIComponent(email)}`);
    await expect(owner.locator("#messages")).toContainText("Temporary password: ");
    await owner.close();
    await page.goto(`/admin/audit?q=${encodeURIComponent(email)}`);
    await expect(page.locator("#messages")).toContainText("Hidden: messages with sign-in details");
    await expect(page.locator("#messages")).not.toContainText("Temporary password: ");
  });
});
