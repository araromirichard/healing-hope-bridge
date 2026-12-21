import { storageState } from "./env";
import { expect, freshAddress, test, VISITOR } from "./fixtures";
import { createOutreach, testPhoto } from "./helpers";

// Uploaded files: flyers on an outreach, the media library, and what happens to
// a file when the thing using it is removed.

const stamp = String(Date.now()).slice(-7);
const pdf = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

test.describe("flyers", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });

  const title = `E2E Flyer Day ${stamp}`;
  const slug = `e2e-flyer-day-${stamp}`;
  let id = "";
  let flyer = "";

  test("a flyer is uploaded on the outreach form and shows on its page", async ({ page }) => {
    id = await createOutreach(page, { title, slug, date: "2027-05-08", status: "Published" });
    await page.goto(`/admin/outreaches/${id}`);
    await expect(page.getByText("No flyer")).toBeVisible();

    await page.getByLabel("Upload a flyer image").setInputFiles({ name: "flyer.jpg", mimeType: "image/jpeg", buffer: await testPhoto(1800, 2400) });
    await expect(page.getByText("Flyer uploaded. Save the outreach to keep it.")).toBeVisible({ timeout: 20_000 });
    flyer = await page.getByLabel("Flyer image link").inputValue();
    expect(flyer).toMatch(/^\/media\/[a-z0-9]+\.webp$/);

    await page.getByRole("button", { name: "Save outreach" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto(`/outreaches/${slug}`);
    await expect(page.locator(`img[src="${flyer}"]`)).toBeVisible();
    const file = await page.request.get(flyer);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-type"]).toBe("image/webp");
  });

  test("a flyer in use is listed in the media library and cannot be deleted there", async ({ page }) => {
    await page.goto("/admin/media?kind=FLYER");
    const item = page.locator(".media-grid__item", { hasText: `Flyer for ${title}` });
    await expect(item).toHaveCount(1);
    await expect(item.getByRole("button", { name: "Copy link" })).toBeVisible();
    await expect(item.getByRole("button", { name: "Delete" })).toHaveCount(0);
  });

  test("a flyer must be an image", async ({ page }) => {
    const refused = await page.request.post("/admin/media/upload", { multipart: { kind: "FLYER", outreachId: id, file: { name: "flyer.pdf", mimeType: "application/pdf", buffer: pdf } } });
    expect(refused.status()).toBe(415);
    expect((await refused.json()).error).toBe("A flyer must be a JPEG, PNG or WebP image.");
  });

  test("once removed from the outreach, the old flyer can be deleted from the library", async ({ page }) => {
    await page.goto(`/admin/outreaches/${id}`);
    await page.locator(".flyer-field").getByRole("button", { name: "Remove" }).click();
    await page.getByRole("button", { name: "Save outreach" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();

    await page.goto("/admin/media?kind=FLYER");
    const item = page.locator(".media-grid__item", { hasText: `Uploaded for ${title}, not in use` });
    await item.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("File deleted.")).toBeVisible();
    expect((await page.request.get(flyer)).status()).toBe(404);
  });
});

test.describe("media library", () => {
  test.use({ storageState: storageState("owner") });

  test("an image and a PDF are added, linked and deleted", async ({ page }) => {
    const image = `e2e-logo-${stamp}.jpg`;
    const doc = `e2e-form-${stamp}.pdf`;
    await page.goto("/admin/media");
    await page.locator('.uploader input[type="file"]').setInputFiles([
      { name: image, mimeType: "image/jpeg", buffer: await testPhoto(600, 400) },
      { name: doc, mimeType: "application/pdf", buffer: pdf },
    ]);
    await expect(page.getByText("2 files added.")).toBeVisible({ timeout: 20_000 });

    const imageItem = page.locator(".media-grid__item", { hasText: image });
    await expect(imageItem).toContainText("Not in use on the site");
    await expect(imageItem).toContainText("600×400");

    const docItem = page.locator(".media-grid__item", { hasText: doc });
    const link = await docItem.locator("a.media-grid__thumb").getAttribute("href");
    const served = await page.request.get(link!);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("application/pdf");
    expect(served.headers()["x-content-type-options"]).toBe("nosniff");

    await docItem.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("File deleted.")).toBeVisible();
    await expect(page.locator(".media-grid__item", { hasText: doc })).toHaveCount(0);
    expect((await page.request.get(link!)).status()).toBe(404);
  });

  test("the filter shows one kind of file at a time", async ({ page }) => {
    const name = `e2e-poster-${stamp}.jpg`;
    await page.goto("/admin/media");
    await page.locator('.uploader input[type="file"]').setInputFiles({ name, mimeType: "image/jpeg", buffer: await testPhoto(400, 400) });
    await expect(page.getByText("1 file added.")).toBeVisible({ timeout: 20_000 });

    await page.getByRole("link", { name: "Other files" }).click();
    await expect(page.locator(".media-grid__item", { hasText: name })).toHaveCount(1);
    await page.getByRole("link", { name: "Photos", exact: true }).click();
    await expect(page.locator(".media-grid__item", { hasText: name })).toHaveCount(0);
  });

  test("only images and PDFs are accepted, and only what they really are", async ({ page }) => {
    const send = (name: string, mimeType: string, buffer: Buffer) => page.request.post("/admin/media/upload", { multipart: { kind: "FILE", file: { name, mimeType, buffer } } });

    const script = await send("notes.pdf", "application/pdf", Buffer.from("<script>alert(1)</script>"));
    expect(script.status()).toBe(415);
    expect((await script.json()).error).toBe("Only JPEG, PNG and WebP images and PDF documents can be added.");

    expect((await send("page.html", "text/html", Buffer.from("<html></html>"))).status()).toBe(415);
    expect((await send("empty.pdf", "application/pdf", Buffer.alloc(0))).status()).toBe(400);
    expect((await send("huge.pdf", "application/pdf", Buffer.concat([pdf, Buffer.alloc(4 * 1024 * 1024 + 10)]))).status()).toBe(413);
  });

  test("uploads from another site are refused", async ({ page }) => {
    const upload = await page.request.post("/admin/media/upload", { headers: { origin: "https://evil.example" }, multipart: { kind: "FILE", file: { name: "a.pdf", mimeType: "application/pdf", buffer: pdf } } });
    expect(upload.status()).toBe(403);
  });
});

