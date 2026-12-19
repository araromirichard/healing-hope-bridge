import type { Page } from "@playwright/test";
import { storageState } from "./env";
import { expect, test } from "./fixtures";
import { createOutreach } from "./helpers";

// The super admin corrects a donor's or volunteer's details. Only the fields
// changed are saved.

const stamp = String(Date.now()).slice(-7);

async function register(page: Page, outreachId: string, last: string, phone: string) {
  await page.goto(`/admin/patients?outreach=${outreachId}`);
  await page.getByLabel("First name").fill("Tolu");
  await page.getByLabel("Last name").fill(last);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Email").fill(`tolu-${last.toLowerCase()}@e2e.test`);
  await page.getByLabel("Address").fill("4 Bode Thomas, Surulere");
  await page.getByLabel("Gender").selectOption("MALE");
  await page.getByLabel("Age range").selectOption("25-34");
  await page.getByLabel("Counselling").check();
  await page.getByLabel("The person agreed to their details being kept for this outreach.").check();
  await page.getByRole("button", { name: "Register patient" }).click();
  await expect(page.getByRole("status")).toContainText("registered");
  await page.goto(`/admin/people?outreach=${outreachId}&q=${last}`);
  await page.getByRole("link", { name: `Tolu ${last}` }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Tolu ${last}`);
  return page.url();
}

test.describe("correcting a person's details", () => {
  test.describe.configure({ mode: "serial" });
  test.use({ storageState: storageState("owner") });
  let outreachId = "";
  let personUrl = "";

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage({ storageState: storageState("owner") });
    const date = new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10);
    outreachId = await createOutreach(page, { title: `Edit day ${stamp}`, slug: `edit-day-${stamp}`, date, status: "Published" });
    personUrl = await register(page, outreachId, `Edit${stamp}`, `0805${stamp}`);
    await register(page, outreachId, `Other${stamp}`, `0809${stamp}`);
    await page.close();
  });

  test("saving changes only the fields that were changed", async ({ page }) => {
    await page.goto(personUrl);
    const form = page.locator("#edit");
    await form.getByLabel("Last name").fill(`Fixed${stamp}`);
    await form.getByLabel("Email").fill(`tolu.fixed-${stamp}@e2e.test`);
    await form.getByRole("button", { name: "Save changes" }).click();

    await expect(page.getByText("Saved: last name, email.")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Tolu Fixed${stamp}`);
    await expect(page.locator("tr", { hasText: "Email" }).first()).toContainText(`tolu.fixed-${stamp}@e2e.test`);
    await expect(page.locator("tr", { hasText: "Address" }).first()).toContainText("4 Bode Thomas, Surulere");

    await page.goto("/admin/audit");
    await expect(page.locator("tr", { hasText: "person-updated" }).first()).toContainText("Changed last name, email");
  });

  test("two people editing at once do not undo each other's changes", async ({ page, browser }) => {
    const other = await browser.newPage({ storageState: storageState("owner") });
    await page.goto(personUrl);
    await other.goto(personUrl);

    await page.locator("#edit").getByLabel("Address").fill("10 Allen Avenue, Ikeja");
    await page.locator("#edit").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Saved: address.")).toBeVisible();

    // The second form still shows the old address, but only its blood group changed.
    await other.locator("#edit").getByLabel("Blood group").selectOption("O+");
    await other.locator("#edit").getByRole("button", { name: "Save changes" }).click();
    await expect(other.getByText("Saved: blood group.")).toBeVisible();
    await expect(other.locator("tr", { hasText: "Address" }).first()).toContainText("10 Allen Avenue, Ikeja");
    await expect(other.locator("tr", { hasText: "Blood group" }).first()).toContainText("O+");
    await other.close();
  });

  test("saving with nothing changed writes nothing, and mistakes are explained", async ({ page }) => {
    await page.goto(personUrl);
    await page.locator("#edit").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Nothing was changed.")).toBeVisible();

    await page.locator("#edit").getByLabel("Phone number").fill(`0809${stamp}`);
    await page.locator("#edit").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Someone else on record already has that phone number.")).toBeVisible();

    // The browser checks the email first; switch that off to reach the server's own check.
    await page.locator("#edit form").evaluate((f: HTMLFormElement) => (f.noValidate = true));
    await page.locator("#edit").getByLabel("Email").fill("not-an-email");
    await page.locator("#edit").getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Enter a valid email address, or leave it empty.")).toBeVisible();
  });

  test("a volunteer's station can be corrected", async ({ page }) => {
    await page.goto(`/admin/volunteers?outreach=${outreachId}`);
    const add = page.locator("#add");
    await add.getByLabel("Name").fill(`Vera Volunteer${stamp}`);
    await add.getByLabel("Email").fill(`vera-${stamp}@e2e.test`);
    await add.getByLabel("Station").selectOption({ label: "Media" });
    await add.getByLabel(/They agreed to their details/).check();
    await add.getByRole("button", { name: "Add volunteer" }).click();
    await page.getByRole("link", { name: `Vera Volunteer${stamp}` }).first().click();

    const form = page.locator("#edit");
    await form.getByLabel("Full name").fill(`Vera Volunteer-Ade${stamp}`);
    await form.getByLabel("Volunteer station").selectOption({ label: "Counselling" });
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Saved: name, station.")).toBeVisible();
    await expect(page.getByText("Prefers: Counselling")).toBeVisible();
  });
});

test.describe("other logins", () => {
  test.use({ storageState: storageState("medical") });
  test("cannot correct details", async ({ page }) => {
    await page.goto("/admin/people");
    await expect(page.locator("#edit")).toHaveCount(0);
  });
});
