import { storageState } from "./env";
import { expect, freshAddress, test } from "./fixtures";
import { createOutreach, testPhoto } from "./helpers";

const stamp = String(Date.now()).slice(-7);

test.describe("an outreach from draft to published", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("coordinator") });

  const title = `E2E Health Fair ${stamp}`;
  const slug = `e2e-health-fair-${stamp}`;
  let id = "";

  test("a draft is not on the public site, nor are its photos", async ({ page, browser }) => {
    id = await createOutreach(page, { title, slug, date: "2027-03-06", status: "Draft" });
    expect((await page.request.get(`/outreaches/${slug}`)).status()).toBe(404);

    const upload = await page.request.post("/admin/impact/upload", {
      multipart: { outreachId: id, photo: { name: "fair.jpg", mimeType: "image/jpeg", buffer: await testPhoto() } },
    });
    expect(upload.status()).toBe(200);
    const { url } = await upload.json();

    // Hidden from the public while the outreach is a draft...
    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] }, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    expect((await visitor.request.get(url)).status()).toBe(404);
    await visitor.close();
    // ...but the team still sees it, so previews work in the dashboard.
    const forTeam = await page.request.get(url);
    expect(forTeam.status()).toBe(200);
    expect(forTeam.headers()["cache-control"]).toContain("private");
  });

  test("publishing puts it on the site with its services", async ({ page }) => {
    await page.goto(`/admin/outreaches/${id}`);
    await page.locator("#status").selectOption({ label: "Published" });
    await page.getByRole("button", { name: "Save outreach" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    // The new-service form (by id: its fields also have French twins).
    await page.locator("#name-new").fill("Dental checks");
    await page.locator("#description-new").fill("Free dental checks for children and adults.");
    await page.getByRole("button", { name: "Add service" }).click();
    // "Saved." is already showing from the step above, so wait for this save's own redirect.
    await expect(page).toHaveURL(/\?saved=1#services$/);
    await expect(page.locator("#name-new")).toHaveValue("");

    await page.goto(`/outreaches/${slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText("Dental checks").first()).toBeVisible();
    await page.goto("/outreaches");
    await expect(page.getByText(title).first()).toBeVisible();
  });

  test("a reminder can be sent before the day", async ({ page }) => {
    await page.goto(`/admin/outreaches/${id}`);
    await expect(page.getByRole("button", { name: "Send thank-you" })).toBeDisabled();
    await page.getByRole("button", { name: "Send reminder" }).click();
    await expect(page.getByText(/messages recorded/)).toBeVisible();
  });
});

test.describe("a past outreach: results, photos and removing personal details", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });

  const title = `E2E June Drive ${stamp}`;
  const slug = `e2e-june-drive-${stamp}`;
  const label = `E2E units ${stamp}`;
  const walkIn = `Past Walkin${stamp}`;
  let id = "";

  test("results and photos show on the outreach and impact pages", async ({ page }) => {
    id = await createOutreach(page, { title, slug, date: "2026-06-06", status: "Completed" });

    await page.goto(`/admin/impact?outreach=${id}`);
    await page.locator("#label-new").fill(label);
    await page.locator("#value-new").fill("42");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    // Upload through the dashboard, as a coordinator would from a phone.
    await page.locator('input[type="file"]').setInputFiles({ name: "drive.jpg", mimeType: "image/jpeg", buffer: await testPhoto(3000, 2000) });
    await expect(page.getByText("1 photo added.")).toBeVisible({ timeout: 20_000 });

    await page.goto(`/outreaches/${slug}`);
    await expect(page.getByText(label).first()).toBeVisible();
    const src = await page.locator('img[src^="/media/"]').first().getAttribute("src");
    const photo = await page.request.get(src!);
    expect(photo.status()).toBe(200);
    expect(photo.headers()["content-type"]).toBe("image/webp");

    await page.goto("/impact");
    await expect(page.locator(".impact__value", { hasText: "42" }).first()).toBeVisible();
  });

  test("an Owner can remove personal details once it is over", async ({ page }) => {
    await page.goto(`/admin/check-in?outreach=${id}`);
    await page.getByLabel("Full name").fill(walkIn);
    await page.getByLabel("Phone number").fill(`0807${stamp}`);
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Add and check in" }).click();
    await expect(page.getByRole("status")).toContainText("added and checked in");

    await page.goto(`/admin/outreaches/${id}`);
    await page.getByLabel("Type the outreach title to confirm").fill("wrong title");
    await page.getByRole("button", { name: "Remove details" }).click();
    await expect(page.getByText("Type the outreach title exactly to confirm.")).toBeVisible();

    await page.getByLabel("Type the outreach title to confirm").fill(title);
    await page.getByRole("button", { name: "Remove details" }).click();
    await expect(page.getByText("Personal details removed for 1 people.")).toBeVisible();

    await page.goto(`/admin/check-in?outreach=${id}`);
    await expect(page.getByText(walkIn)).toHaveCount(0);
    await expect(page.locator(".checkin__person", { hasText: "Removed" })).toHaveCount(1);
  });
});

test.describe("deleting a person", () => {
  test.use({ storageState: storageState("owner") });

  test("needs their reference typed exactly", async ({ page }) => {
    const name = `Delete Me${stamp}`;
    await page.goto("/admin/check-in");
    await page.getByLabel("Full name").fill(name);
    await page.getByLabel("Phone number").fill(`0809${stamp}`);
    await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
    await page.getByRole("button", { name: "Add and check in" }).click();
    const reference = (await page.getByRole("status").textContent())!.match(/Reference (\S+)\./)![1];

    await page.goto(`/admin/people?q=${reference}`);
    await page.getByRole("link", { name }).click();
    await page.getByLabel(`Type ${reference} to confirm`).fill("HHB-WRONG");
    await page.getByRole("button", { name: /Delete/ }).click();
    await expect(page.getByText("Type the person’s reference exactly to confirm.")).toBeVisible();

    await page.getByLabel(`Type ${reference} to confirm`).fill(reference.toLowerCase());
    await page.getByRole("button", { name: /Delete/ }).click();
    await expect(page).toHaveURL(/\/admin\/people\?outreach=all$/);
    await page.goto(`/admin/check-in?q=${reference}`);
    await expect(page.getByText(name)).toHaveCount(0);
  });
});
