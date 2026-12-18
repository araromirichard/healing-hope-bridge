import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { testPhoto } from "./helpers";

// Direct requests, as a script would send them, bypassing the dashboard pages.

const photo = async (outreachId: string) => ({ outreachId, photo: { name: "p.jpg", mimeType: "image/jpeg", buffer: await testPhoto(200, 200) } });

test("signed out: exports and uploads are refused", async ({ page }) => {
  const exported = await page.request.get("/admin/people/export");
  expect(exported.url()).toMatch(/\/admin\/login$/);
  expect(exported.headers()["content-type"]).not.toContain("text/csv");

  const upload = await page.request.post("/admin/impact/upload", { multipart: await photo("x") });
  expect(upload.status()).toBe(401);
});

test.describe("desk", () => {
  test.use({ storageState: storageState("desk") });

  test("cannot export people or upload photos", async ({ page }) => {
    const exported = await page.request.get("/admin/people/export");
    expect(exported.url()).toMatch(/\/admin\/patients\?denied=1$/);
    expect(exported.headers()["content-type"]).not.toContain("text/csv");

    expect((await page.request.post("/admin/impact/upload", { multipart: await photo("x") })).status()).toBe(403);
  });
});

test.describe("super admin", () => {
  test.use({ storageState: storageState("owner") });

  test("the CSV export has the expected columns", async ({ page }) => {
    const response = await page.request.get("/admin/people/export?outreach=all");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/csv");
    expect(response.headers()["cache-control"]).toBe("no-store");
    const header = (await response.text()).replace(/^﻿/, "").split(/\r?\n/)[0];
    expect(header).toContain("Reference");
    expect(header).toContain("Blood group");
    expect(header).toContain("Future contact");
  });

  test("uploads from another site are refused", async ({ page }) => {
    const upload = await page.request.post("/admin/impact/upload", { headers: { origin: "https://evil.example" }, multipart: await photo("x") });
    expect(upload.status()).toBe(403);
  });

  test("only real photos are accepted", async ({ page }) => {
    await page.goto("/admin/impact");
    const outreachId = await page.locator('input[name="outreachId"]').first().inputValue();
    const upload = await page.request.post("/admin/impact/upload", {
      multipart: { outreachId, photo: { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<script>alert(1)</script>") } },
    });
    expect(upload.status()).toBe(415);

    const missing = await page.request.post("/admin/impact/upload", { multipart: await photo("no-such-outreach") });
    expect(missing.status()).toBe(404);
  });
});

test("unknown photo addresses are not found", async ({ request }) => {
  expect((await request.get("/media/doesnotexist123.webp")).status()).toBe(404);
  expect((await request.get("/media/..%2f..%2fetc.webp")).status()).toBe(404);
});