test.describe("photos on the website", () => {
  test.use({ storageState: storageState("owner") });

  test("a library photo is placed on guest pages with a caption, and taken off again", async ({ page }) => {
    const upload = await page.request.post("/admin/media/upload", { multipart: { kind: "FILE", file: { name: `place-${stamp}.jpg`, mimeType: "image/jpeg", buffer: await testPhoto(1200, 900) } } });
    expect(upload.ok()).toBe(true);
    const { id, url } = await upload.json();

    await page.goto("/admin/media");
    const item = page.locator(`#photo-${id}`);
    await item.getByText("Show on the website").click();
    await item.getByLabel("Give page").check();
    await item.getByLabel("What we do: Blood donation card").check();
    const caption = `Volunteers at the welcome desk ${stamp}`;
    await item.getByLabel(/^Caption/).fill(caption);
    await item.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved where the photo is shown.")).toBeVisible();
    await expect(page.locator(`#photo-${id}`)).toContainText("On: Give page · What we do: Blood donation card");
    // In use on the site: it cannot be deleted until it is taken off.
    await expect(page.locator(`#photo-${id}`).getByRole("button", { name: "Delete" })).toHaveCount(0);

    await page.goto("/give");
    await expect(page.locator(`.photo-strip img[src="${url}"]`)).toHaveAttribute("alt", caption);
    await page.goto("/what-we-do");
    await expect(page.locator(".services__card", { hasText: "Blood donation" }).locator(`img[src="${url}"]`)).toBeVisible();

    await page.goto("/admin/media");
    await page.locator(`#photo-${id}`).getByText("Show on the website").click();
    await page.locator(`#photo-${id}`).getByLabel("Give page").uncheck();
    await page.locator(`#photo-${id}`).getByLabel("What we do: Blood donation card").uncheck();
    await page.locator(`#photo-${id}`).getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Saved where the photo is shown.")).toBeVisible();
    await page.goto("/give");
    await expect(page.locator(`img[src="${url}"]`)).toHaveCount(0);
  });
});

test.describe("who can use the media library", () => {
  test("signed out: uploads are refused and the page asks for sign-in", async ({ browser }) => {
    const visitor = await browser.newContext({ storageState: VISITOR, extraHTTPHeaders: { "x-forwarded-for": freshAddress() } });
    const upload = await visitor.request.post("/admin/media/upload", { multipart: { kind: "FILE", file: { name: "a.pdf", mimeType: "application/pdf", buffer: pdf } } });
    expect(upload.status()).toBe(401);
    const page = await visitor.newPage();
    await page.goto("/admin/media");
    await expect(page).toHaveURL(/\/admin\/login$/);
    await visitor.close();
  });

  test.describe("desk", () => {
    test.use({ storageState: storageState("desk") });

    test("cannot open the library or upload to it", async ({ page }) => {
      await page.goto("/admin/media");
      await expect(page).toHaveURL(/\/admin\/patients\?denied=1$/);
      const upload = await page.request.post("/admin/media/upload", { multipart: { kind: "FILE", file: { name: "a.pdf", mimeType: "application/pdf", buffer: pdf } } });
      expect(upload.status()).toBe(403);
    });
  });
});

test.describe("a photo's file goes when the photo is removed", () => {
  test.use({ storageState: storageState("owner") });

  test("removing a gallery photo deletes its file", async ({ page }) => {
    const id = await createOutreach(page, { title: `E2E Photo Tidy ${stamp}`, slug: `e2e-photo-tidy-${stamp}`, date: "2026-04-11", status: "Completed" });
    const upload = await page.request.post("/admin/impact/upload", { multipart: { outreachId: id, photo: { name: "tidy.jpg", mimeType: "image/jpeg", buffer: await testPhoto() } } });
    const { url } = await upload.json();
    expect((await page.request.get(url)).status()).toBe(200);

    await page.goto(`/admin/impact?outreach=${id}`);
    await page.locator(".gallery--admin").getByRole("button", { name: "Remove" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    expect((await page.request.get(url)).status()).toBe(404);
  });
});
